# U4-9 — Paket serah-terima untuk audit independen Opus

**Status: IMPLEMENTATION COMPLETED — AWAITING OPUS INDEPENDENT AUDIT.**
Disusun oleh Claude Sonnet (Builder). Semua angka di sini adalah *builder check*, **bukan** audit independen dan **bukan** PASS final. Opus diminta tidak mempercayai angka PASS di dokumen ini, melainkan menjalankan ulang pengujian pada kode miliknya sendiri. Keputusan akhir ada pada Owner.

Dokumen rinci: [`U4-9-TASK-DETAIL.md`](U4-9-TASK-DETAIL.md) (bagian dirujuk sebagai "TD §n"). Daftar evidence: [`U4-9-EVIDENCE-MANIFEST.md`](U4-9-EVIDENCE-MANIFEST.md).
Basis: branch `feat/u4-core-ui`, commit dasar `d8c51e3` (U4-8). Remote `origin/feat/u4-core-ui` = `5636bf1`. **Tidak ada push.**

## 1. Tujuan U4-9
Mengganti placeholder `/tugas/[taskId]` dengan halaman detail tugas nyata di atas mock store (memori tab): (1) tampilan read-only, (2) ubah **status**, (3) ganti **penanggung jawab**. Tidak ada aturan bisnis baru; aturan datang dari `access.ts` dan keputusan Owner (CLAUDE.md §6–§7, J5/J6, G1).

## 2. Keputusan Owner yang diterapkan
- Otorisasi per role hanya dari `src/lib/access.ts` (tidak diubah sejak `d8c51e3`); lima role resmi, tanpa role atau persona tambahan.
- **Keputusan F (no-information-leakage):** ID tidak dikenal dan tugas di luar lingkup memberi hasil identik (UI dan store).
- **Aturan progres:** progres hanya tampil, label "(data demo)" tetap, mengubah status tidak mengubah progres.
- Mandor mengikuti G1 fail-closed. Hanya `TODO`/`IN_PROGRESS`/`DONE`; tanpa aturan transisi tambahan.
- Tanggal instruksi-instruksi Owner U4-9: **tanggal belum diverifikasi** (instruksi itu tidak ada di `docs/PROMPT-HISTORY-VERBATIM.md`, yang tidak memuat U4-9).

## 3. Scope Part 1–5
| Part | Isi | Status |
|---|---|---|
| 1 | detail read-only | selesai (builder check) |
| 2 | ubah status | selesai (builder check) |
| 3 | ganti penanggung jawab | selesai (builder check) |
| 4 | regression dan quality gate | selesai dengan catatan (bagian 15–20) |
| 5 | evidence, dokumentasi, handoff, tiga commit lokal | selesai dengan dokumen ini |
Di luar scope: buat/edit/hapus tugas, keanggotaan, role global, backend, U4-10.

## 4. Ringkasan implementasi Task Detail (TD §3)
`TaskDetail`/`TaskDetailView` (`src/components/tasks/task-detail.tsx`) + `task-status-field.tsx` + `task-assignee-field.tsx`; pendukung `ui/back-link.tsx`, `ui/info-item.tsx`; teks di `lib/labels.ts` (`TASK_DETAIL_TEXT`, `TASK_STATUS_EDIT_TEXT`, `TASK_ASSIGNEE_EDIT_TEXT`). Dua kartu: "Status dan progres" dan "Informasi tugas". Nama penanggung jawab dari relasi `User`, bukan `Task.assigneeName`.

## 5. Dynamic route (TD §4)
`src/app/(app)/tugas/[taskId]/page.tsx`: `generateStaticParams` dari seed (t-001..t-006), `cacheComponents` dipertahankan. ID runtime dibuka lewat navigasi klien; muat ulang dokumen → not-found. `check:dynamic-routes` 28/28.

## 6. Authorization per role (TD §5)
Owner: semua. Admin Kantor: proyek yang Admin principal-nya dirinya. Mandor: tugas di proyek yang ia anggotai. Anggota Tim: tugas miliknya. Guest: dialihkan ke `/akses-ditolak` (tanpa App Shell). **Ini representasi UI di atas mock, bukan keamanan server.**

