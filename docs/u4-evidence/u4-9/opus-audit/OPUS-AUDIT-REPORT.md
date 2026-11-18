# U4-9 — Laporan Audit Independen (Claude Opus, read-only)

**Keputusan: AUDIT PASS WITH NOTES.** Tidak ada temuan CRITICAL atau MAJOR. Ada 1 temuan MODERATE (perilaku drift/STALE di form) yang disarankan diperbaiki Sonnet setelah Owner memutuskan. Keputusan akhir ada di Owner.

Rentang audit: `d8c51e3..390d8a5` (U4-9 saja). Tanggal: 2026-11-18. Auditor tidak mengubah, commit, atau push apa pun. Fingerprint repo (HEAD + status + diff) sama sebelum dan sesudah audit: `33370d1285cf8030`. Semua keluaran audit ada di folder ini (scratchpad, di luar repo).

## 1. Git dan integritas
- Branch `feat/u4-core-ui`, HEAD `390d8a539dc635511c5486cdfef878f464d518a0`, upstream `origin/feat/u4-core-ui` = `5636bf1`, ahead 6 / behind 0.
- Rantai linear: `5636bf1 → d8c51e3 (U4-8) → 36727af → ab9cf0b → 4b03f60 → effdedf → 390d8a5`. Kelima commit U4-9 ada dan merupakan leluhur HEAD. Sesuai laporan.
- Working tree: hanya `CLAUDE.md` dan `proyekin/src/components/layout/logo.tsx` (milik Owner, belum di-commit). Tidak ada yang ter-stage.
- Catatan: `390d8a5` menyentuh dua komentar `labels.ts` milik unit lama (baris 240 Dashboard Access Correction, 278 U4-8). Hanya komentar, atas instruksi Owner.

## 2. Pengujian yang saya jalankan sendiri pada HEAD (satu percobaan per suite, berurutan)
| Pemeriksaan | Hasil | Exit | Log |
|---|---|---|---|
| check:u4-task-detail | 210/210 | 0 | `check-u4-task-detail.log` |
| check:u4-task-status | 135/135 | 0 | `check-u4-task-status.log` |
| check:u4-task-assignee | 119/119 | 0 | `check-u4-task-assignee.log` |
| probe adversarial audit (store 89 + UI 3 + Guest 1 + drift 4) | 95/97; 2 "FAIL" = artefak deteksi probe (lihat M1) | 1 | `probe.log`, `probe/probe-results.json` |
| lint | 0 galat, 1 peringatan lama `mock.ts` | 0 | `lint.log` |
| typecheck | lulus | 0 | `typecheck.log` |
| check:contrast | 57/57 | 0 | `check:contrast.log` |
| check:tokens | lulus | 0 | `check:tokens.log` |
| check:u4-foundation | 412/412 | 0 | `check:u4-foundation.log` |
| production build | percobaan 1 dihentikan advisory Next.js (exit 1); percobaan ulang sesuai petunjuk advisory exit 0, 31/31 halaman | 0 | `build-1.log`, `build-2.log` |
| hook uji di output production | 0 berkas JS; 1 source map server (`.js.map`, tidak dikirim ke klien) memuat teks komentar `dev-test-hooks` | — | lihat m13 |
Setiap suite browser didahului satu pemanggilan `next dev` pemancing (`prime.mjs`), yang dihentikan advisory lalu menulis receipt. Output skrip diarahkan ke scratchpad, jadi tidak ada evidence Sonnet yang ditimpa.

**Tidak saya jalankan ulang (memakai log Sonnet, dengan alasan):**
- `check:u4-access`: skrip menulis sementara ke `src/data/mock.ts` (menambah Guest), yang dilarang batasan audit. Diganti probe no-leakage dan Guest sendiri (fase U dan G).
- `check:u4-tasks`, `check:responsive-lists`, `check:browser`, `check:u4-components`, `check:u4-project-detail`, `check:dashboard-access`, `check:u4-projects`, `check:u4-project-crud`, `check:dynamic-routes`: tidak berisiko tinggi untuk U4-9, dan Owner meminta tidak mengulang tanpa alasan. Log Sonnet berasal dari kode yang sama dengan HEAD: setelah log final tidak ada berkas kode yang berubah selain komentar `labels.ts` (`effdedf`, `390d8a5`).
- `check:u4-project-members` dan `check:login-touch`: lihat ENVIRONMENT dan BASELINE.

