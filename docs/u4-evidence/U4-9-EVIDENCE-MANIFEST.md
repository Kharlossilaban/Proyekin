# U4-9 — Manifest evidence

Disusun oleh Claude Sonnet (Builder) untuk audit independen Opus. Bukan audit dan bukan PASS final. Pintu masuk: [`U4-9-OPUS-HANDOFF.md`](U4-9-OPUS-HANDOFF.md), lalu [`U4-9-TASK-DETAIL.md`](U4-9-TASK-DETAIL.md).

## Aturan seleksi
- Folder sumber: `docs/u4-evidence/u4-9/` (`part1`–`part4`): 966 berkas, 90 MB, terdiri atas 715 PNG dan 251 berkas non-PNG (3,3 MB).
- **Ikut commit:** seluruh 251 berkas non-PNG (log, `results.json`, `.server`, `.md`, `.txt`) dan **27 PNG representatif** (daftar di bawah). Log tidak dipilih-pilih karena kecil, dan log lama (FAIL/ENVIRONMENT FAILURE) harus tetap terbaca bersama log yang menggantikannya.
- **Tetap lokal, tidak dihapus, tidak ikut commit:** 688 PNG lain (screenshot per viewport per persona yang berulang antar run). Kategori dan arti log lama: TD §14–16 ("Log non-final yang tetap tersimpan").
- Evidence unit lama yang belum terlacak (mis. `dashboard-access/`, `u4-7/`) bukan bagian U4-9 dan tidak ikut commit ini.
- Pemindaian log untuk token/kredensial (`ghp_`, `github_pat`, `password=`, `authorization:`, `bearer`, `sk-ant`) dan path profil pengguna: tidak ada temuan.

## Peta evidence menurut kategori
| Kategori | Lokasi (`docs/u4-evidence/u4-9/`) | Isi | Catatan |
|---|---|---|---|
| **Part 1** — detail read-only | `part1/task-detail/`, `part1/final/`, `part1/final2/` | log dan `results.json` `check:u4-task-detail`, screenshot per role/viewport | run awal ada FAIL/terputus yang diperbaiki; hasil final di `part4/rerun/` |
| **Part 2** — ubah status | `part2/final/`, `part2/final2/`, `part2/task-status/`, `part2/check-u4-task-status.run1.log`, `part2/check-u4-task-status.run2.log`, `part2/check-u4-task-status.run3.log`, `part2/probe-*.log` | log `check:u4-task-status`, probe linimasa dan penggantian aktor | `check-u4-task-status.run1.log` sampai `run3.log` dan `probe-*-attempt*` adalah percobaan awal |
| **Part 3** — ganti penanggung jawab | `part3/final/` … `part3/final7/`, `part3/probe-*.log` | log `check:u4-task-assignee`, probe SSR dan t-002 | `final*` bertahap; yang terakhir lulus di `part4/chainA/` |
| **Part 4** — regression terkendali | `part4/rerun/`, `part4/chainA/`, `part4/chainB/`, `part4/axe-rerun/`, `part4/axe-rerun2/`, `part4/_part4-status.md`, `part4/_part4-finalization.md`, `part4/_checkpoint.txt` | tiap folder punya `_summary.txt`, log suite, `results.json` | tabel hasil final di TD §14–16 |
| **Regression** (suite lama) | `part1/regression/`, `part4/chainB/` (access, projects, project-crud, project-members, dashboard-access, login-touch, responsive-lists), `part4/rerun/` (u4-tasks, dynamic-routes, components, project-detail, project-members, login-touch) | log dan `results.json` per suite | `chainB` memuat ENVIRONMENT FAILURE; pengganti di `rerun/`, `axe-rerun/`, `axe-rerun2/` |
| **Production** | `part4/rerun/build-final.log`, `part4/chainB/build-final.log`, `part4/rerun/_summary.txt` (grep penanda hook = 0 berkas), `part4/rerun/check-u4-project-members.log` (asersi G) | build normal 31/31 halaman, verifikasi hook uji tidak ada di bundel | |
| **Accessibility** | `part4/axe-production-authenticated-probe.log` (20/20 probe production bersih), `part4/axe-production-pages-probe.log`, `part4/axe-dev-pages-intervention.log`, `part1/axe-investigation/`, `part4/chainA/axe-production-probe.log`, `part4/axe-rerun*/` (axe setelah harness), `part4/part5-contrast.log` (57/57) | bukti bahwa axe `region` berasal dari `<nextjs-portal>` dev | |
| **Environment diagnostics** | `part4/_env-nudge-analysis.md`, `part4/prime-before-probe.log(.server)`, `*/prime-dev-*.log(.server)`, `part4/chainB/warmup.log(.server)`, `part4/rerun/prime-build-9.log` | analisis advisory Next.js 16.4.2 dan log pemancing receipt | penyebab ENVIRONMENT FAILURE |
| **Statis** | `part1/static/`, `part4/chainA/` (lint, typecheck, contrast, tokens, foundation, build), `part4/part5-lint.log`, `part4/part5-typecheck.log`, `part4/part5-tokens.log`, `part4/part5-contrast.log` | | lint 0 galat, 1 peringatan lama `mock.ts` |
| **Catatan serah-terima** | `part4/_opus-handoff-notes.md`, `part4/_snapshot-before-part5-review.txt` | tiga temuan minor yang ditunda Owner; sidik jari kode sebelum review | sidik jari kode sebelum/sesudah review Part 5 dicatat di handoff bagian 23 |

## 27 screenshot representatif (ikut commit)
Semua di `docs/u4-evidence/u4-9/`.
- `part4/rerun/u4-task-detail/` (11): `budi-t-002-1280`, `budi-t-005-1280`, `siti-t-002-768`, `dewi-t-002-375`, `ahmad-t-005-375`, `ahmad-t-005-320`, `budi-arsip-t-007-1280`, `budi-arsip-t-007-768`, `budi-arsip-t-007-375`, `dewi-t-001-tidak-ditemukan-1280`, `dewi-t-001-tidak-ditemukan-375` (`.png`).
- `part4/rerun/u4-task-status/` (8): `budi-t-003-awal-1280`, `budi-t-003-sukses-1280`, `budi-t-003-stale-1280`, `ahmad-t-002-768`, `ahmad-t-003-readonly-1280`, `ahmad-t-005-readonly-375`, `dewi-t-006-375`, `dewi-t-006-sukses-375`.
- `part4/chainA/task-assignee/` (8): `budi-t-003-awal-1280`, `budi-t-003-sukses-1280`, `budi-t-003-stale-1280`, `siti-t-004-768`, `ahmad-t-006-375`, `ahmad-t-006-sukses-375`, `ahmad-t-003-readonly-1280`, `ahmad-t-005-readonly-375`.
Cakupan: Owner/Admin/Mandor/Anggota Tim, 320/375/768/1280, awal/sukses/stale/read-only/Arsip/tidak-ditemukan. Guest tidak punya screenshot di set ini (dialihkan ke `/akses-ditolak`; diuji di `check:u4-access`).

## Hasil final yang menjadi acuan (angka dari log, bukan dari dokumen ini)
`part4/rerun/_summary.txt`, `part4/axe-rerun/_summary.txt`, `part4/axe-rerun2/_summary.txt`, `part4/chainA/_summary.txt`, `part4/chainB/_summary.txt`. Perhatikan: `_summary.txt` di `axe-rerun/` menulis `ok=0` untuk `check:browser` karena skrip itu tidak mencetak hitungan di log teks; angka sebenarnya ada di `part4/axe-rerun/browser/results.json` (`failures` kosong; 54 flow).
