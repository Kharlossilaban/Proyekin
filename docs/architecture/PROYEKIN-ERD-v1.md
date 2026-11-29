# PROYEKIN — ERD v1 (rancangan M0)

**Status:** rancangan desain untuk persetujuan Owner dan audit Opus. **Bukan migration**, belum dijalankan, dan belum terbukti. Kelayakan teknis menunggu spike S1–S5 (semua **NOT RUN**). Label: **[OWNER]** semantik keputusan Owner · **[REK]** pilihan teknis, dapat berubah oleh hasil spike · **[PENDING OD-xx]** menunggu keputusan · **[TEMP]** rancangan sementara fail-closed.

## 1. Prinsip lintas tabel

- **[OWNER]** Setiap data tenant terikat perusahaan dan diisolasi backend (OA-05, OA-07). Konteks perusahaan dari sesi, bukan dari klien.
- **[REK]** Semua tabel bisnis tenant memiliki `company_id`; relasi memakai composite FK yang memuat `company_id` (dan `project_id` bila relevan); RLS `ENABLE` + `FORCE`; konteks per transaksi lewat `TenantDb.run`; role database terpisah untuk app, auth, dan migrator (S1, S4).
- **[OWNER]** Tidak ada penghapusan berantai. Akun global tidak dihapus karena offboarding (OA-22, OA-23).
- **[OWNER]** Tidak ada entitas untuk Anggota Tim, Tukang, atau pekerja lapangan (OA-15). Bila OD-07 mempertahankan "jumlah pekerja", nilainya hanya bilangan pada logbook.
- **[OWNER]** Tanpa kolom atau entitas anggaran (F2). Dokumen hanya render 3D dan foto laporan (F1).

## 2. Diagram

```mermaid
erDiagram
  USERS ||--o{ COMPANY_MEMBERSHIPS : memiliki
  COMPANIES ||--|{ COMPANY_MEMBERSHIPS : beranggota
  COMPANY_MEMBERSHIPS ||--o{ COMPANY_MEMBERSHIP_HISTORY : riwayat
  COMPANIES ||--o{ PROJECTS : memiliki
  COMPANY_MEMBERSHIPS |o--o{ PROJECTS : admin_penanggung_jawab
  PROJECTS ||--o{ PROJECT_MEMBERS : beranggota
  COMPANY_MEMBERSHIPS ||--o{ PROJECT_MEMBERS : mandor
  PROJECTS ||--o{ TASKS : memiliki
  PROJECT_MEMBERS |o--o{ TASKS : assignee_saat_ini
  TASKS ||--o{ TASK_ASSIGNMENT_HISTORY : riwayat
  PROJECTS ||--o{ DAILY_REPORTS : memiliki
  COMPANY_MEMBERSHIPS ||--o{ DAILY_REPORTS : menulis
  DAILY_REPORTS ||--|{ REPORT_REVISIONS : berversi
  REPORT_REVISIONS ||--|{ REPORT_ENTRIES : aktivitas
  TASKS |o--o{ REPORT_ENTRIES : dirujuk
  REPORT_REVISIONS ||--o{ REPORT_REVIEWS : ditinjau
  DAILY_REPORTS |o--o{ MEDIA_OBJECTS : memiliki_media
  REPORT_REVISIONS ||--o{ REPORT_ATTACHMENTS : melampirkan
  MEDIA_OBJECTS ||--o{ REPORT_ATTACHMENTS : dipakai
  PROJECTS ||--o{ PROJECT_RENDERS : render_3d
  COMPANIES ||--o{ AUDIT_EVENTS : mencatat
```

## 3. Entitas dan aturan

