# PROYEKIN — Register Keputusan Owner (M0)

**Versi:** 1.0-usulan (2026-11-29) · **Status:** usulan dokumen pengikat untuk persetujuan Owner. Register ini **mencatat** keputusan yang sudah ada; ia tidak membuat keputusan baru, tidak menyetujui Roadmap R2, dan tidak memberi izin implementasi, spike, commit, atau push.

## 1. Prioritas bila sumber bertentangan

1. Keputusan Owner terbaru yang eksplisit (termasuk keputusan di percakapan yang dicatat di register ini).
2. Addendum Owner yang mengubah keputusan sebelumnya (OA-27 rev. 1; butir Closure yang disahkan per butir).
3. Proposal arsitektur V2.2 §27 (amendemen otoritatif), lalu V2.2 lainnya.
4. Spesifikasi kanonis `docs/deep-research-report.md` pada bagian yang tidak bertentangan.
5. Rekomendasi teknis (Opus, R2, Errata): **bukan** keputusan bisnis.

Label: **CLOSED** = keputusan Owner final · **APPROVED** = disetujui Owner per butir · **PENDING** = menunggu Owner · **REK** = rekomendasi teknis · **TEMP** = rancangan sementara fail-closed · **HOLD** = ditahan Owner.

## 2. Sumber yang dirujuk

| Dokumen | SHA-256 (awal) | Status dokumen |
|---|---|---|
| Proposal Mobile-Backend V2.2 Post-Opus Audit | `cefca1dc7bec…` | Draf; keputusan OA di dalamnya Owner-approved |
| Addendum OA-27/OD-31 rev. 1 | `2101ab169248…` | Owner-approved |
| V2.2 Audit Closure Addendum | `401c4702a826…` | Draft for Owner review; disahkan hanya per butir (§7) |
| Roadmap Implementasi Produksi R2 | `7510ea812929…` | Rekomendasi; belum disetujui |
| Errata Final R2 | `675644c8ad02…` | Rekomendasi; belum disetujui; disusun ulang tanpa hash asli |
| Register Konflik Pengganti R1 E2 (draf dasar → versi 1.0) | `3a73ac71c804…` | `CHANGES`; versi 1.0 **APPROVED** (I-6, Owner, 2026-11-29): `docs/architecture/PROYEKIN-R1-E2-Replacement-Conflict-Register.md` |
| Owner Decision Record Pra-M0 2026-11-29 | `5424585a8e1d…` | Catatan keputusan Owner |
| OD-17 Owner Decision Addendum (draf) | `ac9be39c5dbc…` | Catatan serah terima; bukan pengganti persetujuan langsung |
| Next Owner Actions OD-17/OD-26/M0 (2026-11-29) | `89ab8c4487f3…` | Rekomendasi untuk Owner; dasar koreksi G3 dan OD-26 Decision Record |
| OD-26 Decision Record | `docs/architecture/PROYEKIN-OD26-DECISION-RECORD.md` | **APPROVED** (I-5, Owner, 2026-11-29) |

Arsip salinan sumber di repository memerlukan izin Owner tersendiri.

## 3. CLOSED

