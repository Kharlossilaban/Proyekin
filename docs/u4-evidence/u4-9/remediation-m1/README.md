# U4-9 — Remediation temuan M1 (stale state). Dicatat Claude Sonnet (Builder)

**Status: REMEDIATION M1 SELESAI (builder check) — MENUNGGU VERIFIKASI ULANG OPUS DAN KEPUTUSAN OWNER.** Bukan PASS final U4-9.
Hanya temuan MODERATE M1 yang diperbaiki (keputusan Owner). Temuan minor m1–m16 tidak disentuh. Laporan audit asli (tidak diubah): [`../opus-audit/OPUS-AUDIT-REPORT.md`](../opus-audit/OPUS-AUDIT-REPORT.md) (salinan byte-identik; hash cocok dengan berkas asli).
Basis: HEAD `390d8a5` (6 commit di depan remote `5636bf1`). Tidak ada push.

## 1. Penyebab M1
Di `task-status-field.tsx` dan `task-assignee-field.tsx`, acuan konkurensi `expected` hanya diperbarui pada beberapa jalur dan sebagian di antaranya menimpa pilihan pengguna:
- Saat status/penanggung jawab berubah di luar form, UI menampilkan peringatan dengan **teks identik** dengan pesan penolakan STALE. Isi wilayah `role="status"` tidak berubah, sehingga penolakan tidak diumumkan.
- Setelah STALE, pilihan pengguna **dibuang diam-diam** (`setSelected(latest)` / `setSelected(null)`), dan pesan lama ("pilih dan simpan ulang… tidak ada data yang diubah") tidak menjelaskan bahwa pilihan belum disimpan.
- Pesan peringatan lama tetap menempel meskipun nilai berubah lagi, dan nilai terbaru dibaca dari store tanpa memeriksa hak lihat pelaku.
Bukti: probe audit (`opus-audit`, fase D) dan screenshot `superseded-round1`/laporan audit bagian 4 M1.

## 2. Perilaku sebelum dan sesudah
| | Sebelum | Sesudah |
|---|---|---|
| Status berubah di luar form | peringatan "…sudah berubah… pilih dan simpan ulang. Tidak ada data yang diubah." | peringatan awal berbeda: "Status tugas diubah di tempat lain menjadi {nilai} sejak halaman dibuka. Periksa status terbaru sebelum menyimpan." Pilihan yang belum dipilih pengguna diselaraskan pasif ke status terbaru (Simpan nonaktif), sehingga tidak ada Simpan yang mengembalikan perubahan pengguna lain. |
| Simpan pertama setelah perubahan | ditolak STALE, pilihan dibuang, teks sama dengan peringatan | ditolak STALE **tanpa mutasi**; `expected` diperbarui ke nilai terbaru; pilihan nyata **dipertahankan**; pesan baru (teks Owner): "Status tugas telah berubah menjadi {nilai}. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan." |
| Simpan berikutnya | berhasil | berhasil (acuan sudah diperbarui); bila berubah lagi, STALE terdeteksi lagi |
| Pengumuman pembaca layar | teks wilayah status tidak berubah | teks berubah dari peringatan awal ke pesan STALE (dua teks berbeda berurutan); fokus tetap di tombol; ikon `aria-hidden` + teks |
| Pesan lama setelah berubah lagi | menempel dan menyesatkan | gugur (`staleFor`); peringatan awal dengan nilai terbaru tampil |
| Nilai terbaru untuk pelaku tanpa akses | dibaca langsung dari store | hanya dibaca lewat `canViewTask`; tanpa hak lihat memakai kalimat umum tanpa nilai |
| Pilihan pengguna | dibuang | dipertahankan bila masih sah. Hasil dibedakan tiga varian: dipertahankan / sudah sama dengan hasil akhir ("…sama dengan pilihan Anda. Tidak ada yang perlu disimpan.") / tidak berlaku (menyebut sebabnya bila kandidat tidak sah lagi) |
| Tidak ada simpan otomatis | — | tidak ada; memilih ulang tidak menyamakan acuan (konfirmasi tetap lewat Simpan; penolakan STALE lebih dulu) |
Aturan yang sengaja **tidak** dipertahankan dari desain awal saya: "memilih ulang saat peringatan tampil menyamakan acuan". Code-review menunjukkan aturan itu memungkinkan satu klik Simpan menimpa perubahan pengguna lain tanpa STALE, jadi dicabut.