## 3. Audit otorisasi (store, bukan hanya UI)
Kode: `mock-store.ts` `changeTaskStatus`/`reassignTask` → `resolveTaskActor` (pelaku dari `state.users` berdasarkan id, Guest ditolak via `canAccessSection`) → `findVisibleTask` (`canViewTask`) → Arsip → `canChangeTaskStatus`/`canReassignTask` → validasi → `commit`. Aturan role hanya dari `access.ts`, yang tidak berubah sejak `d8c51e3`.
Probe fase S, 89/89 lolos. Setiap penolakan juga memeriksa bahwa seluruh state tidak berubah:
- **Admin Kantor lain** (Rina, tanpa proyek), semua t-001..t-006 → `NOT_FOUND`, identik dengan `t-999`, juga dengan acuan basi dan kandidat palsu (tidak bocor lewat `STALE`/`INVALID_ASSIGNEE`).
- **Anggota Tim** (Dewi) atas t-001/t-003/t-004/t-005 → `NOT_FOUND` identik; reassign tugas miliknya → `FORBIDDEN`; status tugas miliknya → sukses, hanya `status`.
- **Mandor** (Ahmad): status/reassign tugas Mandor lain (t-003, t-005) → `FORBIDDEN`; reassign tugas miliknya → `FORBIDDEN`; reassign t-002 ke Mandor lain, ke dirinya, atau ke Admin → `INVALID_ASSIGNEE`; tugas tanpa penanggung jawab → `FORBIDDEN`; status tugas miliknya dan tugas Anggota Tim → sukses, hanya `status`.
- **Guest / pelaku palsu / null** → `FORBIDDEN`, sama untuk t-002 dan t-999. Role yang dipalsukan (`{...Dewi, role: "OWNER"}`) di-resolve kembali ke Dewi → `NOT_FOUND`.
- **Kandidat dicabut keanggotaannya** → `INVALID_ASSIGNEE`. **Role global kandidat berubah** (fixture memori, dipulihkan) → `INVALID_ASSIGNEE`.
- **Proyek menjadi Arsip sebelum simpan** → `ARCHIVED` untuk lima pelaku/aksi, state tidak berubah.
- **Integritas:** reassign hanya mengubah `assigneeId`/`assigneeName`; status hanya `status`. Users, projects, members, dan tugas lain identik. Acuan basi → `STALE`; nilai bukan enum atau status yang sama → `ERROR`.
UI (fase U): Rina→t-002, Dewi→t-001, Dewi→t-005 memberi judul dokumen, h1, dan isi `main` yang identik dengan `/tugas/t-999`.
Guest (fase G; pengguna Guest hanya di memori tab, login lewat form, navigasi klien): `/tugas/t-999` dan `/tugas/t-001` sama-sama berakhir di `/akses-ditolak`, tanpa not-found atau konten detail yang pernah terlihat.
**Kesimpulan:** tidak ada bypass otorisasi atau kebocoran keberadaan tugas di level store maupun tampilan. Ini tetap representasi mock di klien, **bukan keamanan server-side** (lihat Keterbatasan).

## 4. Temuan

### CRITICAL — tidak ada
Diverifikasi lewat pembacaan alur store/akses dan probe adversarial 89 kasus (bagian 3).

### MAJOR — tidak ada
Mutasi aman (STALE tidak menimpa, penolakan tidak mengubah state, field di luar izin tidak tersentuh). Aturan bisnis lima role, G1, J5, J6, dan aturan progres sesuai. Tidak ada regresi pada suite yang dijalankan ulang.

