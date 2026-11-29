# PROYEKIN — Project Instructions (UI/UX & Brand)

Dokumen ini melengkapi `AGENTS.md`. Tidak ada aturan di `AGENTS.md` yang dihapus atau ditimpa.
Komunikasi dengan user dalam Bahasa Indonesia. UI aplikasi dalam Bahasa Indonesia.

## 1. Status Desain Figma

Desain Figma adalah **REFERENSI VISUAL DAN FUNGSIONAL, bukan desain final** yang wajib diikuti 100%. Jangan menyalin pixel-perfect. Perubahan UI besar tetap diajukan lewat rencana implementasi sebelum dikerjakan.

Boleh diubah (hanya aspek presentasi dan pengalaman visual):
- Layout dan komposisi halaman.
- Navigasi dan struktur visual.
- Komponen UI agar lebih modern dan profesional.
- Spacing, typography, hierarchy, responsiveness, usability.
- Pengalaman di desktop, tablet, dan mobile.
- Pendekatan desain alternatif bila lebih efektif.

## 2. Business Logic TIDAK BOLEH Berubah

Kebebasan di atas **hanya berlaku untuk presentasi**. Business logic, business rules, workflow, role, permission, validasi, status transaksi, dan ketentuan operasional harus tetap mengikuti dokumentasi yang telah ditetapkan.

Dilarang tanpa persetujuan user:
- Mengubah alur bisnis demi menyesuaikan desain.
- Menghapus fitur atau tahapan proses yang diwajibkan.
- Mengubah hak akses pengguna.
- Mengubah API contract, database schema, atau aturan transaksi.
- Menghilangkan validasi penting.
- Membuat asumsi bisnis baru tanpa dasar dokumentasi.

Prioritas bila terjadi konflik:
1. Business rules yang telah disepakati menang atas Figma.
2. Jika dokumentasi saling bertentangan atau aturan bisnis belum jelas: **laporkan dulu ke user, jangan putuskan sendiri.**

## 3. Brand Color System

Terinspirasi dari logo resmi PROYEKIN:

| Token | Nilai | Peran |
|---|---|---|
| Primary Orange | `#E68D1F` | Identitas utama: elemen interaktif, highlight, branding |
| Secondary Charcoal | `#293036` | Navigasi, heading, elemen yang butuh kesan profesional |
| Supporting Gray | `#484C50` | Teks sekunder, elemen pendukung |
| Background | `#F8F9FA` | Latar halaman |
| Warm Highlight | `#FFF3E2` | Highlight lembut, state terpilih |

Aturan:
- Warna semantic (success, warning, error, info) boleh punya warna sendiri agar maknanya jelas.
- Hindari penggunaan warna berlebihan; utamakan keseimbangan, konsistensi, keterbacaan.
- Semua kombinasi teks/background wajib memenuhi **WCAG AA**. Jangan memaksakan teks putih di atas oranye jika kontras tidak cukup (gunakan teks Charcoal atau variasi oranye lebih gelap).
- Semua warna dikelola terpusat lewat **design tokens / theme variables**. Jangan hardcode hex di komponen.

## 4. Arah Desain UI/UX

- Modern dan profesional.
- Clean dan minimalis, tetapi tidak terasa kosong.
- Visual hierarchy jelas dan konsisten di seluruh halaman.
- Responsif di berbagai ukuran perangkat.
- Mudah dipahami pengguna baru.
- Feedback interaksi yang jelas.
- Mengutamakan accessibility dan usability.

Hindari: desain terlalu ramai, warna berlebihan, animasi tidak perlu, komponen tidak konsisten.

## 5. Aturan Implementasi

Sebelum mengubah apa pun:
- Pelajari struktur project dan baca dokumentasi/aturan bisnis yang ada.
- Identifikasi design system dan komponen reusable yang sudah dipakai.
- Gunakan Graphify jika tersedia untuk memahami hubungan kode.
- Pertahankan arsitektur yang berjalan; jangan membangun ulang dari nol.

**Tampilkan rencana perubahan UI/UX terlebih dahulu** (file yang dimodifikasi + potensi dampak) dan **tunggu persetujuan user sebelum mengubah kode.**

## 6. Keputusan Pemilik (2026-10-23)

