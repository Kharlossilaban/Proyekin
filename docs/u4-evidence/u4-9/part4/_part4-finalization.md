# U4-9 Part 4 — finalisasi (controlled rerun + investigasi axe). Dicatat Sonnet/Builder; bukan audit independen.

HEAD `d8c51e3`; remote `5636bf1`; tidak ada commit/push/file staged. Tidak ada evidence atau log yang dihapus.
Kode yang diuji: sidik jari `b87392726b9c0de1` (controlled rerun, tidak berubah selama run). Setelah bagian B, sidik jari `d34b773a158a81cf`:
satu-satunya perbedaan adalah dua skrip uji (`check-responsive-lists.mjs`, `browser-check.mjs`; diff di laporan); kode aplikasi tidak berubah.
Prosedur: pemancing receipt Next.js (lihat `_env-nudge-analysis.md`) hanya bila receipt belum ada; satu percobaan per suite; tanpa delay statis; tanpa upgrade.

## Controlled rerun (`rerun/`, log + `_summary.txt`)
| Suite | Pemeriksaan | Exit | Kategori | Catatan |
|---|---|---|---|---|
| check:u4-task-detail | 210/210 | 0 | PASS | browser penuh, semua role, runtime, Arsip, not-found, 375/768/1280, axe |
| check:u4-task-status | 135/135 | 0 | PASS | termasuk celah try/finally dan kontrol penanggung jawab final |
| check:u4-tasks | 173/173 | 0 | PASS | |
| check:dynamic-routes | 28/28 | 0 | PASS | build U4_SPIKE internal berhasil |
| build production normal | - | 0 | PASS | tanpa penanda hook uji di bundel (0 berkas) |
| check:u4-components | 69 lulus, 3 gagal (dari 72) | 1 | FAIL | axe `region` skip link di style-guide 1280/768/375 (dev tooling) |
| check:u4-project-detail | 643 lulus, 1 gagal (dari 644) | 1 | FAIL | axe `region` not-found 1280 (dev tooling) |
| check:u4-project-members | 113 lulus, 1 gagal (dari 114) | 1 | ENVIRONMENT FAILURE (1 asersi) | "G build production berhasil": build internal dihentikan advisory; asersi G sesudahnya lulus (tanpa penanda hook di 404 berkas, `window.__PROYEKIN_TEST__` tidak terdefinisi di `next start`, /u4-spike 404) |
| check:login-touch | 240 lulus, 4 gagal (dari 244) | 1 | FAIL = baseline Owner | logo 92x40 vs 91x40; identik dengan baseline tersimpan (`dashboard-access/baseline/login-touch`); logo.tsx tidak diubah, test tidak dilemahkan |

## Investigasi axe dev-tooling (`axe-rerun/`)
Perubahan tes (hanya dua skrip, atas persetujuan Owner): selama `axe.run`, elemen dev tooling `<nextjs-portal>` dilepas dari DOM (MutationObserver dilepas lagi di `finally`).
Skip link, halaman, pengecualian lama, dan semua asersi tidak diubah; di production tidak ada `nextjs-portal`.
| Suite | Sebelum (dev, tanpa perubahan) | Sesudah (dev, DOM aplikasi) |
|---|---|---|
| check:responsive-lists | 471 lulus, 2 gagal (style-guide 375/1280) | 473/473, exit 0 |
| check:browser | 4 gagal (style-guide 375/768/1280, guest /akses-ditolak) | exit 0; 54 flow ok, axe 0 pelanggaran di 375/768/1280, tanpa overflow horizontal |
Production: `/akses-ditolak`, `/masuk`, `/`, `/daftar`, not-found tugas/proyek bersih; `/style-guide` production = 404 bawaan Next (tidak ada pembanding).
check:u4-components dan check:u4-project-detail memiliki penyebab yang sama tetapi TIDAK diubah (di luar cakupan persetujuan; menunggu keputusan Owner).