### MODERATE
**M1 — Drift/STALE: simpan pertama setelah peringatan selalu ditolak, tanpa umpan balik yang berubah**
- Lokasi: `proyekin/src/components/tasks/task-status-field.tsx:58-61, 97-108`; `task-assignee-field.tsx:82-87, 134-136`. Dikunci sebagai perilaku benar oleh `proyekin/scripts/check-u4-task-status.mjs:542`.
- Bukti (probe fase D, `probe-results.json` → `driftStatus`, `driftAssignee`): status t-003 diubah di luar form → peringatan "…sudah berubah menjadi Dalam Progres… lalu pilih dan simpan ulang" tampil. Pengguna memilih Selesai dan menyimpan → ditolak `STALE` (store tetap `IN_PROGRESS`), **teks pesan identik dengan sebelumnya**. Simpan kedua berhasil. Pola sama pada penanggung jawab (t-002).
- Reproduksi: Owner buka `/tugas/t-003`, ubah status lewat operasi lain (hook dev atau komponen lain di tab yang sama), pilih status baru, klik Simpan.
- Dampak: (a) instruksi "pilih dan simpan ulang" pasti gagal sekali; (b) wilayah `role="status"` tidak berubah teks, jadi pembaca layar tidak mengumumkan penolakan (WCAG 4.1.3) dan pengguna awas tidak melihat perubahan; (c) bila pilihan sama dengan nilai terbaru, tombol nonaktif dan peringatan menetap sampai aksi lain. Integritas data tetap aman.
- Rekomendasi: anggap state yang sudah ditampilkan di peringatan sebagai acuan baru (sinkronkan `expected` saat peringatan drift ditampilkan atau saat pengguna memilih ulang), atau bedakan pesan pasca-penolakan agar diumumkan. Mengubah asersi baris 542 memerlukan persetujuan Owner.