**Warna dan tema**
- Orange + Charcoal adalah identitas resmi dan **menggantikan** tema hijau lama. Hijau hanya boleh sebagai warna semantic (success).
- Skala Orange 50–900 diturunkan dari `#E68D1F` (500). Teks dan elemen interaktif oranye memakai varian tua (700/800) karena `#E68D1F` sendiri hanya 2,3–2,6:1 di atas putih. Nilai dan rasio kontras tercatat di `src/app/globals.css` dan diverifikasi dengan `npm run check:contrast`.
- Hanya **light mode**. Dark mode ditunda.
- Warna hanya didefinisikan di design tokens (`globals.css`); `src/lib/tokens.ts` hanya merujuk token tersebut. Dilarang hardcode hex di komponen.

**Tipografi:** Geist sebagai font utama (Geist Mono untuk kode/angka tabular). Gunakan skala tipografi di `src/lib/tokens.ts` (heading, body, label, caption, UI).

**Scope fitur dari Figma** (klasifikasi A = MVP, B = pasca-MVP, C = butuh keputusan; rincian di `docs/PROJECT-SUMMARY.md`)
- Kanban hanya boleh sebagai alternatif visualisasi tugas yang ada; jika butuh perubahan workflow, minta persetujuan.
- WBS serta document versioning/archive/restore/publication settings: **C**.
- Multi-company sudah ditetapkan (OA-05): data tiap perusahaan terisolasi dan ditegakkan backend. Sesuai OD-01, satu pengguna hanya boleh mempunyai satu membership perusahaan berstatus ACTIVE pada satu waktu; akun global yang sama boleh bergabung ke perusahaan lain setelah membership sebelumnya tidak aktif; tidak ada pemilih perusahaan dan tidak ada akses aktif serentak ke beberapa perusahaan.
- Pengguna: Owner mengelola seluruh pengguna dan role; Admin Kantor hanya menambah Mandor (J4). Akun Mandor disediakan lewat email dengan alur aktivasi aman (OA-21).
- Email wajib dan terverifikasi untuk semua akun terautentikasi. Admin tidak pernah mengetahui, menetapkan, atau mengatur sandi pengguna lain (S-2a, S-2b, Owner 2026-11-29). Pembuktian teknis di spike S3.
- Vendor: **B** (pasca-MVP). Tetap dipertahankan di perencanaan jangka panjang, jangan diimplementasikan sekarang.
- `MOCK_PRICING` belum disetujui sebagai model bisnis.
- Persona resmi hanya empat: **Owner, Admin Kantor, Mandor, Guest** (OA-15, Owner 2026-11-28). Guest tanpa akun, sesi, maupun keanggotaan perusahaan. Dilarang menambah role atau persona (mis. Project Manager) tanpa persetujuan.
- **ATURAN MUTLAK:** PROYEKIN TIDAK memiliki role, persona, fitur, kategori, akun, maupun entitas untuk "Tukang", pekerja lapangan, atau **Anggota Tim**. Jangan menambahkannya di UI, mock data, tipe, dokumentasi, maupun kode, dan jangan membuat pengganti dengan nama lain. Orang yang bekerja di bawah Mandor tidak dimodelkan dalam bentuk apa pun.
- Kode web mock yang masih memuat Anggota Tim adalah sisa yang dijadwalkan dibersihkan pada milestone implementasi web (R1-E2-08); keberadaannya bukan izin memakai role itu.
- **Platform:** website untuk Owner dan Admin Kantor; aplikasi native React Native + Expo khusus Mandor (OA-01).
- Jangan menghapus mock data berisi konsep di luar scope sebelum dievaluasi.
- Halaman Tentang Kami dan Kontak adalah kandidat landing publik; urutan implementasi mengikuti prioritas MVP.
- UI yang memakai mock data tidak boleh dinyatakan production-ready.

**Git dan dependency**
- Gunakan npm (lockfile `proyekin/package-lock.json`). Periksa dependency yang sudah ada sebelum menambah; jangan memasang duplikat atau yang tidak dibutuhkan.
- Dilarang menghapus riwayat Git, force push, mengubah remote, atau perubahan destruktif lain.
- `package.json` dan `package-lock.json` di root repo milik ECC — jangan dihapus, dipindahkan, atau diubah.
- `proyekin/AGENTS.md` (auto-generated oleh `next dev`) ditambahkan ke `.gitignore` — jangan di-commit.
- Peringatan multi-lockfile Turbopack dibiarkan; jangan ubah `turbopack.root` hanya demi menghilangkan warning selama build berhasil.

