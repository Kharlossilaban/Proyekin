# U4-9 Part 1 — catatan checkpoint sebelum Part 2 (2026-11-17)

Status Part 1: **BELUM PASS** (ada FAIL dan ENVIRONMENT FAILURE yang belum selesai). Dicatat oleh Sonnet (Builder); bukan audit independen.
HEAD `d8c51e3`, remote `5636bf1` (U4-8 belum di-push). Tidak ada commit/push. Log mentah: folder ini dan `../final/`, `../axe-investigation/`.

## PASS (exit 0, pada kode final Part 1)
- lint (0 galat, 1 peringatan lama), typecheck, check:tokens, check:contrast 57/57, check:u4-foundation 412/412 (`../final/`)
- npm run build, konfigurasi normal tanpa U4_SPIKE (`build.log`, exit 0, percobaan pertama)
- check:dynamic-routes 28/28, check:u4-access 201/201 (`../final/`, percobaan terkendali setelah kegagalan lingkungan)
- check:u4-projects 261, check:u4-project-crud 129, check:dashboard-access 95, check:u4-tasks 173
- check:browser exit 0 ("Semua pemeriksaan lolos"; jumlah tidak tercatat dalam format log ini)

## FAIL (asersi nyata)
- check:u4-project-detail: 643 lulus, 1 gagal — axe `region` pada not-found 1280 (tautan skip link). **Penyebab terbukti** (lihat `../axe-investigation/`): jalur not-found render pertama; `<nextjs-portal>` (dev tools Next.js, hanya `next dev`) berada sebelum skip link di DOM sehingga axe tidak menganggapnya skip link. Menghapus portal membuat axe bersih; build production: axe bersih. Bukan dari markup aplikasi. Asersi tidak diubah.
- check:u4-components: 41 lulus, 1 gagal — axe `region` (`.focus:not-sr-only`) di halaman style-guide 1280. Penyebab belum diisolasi (kelas pelanggaran sama; belum dibuktikan sama).
- check:responsive-lists: 471 lulus, 2 gagal — axe `region` style-guide 375 dan 1280. Sama seperti di atas: belum dibuktikan.

## ENVIRONMENT FAILURE (server dev mati di tengah jalan; bukan asersi)
- check:u4-task-detail (kode final, 1 kali penuh): 124 lulus, 0 gagal, berhenti `Timeout: muat /u4-spike` (exit 1). Sisa pemeriksaan (runtime via spike, Arsip, 768/375/320, not-found 375) tidak dijalankan pada run ini. Run awal sebelum perbaikan visual: 179/179.
- check:u4-components: setelah 1 FAIL di atas berhenti `Timeout: hidrasi`.
- check:u4-project-members: 14 lulus, berhenti `Timeout: daftar rina`.
- check:login-touch: 47 lulus; axe gagal pada halaman galat jaringan Chrome dan `tidak ada: [aria-label="Tampilkan kata sandi"]` (server mati).
- Pemicu umum yang teramati: `next dev`/`next build` sesekali berhenti oleh pesan advisory kerentanan Next.js 16.4.2. Upgrade = keputusan Owner terpisah, tidak dilakukan.

## NOT RUN pada kode final
- Tidak ada dari daftar Owner yang belum dicoba; yang gagal karena lingkungan dicatat di atas.

## UNRESOLVED
1. Timeout `/u4-spike` pada run task-detail final (penyebab lingkungan belum dibuktikan).
2. Axe `region` di style-guide (components, responsive-lists): penyebab belum diisolasi.
3. HTML SSR untuk not-found ID tidak dikenal tidak memuat skip link dan `<main>` (shell muncul setelah render klien); pola Next/cacheComponents yang sudah ada sejak U4-0. Axe production bersih.
