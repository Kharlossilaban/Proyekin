# U4-8 — Daftar tugas `/tugas`

Status: **PASS WITH NOTES** (verifikasi final 2026-11-13). Catatan: `check:login-touch` 4/244 karena `logo.tsx` Owner (identik
dengan baseline); kelemahan visual dan keterbatasan di §9–§10.

> **Representasi UI di atas mock, BUKAN otorisasi dan TIDAK production-ready.** Tidak ada backend, database, atau otorisasi
> server. Daftar hanya baca; perubahan tugas (U4-9/U4-10) belum ada. Seed tetap ada di bundel JavaScript.

## 1. Tujuan dan scope

Mengganti halaman tugas sementara (Langkah 3: semua role melihat 6 tugas, tanpa tautan, nama dari salinan teks lama) dengan daftar
tugas lintas proyek **sesuai lingkup pengguna aktif**, dengan filter Proyek/Status/Tenggat di URL. Tidak termasuk: detail dan
perubahan tugas (U4-9), buat/ubah tugas (U4-10), Kanban, hapus tugas, penugasan otomatis, status baru, anggaran, role baru.

## 2. Keputusan Owner yang diterapkan (2026-11-13)

1. Label **"(data demo)"** di samping progres pada `TaskCard` (semua pemakai: `/tugas`, tab Tugas detail proyek, style guide) dan
   tabel tugas detail proyek. Tabel `/tugas` **tanpa** kolom progres.
2. Label status tetap dari `labels.ts`: Belum Dimulai / Dalam Progres / Selesai. Tidak ada label atau enum baru.
3. Filter lewat query `?proyek=`, `?status=`, `?tenggat=`: dapat dibuka ulang, dibagikan, tetap saat kembali dari detail, dapat
   di-reset, **tidak pernah memperluas** lingkup. Proyek yang tidak ada **atau** di luar lingkup: pesan netral yang sama
   **"Proyek tidak ditemukan dalam lingkup Anda."**
4. Urutan presentasi: Terlambat → Jatuh tempo hari ini → Mendatang (tanggal naik) → Tanpa tenggat → Selesai. Tidak mengubah data.
5. Galat memakai `(app)/error.tsx` yang ada; tidak ada pemicu galat palsu atau hook uji baru (§10).

## 3. Lingkup per role (satu sumber `access.ts`)

`lib/task-list.ts` `getTaskListView` = `getVisibleTasks` (tugas) + `getVisibleProjects` (pilihan filter proyek). Filter hanya
menyempitkan hasil itu.

| Persona | Tugas (urutan) | Pilihan proyek |
|---|---|---|
| Budi (Owner) | t-002, t-003, t-005, t-006, t-004, t-001 | 5 proyek |
| Siti (Admin principal p-001, p-002) | sama (6) | p-001, p-002 |
| Ahmad/Eko (Mandor p-001, p-002; G5) | sama (6) | p-001, p-002 |
| Dewi (Anggota Tim; J5) | t-002, t-006 | p-001 |
| Rina (Admin Kantor tanpa proyek) | — (state kosong) | — |
| Guest / tanpa pengguna | 0 (unit); `/tugas` ditolak `PathGuard` (matriks `canAccessSection` di `check:u4-foundation`) | — |

Seed tetap **2 tugas terlambat** (t-002 28 Feb, t-003 5 Mar). G1 (Mandor) tidak tersentuh: daftar ini hanya baca; `access.ts`,
`mock-store.ts`, dan `types` tidak berubah di U4-8.

## 4. Berkas

| Berkas | Perubahan |
|---|---|
| `src/lib/task-list.ts` (baru) | Filter dari query (nilai status/tenggat tak dikenal diabaikan), query builder, urutan presentasi, `getTaskListView`, `sanitizeTaskListFilters`, `isDoneWithDeadlineFilter`. Fungsi murni; tanpa label. |
| `src/components/tasks/task-list.tsx` (baru) | Komponen klien: `PageHeader`, `DemoDataNotice showDeadlineReference`, form filter `role="search"` (3 `Select` native ukuran sentuh + "Atur ulang filter"), jumlah `role="status"`, kartu `TaskCard` bertaut (< `lg`), tabel 7 kolom (≥ `lg`), state memuat/kosong/filter kosong/tidak ditemukan, fallback `Suspense`. |
| `src/app/(app)/tugas/page.tsx` | Hanya `Suspense` + `TaskList` (sebelumnya membaca `MOCK_TASKS`). |
| `src/components/tasks/task-card.tsx` | Progres + "(data demo)"; nama progressbar menyebut data demo. |
| `src/components/projects/project-detail.tsx` | `TASK_UNASSIGNED` dari `labels.ts` (bukan konstanta lokal); sel progres tabel tugas: bar + "(data demo)" di bawahnya. |
| `src/lib/labels.ts`, `src/lib/project-relations.ts`, `src/components/style-guide/u4-demos.tsx` | Copy U4-8 (`TASK_LIST_TEXT` dll.), `formatProjectLabel`, demo style guide memakai helper itu. |