## 7. Keputusan Pemilik — Hak Akses MVP (2026-10-23)

Keputusan baru yang melengkapi aturan bisnis di spesifikasi:

**A. Penugasan Admin Kantor ke proyek**
Owner menetapkan Admin Kantor sebagai penanggung jawab proyek. Untuk MVP, satu Admin utama per proyek.

**B. Wewenang Mandor dalam proyek** *(diganti OA-20, Owner 2026-11-28)*
Mandor hanya membuat logbook/laporan harian atas pekerjaan yang telah dilakukan, untuk proyek dan tugas dalam keanggotaan proyek aktifnya. Mandor **tidak boleh** mengubah status tugas, assignee tugas, proyek, keanggotaan proyek atau organisasi, role, maupun akses lintas proyek. Status dan penugasan tugas diubah Owner atau Admin yang berwenang melalui website. Aturan lama "Mandor boleh mengatur penugasan anggota" tidak berlaku lagi.

**C. Batas Pengaturan Admin Kantor**
Pengaturan Admin Kantor dibatasi pada preferensi operasional yang relevan. Admin **tidak boleh** mengubah kepemilikan, role global, pengaturan keamanan organisasi, atau konfigurasi sensitif milik Owner.

**D. Guest tanpa App Shell**
Guest hanya mengakses halaman publik, tanpa sidebar atau navigasi internal. Guest tidak melihat App Shell.

**E. Keanggotaan proyek dan offboarding Mandor** *(OA-22, OA-23, OA-27; S-1, Owner 2026-11-29)*
- Satu jenis role Admin Kantor; Admin penanggung jawab proyek adalah penugasan, bukan role (OA-19).
- Menambah atau mengeluarkan Mandor dari proyek: hanya Owner atau Admin penanggung jawab proyek itu. Tindakan lintas proyek mensyaratkan kewenangan atas setiap proyek terdampak; bila tidak, dilakukan sebagai tindakan terpisah.
- Setiap Admin aktif di perusahaan boleh meng-offboard Mandor dari perusahaan. Untuk proyek di luar cakupan pelaku, pratinjau hanya menampilkan angka agregat.
- Offboarding berbeda dari pemindahan proyek. Boleh dilanjutkan tanpa pengganti setelah peringatan dan konfirmasi eksplisit. Tugas belum selesai menjadi tanpa penanggung jawab dengan riwayat penugasan; tugas selesai mempertahankan atribusi. Laporan, foto, revisi, review, dan audit tetap tersimpan. Tidak ada penghapusan berantai; akun global tidak dihapus.
- Mandor yang dikeluarkan kehilangan akses ke proyek lama beserta riwayatnya.
- Tidak ada penghapusan tugas.

**Catatan:** Navigasi berbasis role di frontend hanya representasi UI menggunakan mock. Ini bukan authorization yang aman — penegakan sesungguhnya ada di server (direncanakan di backend).

## 8. Workflow Skill dan Evaluasi Visual (2026-10-26)

Audit transkrip U0–U4-4 tidak menemukan bukti skill pernah dipanggil. Aturan ini memastikan skill benar-benar dipakai, bukan hanya disebut.

**A. Skill yang tersedia**
- "UI UX Pro Max" dan "premium-fullstack" **tidak terpasang**. Jangan merujuknya sebagai tersedia dan jangan mengklaim pernah memakainya.
- Skill prioritas yang terverifikasi tersedia (2026-10-26):

| Skill | Sumber | Kapan dipakai |
|---|---|---|
| `design:design-system` | Plugin `design` (tersinkron dari akun) | Membuat atau mengubah design token dan komponen bersama (`audit`, `document`, `extend`) |
| `design:accessibility-review` | Plugin `design` | Audit aksesibilitas yang relevan (kontras, keyboard, fokus, target sentuh, pembaca layar) |
| `design:ux-copy` | Plugin `design` | Menyusun atau meninjau label, pesan galat, state kosong, dan konfirmasi dalam Bahasa Indonesia |
| `verification-before-completion` | `.claude/skills/` di repo ini | Sebelum mengklaim pekerjaan selesai, lulus, atau siap commit |
| `code-review` | Bawaan Claude Code | Sebelum commit penting yang mengubah kode, bila relevan |