| ID | Keputusan | Sumber |
|---|---|---|
| OA-01 | Website untuk Owner dan Admin Kantor; aplikasi native React Native + Expo khusus Mandor | V2.2 §2 |
| OA-02, OA-03 | Mobile adalah alat pelaporan; tanpa kelola proyek, anggota, tugas utama, Gantt Planning, persetujuan, perusahaan, atau role | V2.2 §2 |
| OA-04, OA-14 | Satu logbook per Mandor per proyek per tanggal kerja; beberapa Mandor boleh berlogbook pada tanggal yang sama; satu logbook berisi beberapa aktivitas | V2.2 §2 |
| OA-05, OA-07 | Multi-company; isolasi seluruh data ditegakkan backend; konteks perusahaan dari identitas dan sesi | V2.2 §2 |
| OA-06 | Tepat satu Owner per perusahaan; pengalihan eksplisit, atomik, teraudit | V2.2 §2 |
| OA-08 | Admin penanggung jawab reviewer utama; Owner opsional; Mandor tidak menyetujui laporannya; hasil Approved, Revision Required, Rejected | V2.2 §2 |
| OA-09 | Satu identitas terpusat; role dan `companyId` dari klien bukan sumber kebenaran | V2.2 §2 |
| OA-10 | Offline-first; `Submitted` hanya setelah konfirmasi server | V2.2 §2 |
| OA-11, OA-15 | Persona: Owner, Admin Kantor, Mandor, Guest. Anggota Tim dihapus; tanpa pengganti. Tanpa anggaran. Dokumen hanya render 3D dan foto laporan | V2.2 §2 |
| OA-12 | Gantt Actual hanya dari data yang disetujui reviewer | V2.2 §2 |
| OA-13 | AI tanpa jalur keputusan atau tulis; bukan penghambat MVP | V2.2 §2 |
| OA-16, OA-17 | Delegasi rekomendasi teknis database dan auth kepada Opus; spike wajib; bukan izin implementasi | V2.2 §2 |
| OA-18 | Pemisahan W2a (inti, dependency mobile) dan W2b (dashboard/cleanup, bukan dependency mobile) | V2.2 §2 |
| OA-19 | Satu jenis role Admin Kantor; penanggung jawab proyek adalah penugasan | V2.2 §2 |
| OA-20 | Mandor tidak mengubah status atau assignee tugas; hanya membuat laporan | V2.2 §2 |
| OA-21 | Email wajib bagi Mandor; Admin menyediakan akun lewat alur aman; Admin tidak mengetahui atau menetapkan sandi | V2.2 §2 |
| OA-22, OA-23 | Offboarding berbeda dari pemindahan proyek; boleh tanpa pengganti setelah peringatan dan konfirmasi; tugas belum selesai tanpa penanggung jawab; atribusi dan riwayat tetap | V2.2 §2 |
| OA-24 | `docs/deep-research-report.md` kanonis; root adalah mirror | V2.2 §2 |
| OA-25 | Arah database: PostgreSQL shared schema, SQL migrations, Kysely, composite FK, RLS — **bersyarat S1/S2/S4/S5** | V2.2 §2 |
| OA-26 | Arah auth: Better Auth pada NestJS Express, sesi DB opaque — **bersyarat S3/S4** | V2.2 §2 |
| OA-27 (OD-31) | Keanggotaan Mandor pada proyek: Owner atau Admin penanggung jawab proyek itu; offboarding perusahaan: setiap Admin aktif; luar cakupan hanya agregat | Addendum OA-27 rev. 1 |
| OD-01 | Satu membership ACTIVE per pengguna; boleh bergabung ke perusahaan lain setelah membership lama inactive; tanpa pemilih perusahaan | Owner, percakapan 2026-11-28 |
| OD-05, OD-20, OD-21, OD-22 (kebijakan), OD-29, OD-30 | Ditutup oleh OA-14, OA-15, OA-20, OA-21, OA-19, OA-22/OA-23 | V2.2 §27.8 |
| — | Tidak ada penghapusan tugas; matriks V2.2 yang menyebut "hapus" tugas adalah redaksi lama | Owner, percakapan 2026-11-28 |
| — | Mandor kehilangan akses ke proyek lama beserta riwayatnya; Owner/Admin berwenang tetap melihat | Owner, percakapan 2026-11-28; Closure §1.3 |
| — | Reopen tugas mengikuti Closure Addendum | Owner, percakapan 2026-11-28 |
| — | Tanpa mock API, fake API, atau mode demo pada jalur produksi; tanpa data dummy di database produksi; fixture hanya di test/staging; tanpa klaim terkirim tanpa ACK; asersi keamanan tidak dilemahkan | Owner, percakapan 2026-11-28 (menggantikan V2.2 §14.5 dan §22.2 sejauh menyangkut mock server) |
| — | Media: diunggah dan diverifikasi sebelum pengiriman final; satu media dimiliki satu laporan, boleh dipakai ulang di revisi laporan yang sama, dijaga database dan transaksi; race dan locking wajib diuji; ACK hanya setelah seluruh isi wajib tersimpan; timeout direkonsiliasi lewat lookup | Owner, percakapan 2026-11-28 |
| F1, F2 | Dokumen hanya render 3D dan foto laporan; anggaran dihapus total | Owner 2026-10-28 |