## 7. Status mutation (TD §6)
`changeTaskStatus(actor, taskId, nextStatus, expectedStatus)` di `src/lib/mock-store.ts`; pelaku di-resolve dari `state.users`; urutan alasan `FORBIDDEN → NOT_FOUND → ARCHIVED → FORBIDDEN → ERROR → STALE`; hanya field `status` ditulis.

## 8. Assignee reassignment (TD §7)
`reassignTask(actor, taskId, newAssigneeId, expectedAssigneeId)`; kandidat hanya dari `getAssigneeCandidates`/`isValidAssignee`; menulis hanya `assigneeId` dan salinan `assigneeName`; satu `commit` atomik. Alasan: `FORBIDDEN, NOT_FOUND, ARCHIVED, STALE, INVALID_ASSIGNEE, ERROR`.

## 9. G1 fail-closed (TD §8)
Mandor: ubah status hanya tugas miliknya atau tugas Anggota Tim di proyek yang sama; ganti penanggung jawab hanya tugas yang kini dipegang Anggota Tim, hanya ke Anggota Tim anggota proyek itu. Bukan tugas Mandor lain, bukan tugas tanpa penanggung jawab, bukan penugasan ke Mandor.

## 10. No-information-leakage (TD §9)
UI dan store memberi hasil identik untuk "tidak ada" dan "di luar lingkup". Pelaku kosong/palsu/Guest → `FORBIDDEN` tanpa membedakan keberadaan tugas. **Perubahan ekspektasi tes lama** akibat keputusan F: `check-u4-access.mjs` (`denied` → `not-found` untuk tugas di luar lingkup; Guest tetap dialihkan) dan matriks `check-u4-task-status.mjs` (`FORBIDDEN` → `NOT_FOUND`). Ini perubahan ekspektasi, bukan penghapusan asersi; **Opus perlu menilai sendiri apakah ia pelemahan**.

## 11. Mutasi mock-store
Hanya `changeTaskStatus` dan `reassignTask`, plus gerbang bersama di `mock-store.ts`. Hook uji dev (`dev-test-hooks.ts`) mendapat dua entri itu; tidak ada hook baru dan hanya terpasang di `NODE_ENV === "development"`.

## 12. State loading / success / error / blocked / stale (TD §10)
Loading: tombol `aria-busy`, kirim ganda dicegah (`busyRef`), `try/finally`. Success: `role="status"` "(simulasi)". Error: pesan per alasan + "Tidak ada data yang diubah.". Blocked: kalimat read-only, catatan Arsip, atau "Belum ada Mandor atau Anggota Tim…". Stale: peringatan, simpan ditolak, form disinkronkan.

## 13. Progres read-only (TD §11–13)
`ProgressBar` tanpa input; "Progres (data demo)" + catatan; DONE tidak otomatis 100%; mutasi tidak mengubah progres (diuji di store dan browser).

## 14. Proyek Arsip
Tugas boleh dibuka bila berwenang melihat; tanpa kontrol, lencana "Hanya baca"; mutasi langsung ke store ditolak `ARCHIVED`. Fixture: `/tugas/t-007` (`budi-arsip-t-007-*`).