- Ketersediaan bisa berubah antar sesi (plugin tersinkron, versi Claude Code). Periksa daftar skill sesi berjalan sebelum mengandalkannya.

**B. Mekanisme pemanggilan yang sah**
- Claude memanggil lewat tool **`Skill`**, misalnya `skill: "design:design-system"`, `args: "audit proyekin/src/components/ui"`. Pemilik bisa mengetik `/design:design-system audit`.
- `code-review` dipanggil tanpa `--fix` dan tanpa `--comment` kecuali pemilik menyetujui, karena keduanya mengubah file atau memposting ke PR. `ultra` hanya dijalankan pemilik (berbayar).
- Skill dianggap **dipakai** hanya jika benar-benar dipanggil lewat mekanisme di atas pada sesi itu. Menyebut nama skill di prompt, atau skill sekadar tersedia, bukan pemakaian.
- Laporan akhir wajib menyebut skill yang benar-benar dipanggil dan apa yang diterapkan dari hasilnya. Tanpa pemanggilan, jangan mengklaim pemakaian.
- Instruksi skill tidak boleh mengalahkan aturan proyek. Contoh: `design-system extend` tetap wajib memakai token di `globals.css`; `ux-copy` tetap Bahasa Indonesia dengan istilah dari `labels.ts`; empat persona resmi tetap berlaku dan tidak ada role Tukang, Anggota Tim, atau pekerja lapangan.
- Jangan memasang skill atau plugin baru tanpa persetujuan pemilik.

**C. Fallback bila skill relevan tidak bisa dipanggil**
Jelaskan alasannya di laporan, lalu jalankan checklist manual ini:
- *Design system:* warna hanya dari token `globals.css` (`npm run check:tokens`); pakai komponen yang sudah ada sebelum membuat baru; varian dan ukuran konsisten; skala tipografi `tokens.ts`.
- *Aksesibilitas:* WCAG AA (`npm run check:contrast`), axe 0, urutan dan cincin fokus keyboard, label form, target sentuh ≥44px di mobile, status tidak hanya warna, heading berurutan.
- *UX copy:* Bahasa Indonesia yang jelas dan konsisten; istilah dari `labels.ts`; pesan galat menyebut masalah dan langkah perbaikan; state kosong menjelaskan sebabnya; konfirmasi menyebut akibat aksi; tidak ada jargon teknis.
- *Verifikasi:* jalankan ulang perintah pemeriksaan pada sesi itu, baca keluaran dan exit code, laporkan angka aktual; jangan memakai hasil lama.
- *Code review:* tinjau `git diff` baris demi baris (bug, duplikasi aturan role di luar `access.ts`, hardcode hex, perubahan di luar scope) sebelum commit.

**D. Evaluasi visual aktual (wajib untuk tugas UI)**
Build, lint, typecheck, dan axe yang lulus **bukan** bukti kualitas visual.
- Website (Owner/Admin Kantor): ambil screenshot halaman yang diubah pada 375px (dengan emulasi mobile dan sentuh, untuk responsivitas), 768px, dan 1280px (desktop-first).
- Aplikasi native Mandor: evaluasi visual di perangkat Android nyata (dan iOS bila distribusinya disetujui, OD-16), termasuk jangkauan jempol, target sentuh, keterbacaan di luar ruangan, serta keadaan offline dan antrean. Emulator saja bukan bukti.
- Benar-benar **lihat** screenshot itu, lalu nilai: hierarchy, spacing, typography, komposisi, konsistensi dengan halaman lain, dan usability mobile (jangkauan jempol, target sentuh, keterbacaan, tidak ada aksi yang hanya muncul saat hover).
- Laporkan temuan visual apa adanya, termasuk kelemahan, bukan hanya status lulus. Bila sebuah viewport tidak dilihat, nyatakan itu.

## 9. Workflow Pengujian dan Tool Background (2026-10-26)

Tujuan: hasil pengujian selalu dibaca dari output dan exit code aktual, tanpa pengulangan dan polling yang tidak perlu. Aturan ini tidak melonggarkan atau mengubah pengujian apa pun.