## 5. Skill yang dipanggil (tool `Skill`, sesi 2026-11-13)

| Skill | Kapan | Diterapkan |
|---|---|---|
| `design:design-system` (audit) | M0 | Komponen dipakai ulang; "Belum ditugaskan" dipindah ke `labels.ts`; pola filter disusun dari `Select` + `Label`. |
| `frontend-design:frontend-design` | Sebelum membangun | Satu hal yang menonjol: urgensi (urutan + kolom/lencana Tenggat); tanpa dekorasi baru; konvensi aplikasi dipertahankan. |
| `design:ux-copy` | Sebelum membangun | Seluruh copy (deskripsi, filter, jumlah, empat state, "(data demo)"); pesan tidak ditemukan identik untuk dua kasus. |
| `code-review` (medium, tanpa `--fix`/`--comment`) | Setelah suite pertama | 9 temuan, **semua ditangani**: proyek tidak valid terbawa saat filter lain diubah (diperbaiki + test), fallback `Suspense`, memo, satu `Map` proyek, helper label di style guide, Selesai+Tenggat dijelaskan, penantian siap dicatat, **kolom progres detail proyek terjepit** (terbukti di tangkapan; diperbaiki + asersi geometri red-green), konfirmasi positif mutasi mock. |
| `design:accessibility-review` | Setelah build | 0 kritis/mayor. Satu butir belum terbukti (fokus tetap di select setelah filter berubah, WCAG 3.2.2/2.4.3) kini diuji dengan keyboard sungguhan. |
| `verification-before-completion` | Sebelum klaim PASS | Tidak ada berkas berubah setelah suite final dimulai; `access.ts`/store/tipe tidak berubah; checklist §2–§3 dipetakan ke asersi. |

## 6. Pengujian (test-first; output + exit code dibaca; log di `docs/u4-evidence/u4-8/`)

**RED** pada kode lama (`m1/u4-tasks-RED-kode-lama.log`): unit 7/7 gagal (modul belum ada); browser **79 dari 111 gagal**. Dua run
RED awal berhenti karena harness melempar saat elemen belum ada; harness dibuat tahan (asersi tetap gagal, tidak crash) dan
`every()` pada array kosong diperketat (sebelumnya meloloskan secara kosong). Kontrol positif ditambahkan untuk pengamat kebocoran.

**Red-green geometri** (temuan review): tata letak sel progres lama → `bar: 0, overlap: true` (FAIL); perbaikan → `bar: 80`, tanpa
tumpang tindih (`m1/u4-tasks-RED-geometri-tata-letak-lama.log`, `m1/u4-tasks-GREEN-geometri.log`).

| Pemeriksaan (suite final, kode final) | Baseline M0 (`5636bf1`) | Final |
|---|---|---|
| `check:u4-tasks` (baru) | — | **173/173** |
| `check:responsive-lists` | 467/467 | **473/473** (blok `/tugas` diganti, §7) |
| `check:u4-project-detail` | 642/642 | **644/644** (+2 asersi, §7) |
| `check:u4-foundation` | 412/412 | 412/412 |
| `check:u4-access` / `u4-projects` / `u4-project-crud` | 201 / 261 / 129 | sama |
| `check:u4-project-members` (U4-7) / `dashboard-access` | 114 / 95 | sama |
| `check:u4-components` | 72/72 | 72/72 |
| `check:dynamic-routes`, `check:browser` | lolos | lolos |
| `check:no-budget`, `contrast`, `tokens` | 22/22, 57/57, lolos | sama |
| lint / typecheck / build | 0 error (1 warning lama) / 0 / 0 | sama |
| `check:login-touch` | 240/244 (baseline Owner) | 240/244, 4 FAIL **identik** |