## 4. APPROVED (Owner Decision Record Pra-M0, 2026-11-29)

| ID | Isi yang disetujui |
|---|---|
| S-1 / K1 | Syarat assignee harus Mandor dengan keanggotaan proyek aktif berlaku untuk penugasan baru dan tugas belum selesai. Tugas selesai boleh mempertahankan atribusi walau keanggotaan Mandor sudah `INACTIVE`. Pengeluaran atau offboarding mengosongkan assignee tugas belum selesai dan mencatat riwayat dalam transaksi yang sama. Reopen dengan assignee nonaktif: assignee dikosongkan dan dicatat dalam transaksi yang sama; tugas tetap kosong sampai Owner atau Admin penanggung jawab menugaskan Mandor aktif. Mandor tidak boleh mengubah status atau melakukan reopen |
| OD-33 | Unique parsial: laporan `REJECTED` membebaskan kombinasi Mandor/proyek/tanggal untuk logbook baru. Laporan ditolak beserta revisi dan review tetap tersimpan dan immutable. Constraint dirancang dan diaudit sebelum M8; rancangan SQL lama tidak otomatis benar. `client_report_id` dan identitas revisi tetap mencegah duplikasi retry. Teks reviewer membedakan `REVISION_REQUIRED` dari `REJECTED` |
| S-2a, S-2b | Email wajib dan terverifikasi untuk semua akun terautentikasi; Admin tidak pernah mengetahui, menetapkan, atau mengatur sandi pengguna lain; Guest tanpa akun |
| S-3 | Draf dan antrean tidak dibuang diam-diam setelah akses dicabut; penjelasan ditampilkan; opsi buang eksplisit; tanpa `SUBMITTED` tanpa ACK; cache referensi dibedakan dari draf dan antrean; tanpa klaim hapus jarak jauh |
| S-4 | Lookup tunduk otorisasi; setelah akses dicabut: 404 seragam; pesan jujur bahwa status tidak dapat dikonfirmasi, tanpa menyatakan laporan pasti belum diterima; tanpa akses pengecualian ke riwayat |
| S-5 | Pratinjau sebelum offboarding atau perubahan keanggotaan; rincian hanya dalam cakupan pelaku, selebihnya agregat; konfirmasi eksplisit; pratinjau basi ditolak; perubahan atomik. Nama route dan bentuk token ditentukan di kontrak API lalu diaudit |
| S-6 | Offboarding perusahaan dan pengeluaran Mandor dari proyek berada di W2a/M5 |
| J2 / G3 | Masuk amendemen M0 (lihat Register Konflik Pengganti R1 E2) |
| Register E2 | `CHANGES`: sembilan perbaikan disetujui; versi 1.0 **APPROVED** (I-6, Owner, 2026-11-29): `docs/architecture/PROYEKIN-R1-E2-Replacement-Conflict-Register.md` |
| Editor `CLAUDE.md` | `SONNET-OWNER`: Sonnet menyiapkan diff → Owner menyetujui isi → Owner memberi izin penerapan → Sonnet menerapkan hanya itu → Opus mengaudit → Owner menetapkan PASS |

## 5. Status khusus