**A. Cara menjalankan**
1. Jalankan perintah pengujian secara **sinkron di foreground** bila memungkinkan. Batas foreground per perintah adalah 10 menit (`timeout` maksimum 600000 ms).
2. **Pengujian yang terkait langsung dengan perubahan dijalankan lebih dulu**, baru regression suite yang relevan.
3. Pecah suite panjang menjadi **kelompok independen**, tiap kelompok muat di batas foreground, dan baca output serta exit code kelompok itu sebelum lanjut. Pembagian yang disarankan:
   - *Statis:* `lint`, `typecheck`, `build`, `check:contrast`, `check:tokens`, `check:u4-foundation`.
   - *Browser U4:* `check:u4-components`, `check:u4-access`, `check:u4-projects` (dan skrip uji fitur baru).
   - *Regresi lama:* `check:dynamic-routes`, `check:browser`.
   - Skrip browser memakai port dev server dan port CDP yang sama: **jalankan satu per satu, jangan paralel**.
4. **Jangan mengulang seluruh suite** bila satu pemeriksaan gagal: tampilkan penyebabnya, perbaiki, lalu jalankan ulang pemeriksaan yang gagal dan yang terdampak. Ulangi suite penuh hanya bila ada perubahan kode yang membenarkannya.
5. Selalu baca **output akhir dan exit code aktual** setiap perintah. Jangan mengklaim lulus dari asumsi, hasil lama, atau output yang terpotong.

**B. Background task dan Monitor**
6. Bila sebuah perintah memang harus berjalan di background (di luar batas foreground), jalankan lewat **mekanisme background-task** dan **tunggu notifikasi penyelesaiannya**. Jangan polling file output atau memakai `sleep` berulang.
7. **Jangan memakai Monitor** untuk polling PID, sleep loop, atau sekadar menunggu script selesai. Notifikasi penyelesaian background task sudah cukup.
8. **Jangan memulai lebih dari satu Monitor untuk proses yang sama.** Bila Monitor sudah ada dan tidak diperlukan, hentikan monitornya (bukan pengujiannya).
9. Bila sebuah pemeriksaan melewati batas foreground dan sudah berjalan sebagai background task, **ambil hasil task yang sudah ada**. Jangan otomatis menjalankannya ulang atau memulai duplikat.
10. Monitor **tetap boleh** untuk pemantauan yang memang terus berjalan, misalnya mengikuti perubahan log atau file, status CI, atau baris "ready" dari dev server.

**C. Pelaporan**
11. Laporkan **terpisah**: pemeriksaan yang *selesai (lulus)*, yang *gagal* (dengan penyebab), dan yang *belum selesai atau belum dijalankan*. Tidak boleh ada klaim PASS selama masih ada pemeriksaan wajib yang belum selesai.
12. Jangan mengubah kode, commit, atau memulai tahap berikutnya selama masih ada pengujian wajib yang belum selesai. Panggil `verification-before-completion` setelah membaca hasil aktual dan sebelum klaim selesai (§8).

## 10. Workflow Commit PASS dan Push dengan Pilihan Akun (2026-11-06)

Push ke GitHub hanya lewat skrip milik Owner `C:\proyekin_project\push-proyekin-v3.ps1`. Skrip tersimpan di workspace lama yang dilindungi, bukan di repository kerja, dan tidak di-commit. Skrip memakai repositori di direktori kerja, sehingga harus diluncurkan dengan working directory root clone yang akan di-push, yaitu `C:\proyekin-prod`. Skrip ini memilih akun GitHub CLI, memeriksa izin push, menjalankan dry-run, meminta konfirmasi, lalu memverifikasi SHA remote. Aturan ini melengkapi §6 (Git) dan §9 (pengujian); tidak ada aturan sebelumnya yang dilonggarkan.

**A. Sebelum commit**
1. Selesaikan implementasi dan **semua pengujian wajib** lebih dulu (§9). Baca output dan exit code aktual.
2. Jangan mengklaim PASS bila ada pengujian wajib yang gagal atau belum selesai. Dalam keadaan itu jangan membuat commit PASS dan jangan menjalankan skrip push.