Catatan run: satu run `u4-project-detail` di tengah (sebelum review) gagal sekali dengan axe `region` pada halaman not-found
(`.sr-only` di luar landmark); tidak terulang pada run ulang maupun suite final. Halaman itu tidak merender komponen U4-8; penyebab
pasti tidak terbukti (dicatat sebagai kegagalan sesaat).

## 7. Perubahan test lama (disengaja, berdasarkan keputusan Owner; tanpa menghapus asersi)

1. `check-responsive-lists.mjs` blok `/tugas`: komentarnya sudah menandai penggantian di U4-8. Asersi Langkah 3 diganti padanannya:
   lingkup per role (bukan "6 untuk semua"), urutan presentasi, kartu = satu tautan (bukan "tidak interaktif"), kolom tabel U4-8
   (tanpa Progres), catatan tanggal acuan tampil di desktop, progres "(data demo)". Untuk Dewi ditambah asersi "tugas di luar lingkup
   tidak tampil" dan asersi siap per halaman. 467 → 473.
2. `check-u4-project-detail.mjs`: sinyal "mock termutasi termuat" pindah dari teks `assigneeName` di `/tugas` lama ke akun Guest di
   `/masuk`; ditambah konfirmasi positif mutasi di store dan asersi bahwa `/tugas` U4-8 tidak memakai salinan legacy. 642 → 644.
3. `check-u4-foundation.mjs`: daftar literal pemakai `access.ts` + `lib/task-list.ts`, `components/tasks/task-list.tsx`.

## 8. Aksesibilitas (axe 0 di 375/768/1280 untuk semua persona yang diuji)

Filter berlabel; urutan Tab proyek → status → tenggat; fokus terlihat (dibandingkan dengan keadaan tanpa fokus); ganti filter lewat
keyboard memperbarui URL dan hasil dengan fokus tetap di select; jumlah hasil diumumkan; target sentuh ≥ 44px; select 16px; kartu
satu area tautan, tanpa aksi hover-only; tanpa overflow halaman. Uji manual dengan pembaca layar sungguhan (NVDA/VoiceOver) dan popup
`<select>` native di ponsel fisik **belum dilakukan**.

## 9. Evaluasi visual (tangkapan aktual, `docs/u4-evidence/u4-8/screens/`)

Dilihat: Owner 1280, Mandor 375, Siti 768, Dewi tidak ditemukan 1280, Rina 375, detail proyek tab Tugas 1280 (sebelum/sesudah
perbaikan). **Kuat:** tabel 7 kolom muat di 1280 (kode proyek di atas nama, pola U4-4); urgensi terbaca dari urutan dan lencana
merah; kartu 375 satu kolom dengan "(data demo)" jelas; 768 dua kolom; pesan tidak ditemukan netral dengan dua jalan keluar.
**Lemah:** di 375 catatan data demo + tiga filter bertumpuk mendorong kartu pertama ke bawah layar pertama; untuk pengguna dengan
lingkup kosong (Rina) filter tetap tampil walau tidak berguna; di not-found, select Proyek menampilkan "Semua proyek" sementara pesan
menyebut proyek tidak ditemukan (pesan dan tombol reset menjelaskan); indikator dev Next.js "N" muncul di tangkapan.

## 10. Keterbatasan

1. Mock, bukan otorisasi; sesi `sessionStorage`; tanpa sesi mode pengembangan memakai fallback Owner demo.
2. **Jalur galat**: daftar dari data mock tidak memiliki jalur gagal nyata; galat render ditangani `(app)/error.tsx` (ErrorState +
   "Coba lagi"). Tidak diuji otomatis karena tidak ada pemicu yang sah (keputusan Owner: tanpa pemicu palsu).
3. Guest pada `/tugas` diuji lewat unit (0 tugas) dan matriks `canAccessSection`; tidak ada uji browser khusus `/tugas` untuk Guest.
4. Nilai query status/tenggat memakai kode enum (`?status=IN_PROGRESS`), bukan teks Indonesia.

## 11. Commit

Commit U4-8 (lokal, belum di-push; akun push fase Task Management menunggu keputusan Owner). Basis: `5636bf1`.