### MINOR
- **m1** `task-status-field.tsx:162-168`, `task-assignee-field.tsx:201-207`: wilayah `role="status"` dengan `tabIndex={-1}` dan `outline: none` menerima fokus programatik. Indikator fokus tidak terlihat (bukan pelanggaran ketat 2.4.7 karena bukan kontrol, tetapi pengguna keyboard kehilangan posisi), dan fokus ke live region bisa membuat pengumuman ganda. Rekomendasi: cincin fokus token, atau fokus ke heading kartu.
- **m2** `task-assignee-field.tsx:62-78`: `setState` saat render (`staleSelection`). Skenario render-antara yang diajukan code-review **tidak dapat direproduksi secara penalaran**, karena React 18 menggabungkan update sinkron setelah `await` dalam satu render dan penolakan store tidak meng-`commit`. Polanya rapuh; pindahkan ke turunan murni atau handler.
- **m3** `task-detail.tsx:167,172`: `notFound()` dilempar dari komponen klien; tidak pulih otomatis bila store terisi lagi di URL yang sama. Tidak terjangkau di mock satu tab (lingkup pelaku tidak hilang karena mutasinya sendiri). Informasional.
- **m4** `mock-store.ts:249,297`: `ARCHIVED` diperiksa sebelum `FORBIDDEN` (diverifikasi: Ahmad atas t-003 di proyek Arsip → `ARCHIVED`). Tidak ada kebocoran (pelaku dapat melihat tugas dan lencana Arsip). Sesuai urutan yang didokumentasikan; tidak perlu diubah.
- **m5** Gerbang Arsip Part 2 vs Part 3 (temuan minor tertunda 1): **perbedaan struktur saja, tanpa perbedaan perilaku**. Cabang "proyek tidak ada" tidak terjangkau karena `canViewTask` (`access.ts:327`) mengembalikan false → `NOT_FOUND` lebih dulu di kedua fungsi. Penyatuan opsional.
- **m6** `mock-store.ts:11` (temuan minor tertunda 2): kalimat "store ini TIDAK memeriksa role" bertentangan dengan paragraf pengecualian U4-9 di bawahnya. Komentar saja; perbaiki kalimat.
- **m7** `mock-store.ts:215-218`: `resolveTaskActor` memercayai `id` pemanggil (`{ id: "u-001" }` = Owner). Wajar untuk mock (sesi `sessionStorage` juga dapat diubah), tetapi komentar "objek palsu tidak dipercaya" terlalu kuat. Perjelas: hanya role yang di-resolve ulang.
- **m8** Duplikasi kerangka umpan balik antara dua field (temuan minor tertunda 3): sekitar 80 baris sama. Ikut memperbesar risiko M1 diperbaiki di satu tempat saja. Rekomendasi: hook bersama.
- **m9** `mock-store.ts:206`: `TASK_STATUSES` adalah daftar kedua di samping `TASK_STATUS_LABELS` (sumber opsi UI). Status baru akan selalu `ERROR`.
- **m10** `task-detail.tsx:172`: `getVisibleTasks().some` setara dengan `canViewTask`, jadi O(n) per render. Dipertahankan karena diwajibkan keputusan Owner Part 1 no. 3; ubah hanya atas izin Owner.
- **m11** `ui/info-item.tsx`, `ui/back-link.tsx` baru, sedangkan `project-detail.tsx` masih memakai salinan lokal. Konsistensi; di luar scope U4-9 untuk direfaktor.
- **m12** `scripts/check-u4-task-assignee.mjs:59`: fixture Fajar dimasukkan ke `MOCK_USERS` (sama dengan `SEED.users`), sehingga asersi unit setelahnya berjalan di atas seed tercemar. Fidelitas uji, bukan asersi palsu.
- **m13** Dokumentasi: klaim "0 berkas penanda hook" (TD §23, handoff 24) tidak persis bisa direproduksi. Pada build audit ada 1 `.js.map` sisi server yang memuat teks komentar. Berkas JS yang dieksekusi tetap 0 dan tidak ada source map di `.next/static`. Perjelas perintahnya (`--include=*.js`).
- **m14** Harness axe (4 skrip, `ab9cf0b`): diff diverifikasi tidak menghapus atau melemahkan asersi, skip link, atau rute. Namun portal dilepas permanen (overlay galat dev hilang untuk sisa halaman), blok disalin di 4 skrip, dan `exclude` lama redundan. Rekomendasi: helper bersama `scripts/lib/` yang memulihkan portal.
- **m15** UX copy (5 catatan Part 5): semua valid dan minor. Prioritas: ganti "lingkup akses" dengan bahasa awam; kalimat hanya-baca dan `NOT_FOUND` store tanpa langkah berikutnya; "memenuhi syarat" kabur; `ERROR` hanya "Coba lagi".
- **m16** Tombol nonaktif sangat pucat (dikecualikan dari 1.4.3, tetapi kurang terbaca). Kegunaan.
- **Selesai:** klaim "Copy disusun dengan design:ux-copy" di `labels.ts` sudah dinetralkan (`effdedf`, `390d8a5`); `grep design:ux-copy proyekin/src` = 0.

### ENVIRONMENT
- Advisory Next.js 16.4.2 menghentikan pemanggilan `next dev`/`next build` pertama tanpa receipt. Dikonfirmasi independen: keempat pemancing saya dihentikan advisory, dan build pertama exit 1 lalu percobaan ulang exit 0. Pesan advisory juga meminta agen menawarkan upgrade; upgrade adalah keputusan Owner, tidak dijalankan.
- `check:u4-project-members` 113/114 (log Sonnet): satu asersi "build production berhasil" gagal karena build internal dihentikan advisory. Konsisten dengan mekanisme di atas; asersi G lain lulus. Tidak saya jalankan ulang. Status: ENVIRONMENT, bukan regresi U4-9.
- Timeout `/u4-spike` (satu run lama Sonnet): tidak muncul pada run saya (`check:u4-task-detail` 210/210). Tetap UNRESOLVED-tidak-direproduksi; tidak ada bukti regresi aplikasi.

### BASELINE EXCEPTION
- `check:login-touch` 240/244: empat FAIL logo 92x40 vs 91x40 di `u4-9/part4/rerun/check-login-touch.log` **identik baris per baris** dengan `dashboard-access/baseline/login-touch/results.json`. Penyebab terkait perubahan `logo.tsx` Owner yang belum di-commit. Bukan U4-9.