**B. Commit PASS**
3. Stage hanya dengan **daftar path file eksplisit** (`git add -- <path> <path> ...`). **Dilarang** `git add .`, `git add -A`, `git add --all`, atau `git commit -a`.
4. Jangan men-stage file milik Owner tanpa persetujuan, misalnya perubahan Owner yang belum di-commit, aset desain Owner, dokumen Owner yang tidak terkait, dan skrip push itu sendiri. Periksa `git status` dan `git diff --cached --stat` sebelum commit.

**C. Push**
5. Setelah commit PASS dibuat, jalankan dulu gerbang pre-push `npm run check:git-safety:push` dari `C:\proyekin-prod\proyekin` (§11.F). Skrip push **hanya boleh diluncurkan bila gerbang itu exit 0**. Setelah itu **langsung jalankan** skrip di **foreground**, tanpa argumen tambahan, dengan working directory root clone:

   ```powershell
   Set-Location C:\proyekin-prod
   & C:\proyekin_project\push-proyekin-v3.ps1
   ```

   Ini otorisasi tetap dari Owner untuk *meluncurkan* skrip. Keputusan push tetap di tangan Owner.
6. Jangan menjalankan `git push` secara langsung dan jangan melewati, meniru, atau mengubah skrip push. Untuk `--dry-run`, skrip yang menjalankannya.
7. Pertahankan prompt interaktif skrip, yaitu pemilihan akun (`Enter account number`) dan konfirmasi (`type PUSH`). Claude **tidak boleh** mengetik atau mengirim `PUSH`, nomor akun, atau jawaban lain atas nama Owner. Claude juga tidak boleh menyalurkannya lewat pipe, stdin, here-string, atau variabel lingkungan. **Owner sendiri** yang memilih akun dan mengonfirmasi.
8. Bila tool shell Claude tidak dapat menampilkan prompt kepada Owner, jangan mencari jalan pintas. Contohnya PowerShell tool berjalan `-NonInteractive` dengan stdin kosong, sehingga `Read-Host` gagal dan skrip berhenti tanpa push. Laporkan bahwa skrip berhenti sebelum push, lalu minta Owner menjalankannya sendiri di terminal PowerShell miliknya dengan perintah yang sama (`Set-Location C:\proyekin-prod`, lalu `& C:\proyekin_project\push-proyekin-v3.ps1`).
9. Bila akun yang dipilih gagal pemeriksaan izin atau verifikasi, laporkan pesan skrip apa adanya. Jangan diam-diam beralih ke akun lain dan jangan menjalankan ulang skrip dengan pilihan lain tanpa instruksi Owner.
10. Push hanya branch `feat/u4-core-ui`. Dilarang force push, merge ke `main`, atau push ke branch lain secara otomatis. Bila skrip melaporkan branch tertinggal atau bercabang (diverged), berhenti dan laporkan.
11. Bila skrip melaporkan remote sudah sama dengan HEAD lokal, laporkan bahwa **push tidak diperlukan**.

**D. Setelah push**
12. Setelah push berhasil, verifikasi sendiri: `git rev-parse HEAD` dan `git ls-remote origin refs/heads/feat/u4-core-ui`, lalu bandingkan SHA-nya. Laporkan kedua SHA dan hasil perbandingannya.
13. Bila Owner membatalkan atau skrip berhenti, laporkan bahwa push **tidak** dilakukan beserta alasannya. Commit lokal tetap ada dan tidak boleh di-reset atau diubah.

## 11. Git & GitHub Safety Rules PROYEKIN (2026-11-23)

Melengkapi §6 (Git) dan §10 (push); tidak ada aturan sebelumnya yang dilonggarkan. Latar: insiden 40 PNG yang tersebar di tiga commit lama yang belum di-push, sementara commit terbaru bersih. Detail alat: `proyekin/scripts/test-runner/README.md`.

**A. Workspace dan branch**
1. Verifikasi root repo (`git rev-parse --show-toplevel`) sebelum setiap operasi Git dan branch aktif sebelum commit. Jangan mengasumsikan branch atau workspace.
2. Branch fitur normal: `feat/u4-core-ui`. Jangan merge ke `main` secara otomatis.
3. Worktree lain (mis. workspace asli `C:\proyekin_project`) dapat berisi perubahan dan file untracked milik Owner: jangan ubah file yang belum di-commit di worktree lain.
4. Jangan menghapus atau mengganti nama branch backup maupun worktree tanpa persetujuan Owner.