## 15. Seluruh test yang dijalankan dan PASS (jumlah asersi)
Dibaca dari log aktual (`docs/u4-evidence/u4-9/part4/`, rincian per baris di TD §14–16). Kode teruji punya sidik jari yang sama di tiap chain; satu-satunya selisih sesudahnya adalah empat skrip axe.
| Suite | Hasil | Log |
|---|---|---|
| check:u4-task-detail | 210/210 | `part4/rerun/check-u4-task-detail.log` |
| check:u4-task-status | 135/135 | `part4/rerun/check-u4-task-status.log` |
| check:u4-task-assignee | 119/119 | `part4/chainA/check-u4-task-assignee.log` |
| check:u4-foundation | 412/412 | `part4/chainA/check-u4-foundation.log` |
| check:u4-access | 201/201 | `part4/chainB/check-u4-access.log` |
| check:u4-projects | 261/261 | `part4/chainB/check-u4-projects.log` |
| check:u4-project-crud | 129/129 | `part4/chainB/check-u4-project-crud.log` |
| check:dashboard-access | 95/95 | `part4/chainB/check-dashboard-access.log` |
| check:u4-tasks | 173/173 | `part4/rerun/check-u4-tasks.log` |
| check:dynamic-routes | 28/28 | `part4/rerun/check-dynamic-routes.log` |
| check:u4-components (setelah harness axe) | 72/72 | `part4/axe-rerun2/check-u4-components.log` |
| check:u4-project-detail (setelah harness axe) | 644/644 | `part4/axe-rerun2/check-u4-project-detail.log` |
| check:responsive-lists (setelah harness axe) | 473/473 | `part4/axe-rerun/check-responsive-lists.log` |
| check:browser (setelah harness axe) | exit 0; `failures` kosong; 54 flow, 24 rute aplikasi, 18 rute auth | `part4/axe-rerun/check-browser.log`, `part4/axe-rerun/browser/results.json` |
| check:contrast / check:tokens / lint / typecheck | 57/57 / lulus / 0 galat, 1 peringatan lama `mock.ts` / lulus | `part4/chainA/`, `part4/part5-*.log` |
| production build normal | exit 0, 31/31 halaman statis | `part4/rerun/build-final.log` |
Catatan: `_summary.txt` di `axe-rerun/` menulis `ok=0` untuk check:browser karena skrip itu tidak mencetak hitungan di log teks; angka sebenarnya dari `results.json`.

## 16. FAIL dan bukti
Tidak ada FAIL pada hasil final selain yang di bagian 18. Riwayat FAIL (axe `region` skip link: responsive-lists 2, browser 4, components 3, project-detail 1) dibuktikan berasal dari dev tooling `<nextjs-portal>` dan diselesaikan di harness (bagian 25); log lama tetap tersimpan dan diberi kategori di TD §14–16.

## 17. Environment failures
Advisory Next.js 16.4.2 menghentikan `next dev`/`next build` selang-seling (receipt TTL 5 menit). Bukan regresi kode; analisis di `part4/_env-nudge-analysis.md`. Satu **asersi** yang masih terdampak pada hasil final: `check:u4-project-members` 113/114, exit 1 ("G build production berhasil", build internal dihentikan advisory; asersi G sesudahnya lulus). Log `part4/rerun/check-u4-project-members.log`. Suite ini **tidak lulus penuh**; saya tidak menyatakannya PASS. Upgrade Next.js adalah keputusan Owner terpisah.

## 18. Baseline exceptions
`check:login-touch` 240/244, exit 1: empat asersi logo (92x40 vs 91x40) identik dengan baseline `docs/u4-evidence/dashboard-access/baseline/login-touch/` (tidak masuk commit; tersimpan lokal). Penyebab terkait `logo.tsx` Owner yang belum di-commit; `logo.tsx` dan tes tidak diubah. Log `part4/rerun/check-login-touch.log`.

## 19. Unresolved findings
- Satu timeout `/u4-spike` pada satu run lama `check:u4-task-detail`, tidak direproduksi spesifik; dikaitkan ke advisory Next.js (TD §14–16 UNRESOLVED).
- Tiga temuan minor code-review ditunda Owner (bagian 23).
- `check:no-budget` belum dijalankan (di luar daftar Owner). Pembaca layar fisik dan native `<select>` di Android/iOS sungguhan belum diuji (rencana U4-PLAN mengharuskan cek manual Owner di ponsel nyata).

## 20. Review aksesibilitas
Axe 0 pelanggaran di 375/768/1280 pada halaman U4-9 (DOM aplikasi, lihat bagian 25 untuk arti ini), tanpa overflow horizontal (juga 320px), target sentuh ≥44px, font select ≥16px di mobile, fokus keyboard, `aria-describedby`, dua wilayah `role="status"`. Production bersih pada 20/20 probe terautentikasi (`part4/axe-production-authenticated-probe.log`) dan probe halaman publik. `/style-guide` tidak punya pembanding production (404). Skill: `design:accessibility-review` dipanggil di Part 1–4.

## 21. Review responsif
Screenshot aktual 375/768/1280 dilihat dan dinilai (TD §17). Kelemahan yang saya catat: tombol nonaktif sangat pucat; dua petunjuk "Perubahan baru disimpan…" mirip; halaman 375 panjang (±3300px). Tidak semua gambar saya lihat satu per satu.