## 3. File yang berubah (5, tanpa `access.ts`, `mock-store.ts`, model Task, seed, U4-7, U4-8, `logo.tsx`, `CLAUDE.md`)
- `proyekin/src/components/tasks/task-status-field.tsx`, `task-assignee-field.tsx`
- `proyekin/src/lib/labels.ts` (teks peringatan awal dan pesan STALE; `getTaskXFailureText('STALE')` memakai varian "tidak berlaku" sehingga tetap menyebut "Tidak ada data yang diubah.")
- `proyekin/scripts/check-u4-task-status.mjs`, `check-u4-task-assignee.mjs`
`mock-store.ts` tidak perlu diubah: STALE di store sudah benar; perbaikannya ada di UI.

## 4. Tes
Hasil pada kode final (satu percobaan terkendali per suite, pemancing receipt Next.js sebelum tiap suite; log di folder ini):
| Suite | Sebelum | Sesudah | Log |
|---|---|---|---|
| check:u4-task-status | 135 (unit 68 + browser 67) | **165/165** (unit 77 + browser 88), exit 0 | `check-u4-task-status.log` |
| check:u4-task-assignee | 119 (unit 54 + browser 65) | **157/157** (unit 68 + browser 89), exit 0 | `check-u4-task-assignee.log` |
| check:u4-task-detail | 210 | **210/210**, exit 0 | `check-u4-task-detail.log` |
| lint / typecheck | 0 galat, 1 peringatan lama `mock.ts` / lulus | sama, exit 0 | `lint.log`, `typecheck.log` |
| check:tokens / check:contrast / check:u4-foundation | lulus / 57 / 412 | lulus / 57/57 / 412/412, exit 0 | `check-tokens.log`, `check-contrast.log`, `check-u4-foundation.log` |
Jumlah pemeriksaan tidak berkurang (status +30, assignee +38).

**Asersi lama yang diganti (tidak ada yang dihapus tanpa pengganti):**
- Status: "semua pesan penolakan menyebut 'Tidak ada data yang diubah'" (isi predikat sama, nama diperjelas) · "pesan STALE menyebut status terbaru dan langkah berikutnya" (kini: nilai dinamis, teks Owner, varian, tanpa kebocoran) · "peringatan STALE tampil" (kini peringatan awal dengan teks baru) · "memilih status yang kini sama dengan terbaru → Simpan nonaktif" (kini: penyelarasan pasif, Simpan nonaktif) · "simpan DONE dengan acuan lama ditolak… pesan jelas" (kini beberapa asersi: tanpa mutasi, pilihan dipertahankan, pesan, simpan berikutnya berhasil, berubah lagi).
- Assignee: "INVALID_ASSIGNEE… STALE menyebut… pilih dan simpan ulang" (dipisah) · "peringatan STALE tampil… pilihan tidak ditimpa" · "simpan Ahmad dengan acuan lama ditolak… form disinkronkan".
- Asersi yang mewajibkan "Tidak ada data yang diubah." untuk semua alasan penolakan (termasuk STALE) tetap berlaku sepenuhnya (kembali ke ketegasan semula setelah code-review).

**Cakupan 14 butir Owner:** STALE oleh perubahan eksternal, data terbaru dipertahankan, tanpa mutasi pada percobaan pertama, acuan diperbarui, pesan berbeda dari peringatan awal, pengumuman (log isi wilayah status + role=status + ikon), simpan berikutnya berhasil, berubah lagi → STALE lagi, otorisasi diperiksa ulang (akses hilang di tengah simpan → not-found tanpa kebocoran); assignee: kandidat tetap valid (Fajar dicabut + INVALID_ASSIGNEE langsung ke store), membership diperiksa, proyek Arsip tetap read-only (mendahului STALE), assignee lama tidak berubah saat gagal, tanpa informasi baru untuk pelaku tanpa akses. Perubahan eksternal diuji pada tick yang sama dengan klik (tanpa bergantung jeda waktu).
Aksesibilitas pada keadaan peringatan awal dan keadaan STALE: axe 0 pelanggaran (1280), `role="status"` tunggal, fokus tetap di tombol, ikon dekoratif + teks.