## 5. Penilaian khusus yang diminta Owner (bagian G)
1. Delapan temuan code-review Part 5:
   - #1 drift → M1 (dikonfirmasi probe).
   - #2 setState saat render → m2 (tidak dapat direproduksi).
   - #3 urutan ARCHIVED → m4 (tanpa kebocoran).
   - #4 `notFound()` klien → m3.
   - #5 duplikasi harness → m14.
   - #6 klaim skill → selesai.
   - #7 `outline: none` → m1.
   - #8 dua kali hitung akses → m10.
2. Lima catatan UX copy → m15.
3. Tiga temuan minor tertunda → m5 (struktur saja), m6, m8.
4. Komentar klaim skill → selesai, diverifikasi.
5. `denied → not-found` di `check-u4-access.mjs` → **penyesuaian sah, bukan pelemahan**. Aturan ini ditegaskan ulang Owner pada instruksi audit ini, Guest tetap diuji `denied`, dan pengamat kebocoran diperluas dari kasus `denied` saja ke semua kasus non-`allowed`, jadi lebih ketat. Catatan di luar scope: detail **proyek** di luar lingkup masih `denied` (U4-5), berbeda dari tugas; Owner dapat menyelaraskannya kelak.
6. HTML prerender memuat data seed → keterbatasan arsitektur (bagian 6).
7. `nextjs-portal` axe → dev-only. Tiga suite U4-9 yang saya jalankan memakai axe lama (portal tetap di DOM) dan tetap 0 pelanggaran.
8. Timeout `/u4-spike` → ENVIRONMENT/unresolved, tidak direproduksi.
9. `check:u4-project-members` → ENVIRONMENT.
10. `login-touch` 4/244 → BASELINE EXCEPTION terverifikasi.

## 6. Keterbatasan arsitektur (bukan temuan U4-9; wajib diselesaikan di backend)
- Otorisasi berjalan di store mock klien; sesi di `sessionStorage` dapat diubah siapa saja; tanpa sesi aplikasi berjalan sebagai Owner demo (keputusan U3).
- HTML `/tugas/t-001` (prerender, HTTP 200) memuat judul tugas seed, sedangkan `/tugas/t-999` HTTP 404. Seluruh data seed juga ada di chunk JS klien (judul t-001 ditemukan di 3 berkas `.next/static`), jadi HTML tidak menambah informasi baru. Penyamaan "hasil observable" hanya berlaku di level tampilan.
- Belum diuji: pembaca layar fisik, native `<select>` di Android/iOS sungguhan (U4-PLAN mengharuskan cek manual Owner).

## 7. Skill yang dipanggil di audit ini
- `code-review` (level high, baca-saja, tanpa `--fix`/`--comment`): 10 temuan, dinilai di atas. Fingerprint repo tidak berubah.
- `design:accessibility-review`: checklist WCAG 2.1 AA diterapkan ke kode, screenshot 375/768/1280, dan hasil axe. Menghasilkan M1(b), m1, m16.
- `verification-before-completion`: verifikasi ulang HEAD, status, remote, port, dan exit code aktual sebelum keputusan.

## 8. Evaluasi visual (screenshot dari run audit, dilihat langsung)
- `task-status/budi-t-003-stale-1280.png`: hierarki jelas. Menunjukkan M1(c): pilihan sama dengan status terbaru, tombol nonaktif, peringatan menetap.
- `task-status/dewi-t-006-375.png`: kontrol selebar penuh dan terjangkau jempol; halaman panjang.
- `task-assignee/siti-t-004-768.png`: rapi.
- Di semua viewport tombol nonaktif pucat; lencana "Insight" adalah overlay `next dev`.
- Tidak semua screenshot dilihat.

## 9. Unresolved
M1; m1–m16 (kecuali yang ditandai selesai); timeout `/u4-spike` (tidak direproduksi); `check:u4-project-members` 1 asersi (environment); baseline `login-touch` (Owner); cek manual native select dan pembaca layar.