## 22. Review UX copy (Part 5, `design:ux-copy` dipanggil, hanya baca)
Teks Bahasa Indonesia konsisten dengan `labels.ts` (Penanggung jawab, Arsip, Anggota Tim, Mandor), tanpa role di luar lima role resmi, dan pesan galat menyebut akibat serta langkah. Temuan minor yang **tidak diterapkan** (menunggu keputusan Owner karena mengubah teks yang sudah diuji):
1. Penjelasan hanya-baca (`TASK_STATUS_EDIT_TEXT.viewOnly`, `TASK_ASSIGNEE_EDIT_TEXT.viewOnly`) tidak menyebut siapa yang berwenang atau langkah berikutnya; kalimatnya juga tidak simetris ("Anda hanya dapat melihat…" vs "Anda tidak dapat mengganti…").
2. Pesan `NOT_FOUND` store ("Tugas ini tidak tersedia.") tidak menawarkan langkah (mis. kembali ke daftar tugas); sengaja netral demi keputusan F, tetapi bisa diberi tautan kembali.
3. `notFoundDescription` memuat "di luar lingkup akses Anda"; "lingkup" cenderung istilah teknis, alternatif: "tidak termasuk tugas yang dapat Anda akses".
4. Petunjuk penugasan memakai "anggota proyek yang memenuhi syarat" tanpa menyebut syaratnya; pesan `ERROR` hanya "Coba lagi." tanpa langkah bila berulang.
5. Dokumen ini dan TD memakai istilah teknis campuran Inggris/Indonesia (fail-closed, receipt, advisory, oracle) — wajar untuk pembaca teknis, tetapi bukan teks UI.
Tidak ada role atau persona di luar lima role resmi (Owner, Admin Kantor, Mandor, Anggota Tim, Guest) di teks UI; istilah role terlarang hanya muncul sebagai pola penjaga negatif di tiga skrip uji (`check-u4-task-detail/status/assignee.mjs`), mengikuti preseden skrip uji lain.

## 23. Temuan code-review
**Hasil code-review Part 5** (skill `code-review` dipanggil, level medium, baca-saja, tanpa `--fix`/`--comment`). Sidik jari 22 berkas kode U4-9 sebelum dan sesudah review sama (`8c4afe9805a2c55e`), jadi review tidak mengubah berkas. Delapan temuan baru, **tidak ada yang diterapkan** (Owner: laporkan dulu sebelum mengubah source). Saya belum mereproduksi satu pun; status tiap temuan adalah penilaian saya, bukan verifikasi:
| # | Berkas | Temuan | Penilaian Builder |
|---|---|---|---|
| 1 | `task-status-field.tsx:52`, `task-assignee-field.tsx` | saat status/penanggung jawab berubah di tempat lain, peringatan STALE tampil tetapi `expected` tidak disinkronkan, sehingga simpan pertama pasti ditolak `STALE` dan harus diulang | masuk akal; sesuai desain "simpan dengan acuan lama ditolak, form disinkronkan" (TD §10); perlu keputusan UX Owner/Opus |
| 2 | `task-assignee-field.tsx:74` | `setState` saat render dalam `if (staleSelection)` bisa memunculkan pesan INVALID_ASSIGNEE menggantikan STALE/FORBIDDEN pada render antara | terkait temuan minor 3 yang ditunda; skenario urutan render belum direproduksi |
| 3 | `mock-store.ts:249` | `ARCHIVED` diperiksa sebelum `FORBIDDEN`, sehingga pelaku tak berwenang yang dapat melihat tugas Arsip mendapat `ARCHIVED` | urutan sengaja didokumentasikan (TD §6–7); pelaku itu memang boleh melihat tugasnya, tidak ada kebocoran baru; tambahan pada temuan minor 1 |
| 4 | `task-detail.tsx:167` | `notFound()` dilempar saat render dari komponen klien yang bergantung store; tidak pulih otomatis bila store terisi lagi di URL yang sama | plausible; tidak diuji untuk skenario itu |
| 5 | empat skrip axe | blok pelepasan portal disalin ke empat skrip dan menghapus portal permanen | sudah tercatat (bagian 25) |
| 6 | `labels.ts` (komentar, 5 tempat) | komentar "Copy disusun dengan design:ux-copy" adalah klaim pemakaian skill; CLAUDE.md §8.B membolehkannya hanya bila skill benar-benar dipanggil | **tidak dapat saya verifikasi dari sesi ini** (pemanggilan Part 1–3 ada di sesi lain); Part 5 memang memanggilnya. Owner/Opus sebaiknya menilai apakah klaim itu dipertahankan |
| 7 | `task-status-field.tsx:165`, `task-assignee-field.tsx:205` | `tabIndex={-1}` + `outline: none` pada wilayah umpan balik yang menerima fokus programatik; indikator fokus tidak terlihat (WCAG 2.4.7) | komentar kode menyebutnya hanya penampung fokus, bukan kontrol; tetap perlu penilaian Opus |
| 8 | `task-detail.tsx:172` | akses dihitung dua kali (`getVisibleTasks().some` dan `canViewTask`) | `getVisibleTasks` diwajibkan keputusan Owner Part 1 no. 3; efisiensi minor |
Ditunda Owner untuk penilaian Opus (`part4/_opus-handoff-notes.md`): (1) gerbang Arsip `changeTaskStatus` vs `reassignTask` tidak identik pada cabang yang kini tidak terjangkau; (2) komentar kepala `mock-store.ts` ("TIDAK memeriksa role") bertentangan dengan pengecualian U4-9; (3) duplikasi kerangka feedback antara `task-status-field.tsx` dan `task-assignee-field.tsx` dan penyesuaian state saat render.
Insiden: agen `code-review` pada Part 4 mengedit `task-detail.tsx` tanpa diminta; dikembalikan persis ke isi yang diuji (sidik jari `b87392726b9c0de1`). Pada Part 5 pemanggilan dibuat baca-saja dan sidik jari kode dicek sebelum/sesudah (sama; tabel di atas).

