# U4-9 Part 4 — ringkasan hasil (dicatat Sonnet/Builder; bukan audit independen)

HEAD `d8c51e3`; remote `5636bf1`. Kode yang diuji: sidik jari `b87392726b9c0de1` (19 berkas src/scripts/package.json yang berubah atau baru), tidak berubah di Chain A dan B.
Insiden: agen code-review mengubah `task-detail.tsx` tanpa diminta (sidik jari `9b8b7f7f24423e6a`); dikembalikan persis ke isi yang diuji (sidik jari kembali `b87392726b9c0de1`). Temuannya tidak diterapkan (lihat laporan).

## Chain A (`chainA/`)
| Suite | Hasil | Exit |
|---|---|---|
| lint | 0 galat, 1 peringatan lama (`mock.ts`) | 0 |
| typecheck | lulus | 0 |
| check:contrast | 57/57 | 0 |
| check:tokens | lulus | 0 |
| check:u4-foundation | 412/412 | 0 |
| build (percobaan 1) | ENVIRONMENT FAILURE: kompilasi dan 31/31 halaman statis berhasil, lalu dihentikan pesan advisory | 1 |
| probe axe production (not-found tugas/proyek, ditemukan) | bersih | 0 |
| check:u4-task-detail | ENVIRONMENT FAILURE: 33 unit lulus, `Timeout: HTML /tugas/t-001` | 1 |
| check:u4-task-status | ENVIRONMENT FAILURE: 68 unit lulus, `Timeout: muat /tugas/t-003` | 1 |
| check:u4-task-assignee | PASS 119/119 (54 unit + 65 browser) | 0 |

## Chain B (`chainB/`)
| Suite | Hasil | Exit |
|---|---|---|
| warm-up (persiapan, bukan suite) | server dihentikan advisory pada rute dinamis pertama | 0 |
| check:u4-access | PASS 201/201 | 0 |
| check:u4-components | ENVIRONMENT FAILURE: `Timeout: muat /style-guide` | 1 |
| check:u4-projects | PASS 261/261 | 0 |
| check:u4-project-detail | ENVIRONMENT FAILURE: ECONNRESET | 1 |
| check:u4-project-crud | PASS 129/129 | 0 |
| check:u4-project-members | ENVIRONMENT FAILURE: `Timeout: detail siap` | 1 |
| check:dashboard-access | PASS 95/95 | 0 |
| check:u4-tasks | ENVIRONMENT FAILURE: 71 lulus lalu halaman galat jaringan Chrome | 1 |
| check:responsive-lists | FAIL: 471 lulus, 2 gagal (axe `region` skip link di style-guide 375 dan 1280) | 1 |
| check:login-touch | ENVIRONMENT FAILURE: 18 lulus lalu `Timeout: ketuk Lupa kata sandi` | 1 |
| check:browser | FAIL: 4 gagal (axe `region` skip link: style-guide 375/768/1280 dan guest /akses-ditolak) | 1 |
| check:dynamic-routes | ENVIRONMENT FAILURE: build `U4_SPIKE=1` dihentikan advisory | 2 |
| build (final, normal) | PASS; 0 berkas bundel production memuat penanda hook uji | 0 |

## Investigasi axe `region` (dev tooling)
- not-found render pertama: intervensi menghapus `<nextjs-portal>` membuat axe bersih (Part 1); production bersih (`axe-production-probe.log`).
- style-guide: intervensi yang sama membuat axe bersih (`axe-dev-pages-intervention.log`); production menjawab 404 bawaan Next (halaman dev), jadi tidak ada pembanding production.
- /akses-ditolak, /masuk, /, /daftar: production bersih (`axe-production-pages-probe.log`); di dev kadang ditandai (urutan DOM dev tools tidak stabil).
- Tidak ada skip link atau asersi yang dihapus.

## Penyebab ENVIRONMENT FAILURE
Lihat `_env-nudge-analysis.md`: receipt Next.js (TTL 5 menit) membuat setiap pemanggilan `next dev`/`next build` kedua yang lolos dan yang pertama dihentikan; pola selang-seling Chain B cocok persis. Bukan regresi kode U4-9. `/u4-spike` dimuat normal pada `check:u4-access` 201/201 (runtime case memakai tombol spike).