## 5. Proses dan review (Sonnet, tiga putaran)
1. Putaran 1 (`superseded-round1/`): perbaikan awal. `code-review` #1 (high, baca-saja): 10 temuan. Valid dan diterapkan: aturan penyamaan acuan saat memilih ulang melemahkan konfirmasi eksplisit (dicabut); pilihan lama yang tidak disentuh membuat Simpan sia-sia; kebocoran/copy pada cabang tanpa hak lihat; varian teks yang menyesatkan; pesan ERROR assignee tanpa nama; tes bergantung jeda 70 ms.
2. Putaran 2 (`superseded-round2/`): hasil 161/153. `code-review` #2: 6 temuan valid (penyelarasan pasif berbasis kesamaan nilai melarang memilih nilai lama dengan sengaja → diganti penanda `touched` eksplisit; `null` "belum ditugaskan" harus dari `!assigneeId`; sebab pilihan tidak sah harus disebut; tes untuk nilai lama dan pilihan sebelum perubahan).
3. Putaran 3 (folder ini): hasil final di atas. Delta putaran 3 **belum** ditinjau ulang oleh `code-review` (hanya typecheck, lint, tiga suite fokus, dan statis). Review baca-saja: fingerprint berkas sama sebelum dan sesudah tiap review.
Skill dipanggil: `code-review` (2×), `design:accessibility-review` (1×, pada desain putaran 1; bukti aksesibilitas putaran final dari log axe/wilayah status di atas), `verification-before-completion`.

## 6. Environment failure (tidak disembunyikan)
`env-failure-assignee-attempt1/`: satu percobaan `check:u4-task-assignee` berhenti dengan `Timeout: muat /tugas/t-005` setelah 79 pemeriksaan lulus dan 0 gagal. Penyebab: pemancing receipt advisory Next.js 16.4.2 tidak dihentikan (receipt dev sudah ada), sehingga `next dev` suite yang dihentikan advisory. Bukan kegagalan asersi. Dijalankan ulang setelah pemancing berakhir "dihentikan advisory", hasil di atas. Upgrade Next.js tetap keputusan Owner.

## 7. Temuan yang masih terbuka
- **Peringatan awal menetap** sampai pengguna bertindak (mis. status diubah di luar form lalu pengguna tidak melakukan apa pun, Simpan nonaktif). Disengaja: menutupnya lewat pilihan ulang akan mengulang kelemahan penimpaan tanpa STALE. Perlu keputusan UX Owner.
- Memilih kembali nilai lama saat drift didukung (penanda `touched`), tetapi pilihan yang sama dengan acuan lama dan tidak pernah dipilih pengguna diselaraskan ke nilai terbaru.
- Asersi sumber (regex) bersifat pelengkap dan rapuh terhadap penamaan ulang; perilakunya diuji terpisah di browser.
- Cabang "tanpa hak lihat" pada STALE tidak terjangkau di UI karena store mengembalikan FORBIDDEN/NOT_FOUND lebih dulu; hanya diuji di tingkat teks dan sumber.
- Belum diuji: pembaca layar fisik (pengumuman disimpulkan dari perubahan isi wilayah `role="status"`).
- Temuan minor m1–m16 laporan audit, timeout `/u4-spike`, `check:u4-project-members` (1 asersi, environment), dan baseline `login-touch` tidak diubah.
- Dokumen `U4-9-TASK-DETAIL.md` dan `U4-9-OPUS-HANDOFF.md` masih memuat angka sebelum remediation (135/119); tidak diubah karena di luar scope instruksi.