## 24. Production build dan verifikasi hook uji
`npm run build` normal: exit 0, 31/31 halaman statis, rute `/tugas/[taskId]` (t-001..t-006 prerender). `grep` penanda `__PROYEKIN_TEST__|installDevTestHooks|dev-test-hooks` pada `.next/static` dan `.next/server`: **0 berkas** (`part4/rerun/_summary.txt`). `check:u4-project-members` G (asersi sesudah build): 404 berkas tanpa penanda, `window.__PROYEKIN_TEST__` tidak terdefinisi di `next start`, `/u4-spike` 404. Log `part4/rerun/build-final.log`.

## 25. Perubahan harness axe (commit terpisah) dan batasannya
Empat skrip: `check-responsive-lists.mjs`, `browser-check.mjs`, `check-u4-components.mjs`, `check-u4-project-detail.mjs`. Selama `axe.run`, semua `<nextjs-portal>` dilepas dari DOM (juga lewat `MutationObserver`); observer dilepas di `finally`. Diff diperiksa: tidak ada asersi, skip link, rute, atau pengecualian lama yang dihapus; jumlah pemeriksaan tetap (72, 644, 473). Batasan yang harus dinilai Opus: (a) elemen portal **tidak dipulihkan** setelah axe (overlay galat dev hilang untuk sisa halaman itu); (b) blok disalin ke empat skrip, sedangkan sembilan skrip lain masih menjalankan axe dengan portal; (c) pengecualian `exclude: nextjs-portal` lama kini redundan; (d) "axe 0" berarti DOM aplikasi, dengan pembanding production hanya untuk halaman yang punya build production.

## 26. Keterbatasan arsitektur (TD §19)
Otorisasi di store mock klien (memori tab); belum ada backend/otorisasi server. HTML prerender tugas seed memuat datanya dan hanya disembunyikan `AccessGuard`/`SessionShell`; status HTTP 200 vs 404 terlihat di jaringan. Sesi demo di `sessionStorage`. Seed hanya satu Anggota Tim (Dewi); penugasan Mandor diuji dengan fixture Anggota Tim kedua yang hanya ada di memori tes (monkeypatch `Array.prototype.find` untuk simulasi galat juga hanya di tes).