| Entitas | Kolom inti | Aturan | Label |
|---|---|---|---|
| `users` (schema auth) | identitas global, email terverifikasi | Email wajib dan terverifikasi untuk semua akun terautentikasi; Guest tanpa baris | [OWNER] S-2a/S-2b · tabel dan adapter [REK] S3/S4 |
| sesi auth | sesi opaque; perusahaan aktif lewat `additionalFields` yang didukung adapter | Jangan mengasumsikan kolom `revoked_at` atau `absolute_expires_at`; batas absolut ditegakkan guard dari waktu pembuatan sesi | [REK] Closure §5, S3 |
| `companies` | `id`, nama, `owner_user_id` | Tepat satu Owner | [OWNER] OA-06 · mekanisme constraint (exclusion deferrable, FK deferred `NO ACTION`) [REK] S2a |
| `company_memberships` | `(company_id, user_id)`, `role ∈ {OWNER, ADMIN, MANDOR}`, `status ∈ {PENDING, ACTIVE, DEACTIVATED}` | Satu membership ACTIVE per pengguna pada satu waktu; boleh bergabung ke perusahaan lain setelah membership sebelumnya tidak aktif; tanpa pemilih perusahaan | [OWNER] OD-01 · partial unique `(user_id) WHERE status='ACTIVE'` [REK] · `PENDING` paralel [REK] |
| `company_membership_history` | periode, aktor, alasan | Riwayat saat bergabung ulang ke perusahaan yang sama; baris membership diaktifkan ulang | [REK] (celah D-6, sebelum M2) |
| `projects` | `company_id`, kode per perusahaan, status, `admin_user_id` | Satu Admin penanggung jawab per proyek (penugasan, bukan role); hapus proyek ditolak bila ada tugas, anggota, atau Admin penanggung jawab; tanpa kaskade | [OWNER] OA-19, U4-6 · penghalang laporan/media [TEMP] `ON DELETE RESTRICT`, [PENDING OD-35] |
| `project_members` | `(company_id, project_id, user_id)`, `status ∈ {ACTIVE, INACTIVE}`, `member_role_snapshot` | Hanya Mandor. FK ke `company_memberships (company_id, user_id)` **tanpa** role; trigger memastikan hanya membership MANDOR yang dapat diaktifkan; baris INACTIVE tidak dihapus | [OWNER] OA-15, OA-27 · FK/trigger [REK] Closure §4 |
| `tasks` | `company_id`, `project_id`, status `TODO/IN_PROGRESS/DONE`, `assignee_user_id` nullable | Tanpa hapus tugas. Status diubah Owner/Admin berwenang lewat website. Assignee untuk penugasan baru dan tugas belum selesai harus Mandor dengan keanggotaan proyek ACTIVE; tugas selesai boleh menunjuk keanggotaan INACTIVE; reopen dengan assignee nonaktif mengosongkan assignee dalam transaksi yang sama | [OWNER] S-1, OA-20 · penegakan service + trigger [REK] S2b · reopen saat assignee masih aktif: usul dipertahankan [REK] (celah D-1) |
| `task_assignment_history` | tugas, Mandor, mulai/akhir, aktor, alasan, snapshot nama/role | Append-only; setiap penugasan, penggantian, pengosongan (pengeluaran, offboarding, reopen) tercatat | [OWNER] OA-23 · bentuk [REK] |
| `daily_reports` | `company_id`, `project_id`, `author_user_id`, `work_date`, status, `client_report_id`, `author_role_snapshot` | Satu logbook per Mandor/proyek/tanggal; `REJECTED` membebaskan kombinasi itu | [OWNER] OA-14, OD-33 · predikat constraint parsial dan status dasarnya dirancang dan diaudit **sebelum M8** [REK]. `client_report_id` unik permanen [REK] |
| `report_revisions` | `revision_no`, `client_revision_id`, isi beku | Revisi yang diterima server immutable; tanpa `PATCH`; revisi n+1 untuk `REVISION_REQUIRED` | [OWNER] OA-08, OA-10 |
| `report_entries` | aktivitas, progres, rujukan tugas | Field wajib, lampiran non-foto, dan semantik progres belum diputuskan | [PENDING OD-07, OD-24] |
| `report_reviews` | keputusan `APPROVED / REVISION_REQUIRED / REJECTED`, alasan | Gantt Actual hanya dari Approved | [OWNER] OA-08, OA-12 · reviewer saat Admin tidak ada [PENDING OD-04] |
| `media_objects` | `company_id`, `project_id` NOT NULL, `uploaded_by`, `client_media_id`, `state`, `report_id` nullable | Diunggah dan diverifikasi sebelum pengiriman final; satu media milik satu laporan; dipakai ulang hanya di revisi laporan yang sama; dijaga database dan transaksi | [OWNER] (aturan media) · DDL, trigger, locking ERR-2 [REK] S2c/M9 · media lama tidak dapat dipakai logbook baru setelah REJECTED (celah D-3) |
| `report_attachments` | PK `(revision_id, media_id)` | Dibuat hanya di transaksi kirim; ACK hanya setelah seluruh isi wajib tersimpan | [OWNER] · FK komposit `ON DELETE RESTRICT` [REK] |
| `project_renders` | render 3D proyek | Pengunggah belum diputuskan | [PENDING U5-O6] |
| `audit_events`, catatan idempotensi | aktor, aksi, waktu | Audit dicatat sejak awal; akses audit dan ekspor belum diputuskan | [REK] · [PENDING OD-28] |

## 4. Bukan bagian ERD v1

Penyimpanan lokal mobile (SQLite berpartisi, outbox), Gantt Planning penuh (OD-18), AI (OD-19), notifikasi (OD-27), dan Vendor (kelas B).