| Item | Status | Keterangan |
|---|---|---|
| OD-17 | **CLOSED — PASS WITH NOTES** (Owner, 2026-11-29); arah: Backup → Verify → Independent Clone → Selective Migration → Independent Audit | Dilaksanakan: cadangan `C:\proyekin-backups\OD17-20261129`, clone `C:\proyekin-prod`, G1 `d787476`, G2 `819afd3`, G3 `52e0789` (§10–§11, dengan koreksi lokasi skrip push dan urutan gerbang pre-push), di-push ke `origin/feat/u4-core-ui` oleh Owner lewat skrip resmi; audit independen Opus selesai. **Catatan 2026-11-29:** struktur repository (rekomendasi: satu repository dengan aplikasi independen tanpa workspaces) tetap **PENDING sebagai keputusan Owner terpisah** dan tidak diputuskan oleh penutupan OD-17; CI ditunda ke M1a; pengecualian PNG aset Expo ditunda ke M6a |
| OD-26 | **DECIDED (R-B)** | 26-1 sampai 26-5 menurut `docs/architecture/PROYEKIN-OD26-DECISION-RECORD.md`, disetujui Owner (keputusan I-5, 2026-11-29) |
| U4-9 | **HOLD** | Bukan PASS; bukti dan konflik status direkonsiliasi lebih dulu |
| U4-10 | **HOLD** | Belum di-commit; evidence, audit 2026-11-27, F-1, daftar path, test runner, dan risiko tumpang tindih direkonsiliasi lebih dulu |

## 6. PENDING keputusan Owner per milestone

| Dibutuhkan sebelum | ID |
|---|---|
| M0 | Adopsi baseline M0; persetujuan dokumen M0 |
| M1a | Izin spike (OD-17 sudah CLOSED, 2026-11-29) |
| M1b | OD-15 (hosting, email, wilayah data, anggaran operasional) |
| M3 | OD-03 (onboarding Owner), nilai OD-14 (sesi) |
| Fitur M4 | OD-23 (transfer Owner, operator), OD-32 (reaktivasi Mandor) |
| M5 sampai R1p | OD-35 usul (penghalang hapus proyek karena laporan/media) |
| M6a | OD-13 (enkripsi lokal), OD-16 (distribusi dan akun store) |
| M7 | OD-08 (tugas yang boleh dilaporkan, visibilitas; menggantikan G5) |
| M8 | OD-06 (tanggal mundur), OD-07 (field logbook, lampiran non-foto), OD-24 (semantik progres) |
| M9s / M9 | OD-10 (storage) / OD-11 (batas foto, isi galeri) |
| M10 | OD-04 (review saat Admin tidak tersedia), OD-09 (koreksi setelah Approved) |
| M11 | OD-14 (UX logout dan antrean) |
| M12a / M12b | Definisi metrik pengganti "progress anggota" (R1-E2-08) / U5-O6 (pengunggah render 3D) |
| Rilis | OD-12, OD-28, OD-34 usul |
| Pasca-MVP | OD-18, OD-19, OD-25, OD-27 |

Masih tercatat di repository dan perlu direkonsiliasi pada milestone terkait: G2, G4, G6–G8; U4-O5, U4-O6, U4-O8; U5-O1, O3, O4, O5, O7, O9, O11, O12.

## 7. Label status butir V2.2 Audit Closure Addendum

Dokumen Closure tetap **Draft for Owner review** sebagai keseluruhan. Tabel ini memberi label per butir tanpa mengubah dokumen aslinya.