## 27. Daftar perubahan kode (TD §24)
- **Baru:** `src/components/tasks/task-detail.tsx`, `task-status-field.tsx`, `task-assignee-field.tsx`; `src/components/ui/back-link.tsx`, `info-item.tsx`; `scripts/check-u4-task-detail.mjs`, `check-u4-task-status.mjs`, `check-u4-task-assignee.mjs`.
- **Diubah:** `src/app/(app)/tugas/[taskId]/page.tsx`, `not-found.tsx`; `src/components/detail/detail-not-found.tsx`; `src/lib/mock-store.ts`, `labels.ts`, `dev-test-hooks.ts`; `scripts/check-u4-access.mjs`, `check-u4-foundation.mjs`; `package.json` (tiga skrip).
- **Dihapus:** `src/components/detail/entity-detail-placeholders.tsx` (tidak ada referensi tersisa di `src/` dan `scripts/`).
- **Tidak diubah:** `access.ts`, `types/index.ts`, `data/mock.ts`.
- **Milik Owner, tidak masuk commit mana pun:** `CLAUDE.md` (bagian §10 baru), `proyekin/src/components/layout/logo.tsx`, aset Figma dan PDF, `docs/PROMPT-HISTORY-VERBATIM.md`, `docs/PROYEKIN-MASTER-DEVELOPMENT-PLAN.md`, `push-proyekin.ps1`, `push-proyekin-v3.ps1`, serta evidence unit lama yang belum terlacak.

## 28. Daftar evidence
Lihat [`U4-9-EVIDENCE-MANIFEST.md`](U4-9-EVIDENCE-MANIFEST.md). Seluruh log dan JSON U4-9 (251 berkas, 3,3 MB) dan 27 screenshot representatif ikut commit; ±690 screenshot lain tetap lokal di `docs/u4-evidence/u4-9/` dan tidak dihapus.

## 29. Commit dan SHA
| Komit | SHA | Isi |
|---|---|---|
| U4-8 (dasar) | `d8c51e3` | daftar tugas; belum di-push |
| remote | `5636bf1` | |
| 1 — implementasi U4-9 | `36727afbae6b31e2a97a491cd9ba5e16a84dedf1` (`36727af`), 18 berkas | komponen, route, store, label, hook dev, tes U4-9, penyesuaian tes lama |
| 2 — harness axe | `ab9cf0b` (SHA penuh: `git rev-parse ab9cf0b`), 4 berkas | empat skrip uji |
| 3 — evidence dan dokumentasi | komit yang memuat dokumen ini (`git log -1 -- docs/u4-evidence/U4-9-OPUS-HANDOFF.md`) | dokumen, manifest, evidence terpilih, U4-PLAN, PROJECT-SUMMARY |
Tidak ada push; remote tetap `5636bf1`.

## 30. Tugas yang harus diverifikasi Opus sendiri
1. Jalankan ulang suite pada kode Anda (prosedur lingkungan di TD §20: satu pemancing `next dev`/`build` sebelum tiap suite; satu skrip browser per waktu, port sama).
2. Matriks G1 dan no-leakage, termasuk `/tugas/t-999` sebagai Guest (hanya `/tugas/t-001` diuji di `check:u4-access`).
3. Apakah perubahan ekspektasi `denied → not-found` di `check-u4-access.mjs` dan matriks Part 2 adalah penyesuaian sah atau pelemahan.
4. Bandingkan diff empat skrip axe dengan HEAD; nilai batasan di bagian 25.
5. Tiga temuan minor code-review (bagian 23) dan temuan UX copy (bagian 22).
6. Konfirmasi tidak ada role atau persona di luar lima role resmi, tidak ada hex di komponen (`check:tokens`), dan `access.ts` tidak berubah.
7. Verifikasi 27 screenshot representatif dan klaim visual (bagian 21).
8. Tinjau keputusan belum selesai: `check:u4-project-members` 1 asersi dan `check:login-touch` baseline; apakah dapat diterima sebagai PASS WITH NOTES.
9. Setelah audit: `verification-before-completion`, lalu serahkan ke Owner. Push hanya lewat `.\push-proyekin-v3.ps1` oleh Owner.