**B. Staging**
5. Stage hanya path yang disetujui secara eksplisit (`git add -- <path> ...`). Dilarang `git add .`, `git add -A`, `git add --all`, dan `git commit -a`/`-am`.
6. Sebelum setiap commit periksa `git diff --cached --name-status`, `git diff --cached --stat`, dan `git diff --cached --check`. Perubahan yang tidak terkait atau milik Owner tetap unstaged.

**C. Gambar dan screenshot**
7. Ekstensi terlarang untuk commit baru (tanpa membedakan huruf besar/kecil): `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.bmp`.
8. Screenshot browser dan screenshot tes tetap lokal; aset Figma tetap lokal. Jangan commit gambar hanya karena ada di repositori. Jangan pernah menghapus gambar lokal agar `git status` bersih.
9. Pengecualian hanya dengan persetujuan Owner untuk path file yang spesifik.
10. SVG dinilai sesuai konteks; SVG sumber tidak otomatis dianggap screenshot.
11. Bukti non-gambar yang disetujui (Markdown, log teks, hasil JSON) boleh di-commit bila relevan dengan tugas.

**D. File Owner yang dilindungi**
12. Lindungi modifikasi Owner: `CLAUDE.md`, implementasi logo (`proyekin/src/components/layout/logo.tsx`), aset Figma, PDF dan dokumen Owner, riwayat prompt, file untracked, dan skrip yang sudah ada (termasuk skrip push). Tanpa persetujuan eksplisit Owner dilarang operasi destruktif: `git reset --hard`, `git clean`, `git stash`, checkout/restore yang menimpa file, menghapus file, atau mengubah riwayat.

**E. Gerbang pre-commit**
13. Sebelum commit jalankan `npm run check:git-safety:staged` (dari `proyekin/`). Exit 1 (DIBLOKIR: gambar terlarang di staging area) atau 2 (ERROR: status Git tidak pasti) berarti **STOP**, jangan commit.
14. Jangan otomatis menghapus, unstage, atau memulihkan file yang di-stage tanpa melaporkannya; keputusannya milik Owner.

**F. Gerbang pre-push**
15. Sebelum meluncurkan skrip push (§10.C.5) jalankan `npm run check:git-safety:push`. Checker membaca SHA branch remote aktual, memastikan remote adalah leluhur HEAD lokal, lalu memeriksa **setiap** commit dalam rentang keluar, bukan hanya commit terakhir. Gambar terlarang di commit mana pun dalam rentang memblokir push. Checker fail closed bila dasar remote tidak dapat dipastikan atau riwayat tertinggal/bercabang.
16. Exit bukan 0 berarti skrip push **tidak boleh** diluncurkan; laporkan hasilnya ke Owner. `npm run test:proyekin -- --changed --pre-push` (atau `--full --pre-push`) menjalankan tes beserta kedua gerbang dalam satu laporan.

**G. Push** (ringkasan §10, tetap berlaku penuh)
17. Jangan pernah menjalankan `git push` secara langsung; push hanya lewat skrip resmi `push-proyekin-v3.ps1`. File skrip berada di `C:\proyekin_project\`; skrip memakai repositori di direktori kerja, jadi jalankan dari root workspace yang akan di-push. Skrip tidak boleh diubah.
18. Tanpa force push. Owner memilih akun GitHub, meninjau daftar commit dan dry-run, dan hanya Owner yang mengetik `PUSH`. Setelah push, verifikasi SHA remote (§10.D).

**H. Galat dan status tidak pasti**
19. Bila status Git tidak pasti: berhenti, pertahankan semua file dan riwayat, laporkan branch, commit, path, dan pesan galat, lalu rekomendasikan pemulihan non-destruktif. Jangan pernah melakukan pemulihan destruktif otomatis.

## Prinsip Utama

- Figma memberikan inspirasi desain.
- Brand Guidelines menentukan identitas visual.
- Business Rules menentukan cara aplikasi bekerja.
- Scope MVP menentukan fitur yang boleh dikerjakan sekarang.

Figma adalah referensi, bukan batasan kreativitas. Business logic dan aturan bisnis adalah batasan utama yang tidak boleh dilanggar tanpa persetujuan user.