| Butir | Isi | Label | Dasar |
|---|---|---|---|
| §1.1 | Mandor hanya melapor | CLOSED | OA-20 |
| §1.2 | Email dan verifikasi semua akun; Admin tidak mengatur sandi | APPROVED | S-2a, S-2b |
| §1.3 | Mandor kehilangan akses ke proyek lama | CLOSED | Owner 2026-11-28 |
| §1.3 | Antrean setelah akses dicabut | APPROVED | S-3 |
| §1.4 | Tanpa hapus tugas | CLOSED | Owner 2026-11-28 |
| §1.5 | Reaktivasi Mandor | PENDING | OD-32 |
| §1.6 | Pengeluaran/pindah vs offboarding | CLOSED / APPROVED | OA-22, OA-23, OA-27; S-1 |
| §2 | Batas kewenangan | CLOSED (substansi) | OA-27 |
| §2 | Perluasan prioritas ke V2.2 §14.2 dan §27.5 | REK | Belum disahkan per butir |
| §3 | Pratinjau, konfirmasi, basi, atomik | APPROVED (semantik) | S-5 |
| §3 | Uji canary kebocoran agregat | REK | Tidak disebut di S-5 |
| §4 | Reopen tugas | CLOSED | Owner 2026-11-28 |
| §4 | Assignee aktif vs atribusi (K1) | APPROVED | S-1 |
| §4 | Koreksi database lain (FK tanpa role, snapshot, constraint satu Owner) | REK | Mandat OA-16; menunggu S2 |
| §5 | Better Auth, cookieCache off, reset mencabut sesi, cookie Expo | CLOSED (arah) bersyarat S3/S4 | OA-26 |
| §5 | Verifikasi email semua akun | APPROVED | S-2b |
| §5 | Penyelarasan ERD sesi dengan adapter | REK | — |
| §6 | Empat persona | CLOSED | OA-15 |
| §6 | Offboarding lengkap di W2a | APPROVED | S-6 |
| §6 | Status OD-02 | REK (teknis) | Ditutup setelah S3-server, S4, S3 perangkat |
| §7 | Spike S1–S5 | NOT RUN | — |

## 8. Indeks bagian V2.2 yang digantikan (delta konsolidasi V2.3)

| Bagian V2.2 | Digantikan oleh |
|---|---|
| §5.1 K-01, K-02, K-03 | OA-15, OA-20, OA-21 (CLOSED) |
| §6.6, §8.1–§8.2 (alternatif auth) | OA-26 |
| §9.3 matriks "hapus" tugas | Tanpa hapus tugas (CLOSED) |
| §9.3, §10, §14.2, §27.2 (kewenangan Admin atas keanggotaan) | OA-27 |
| §12.3 dan §27.6 (REJECTED final; ilustrasi index parsial) | OD-33; constraint dirancang dan diaudit sebelum M8 |
| §13 ERD | `docs/architecture/PROYEKIN-ERD-v1.md` (rancangan, belum migration) |
| §14.5, §22.2 (mock server) | Larangan mock API (CLOSED) |
| §21 struktur repository | PENDING keputusan Owner terpisah (tidak diputuskan oleh OD-17, CLOSED 2026-11-29); rekomendasi V2.2: satu repository dengan aplikasi independen tanpa workspaces |
| §22 roadmap tahap 0–12 | Roadmap R2 + Errata sebagai kerangka milestone kerja (OD-26 26-4), dengan keputusan Owner mengungguli teksnya |
| §27.4 dan §27.6 `requireEmailVerification` khusus Mandor | S-2b: semua akun |
| §27.5 Kasus A langkah 4 (pencabutan sesi) | Tetap berlaku; dibuktikan di M5 |

## 9. REK dan TEMP yang aktif

- **REK:** seluruh struktur dan kriteria R2 + Errata; membership `PENDING` paralel; respons penyediaan akun yang seragam; DDL, penguncian, dan lookup media di Errata ERR-2 di luar aturan media CLOSED; koreksi database Closure §4 selain reopen dan K1; uji canary.
- **TEMP:** OD-35: FK `ON DELETE RESTRICT` membuat database menolak hapus proyek berlaporan atau bermedia. G2, G4, G6–G8: batas fail-closed di `access.ts`.

## 10. Celah desain yang masih harus ditutup

| ID | Celah | Sebelum |
|---|---|---|
| D-1 | Perilaku reopen saat assignee lama masih aktif belum dinyatakan (usul: dipertahankan; diuji) | ERD v1 / S2b |
| D-2 | Rancangan constraint unique parsial OD-33 | Audit sebelum M8 |
| D-3 | Logbook baru setelah REJECTED tidak dapat menaut media lama (media milik satu laporan) | M8/M9 |
| D-4 | 404 seragam (S-4) vs alur outbox ERR-2d yang mengulang POST setelah 404 | M9 |
| D-5 | Mandor yang di-offboard harus tetap dapat membuang draf (S-3) vs login tanpa membership | M3/M6b |
| D-6 | Riwayat membership saat bergabung ulang ke perusahaan yang sama | M2 |
