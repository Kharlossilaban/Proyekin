# U4-9 — Detail tugas `/tugas/[taskId]`, ubah status, ganti penanggung jawab

**Status: IMPLEMENTATION COMPLETED — AWAITING INDEPENDENT AUDIT.**
Dokumen ini disusun oleh Claude Sonnet (Builder) sebagai bahan audit independen Claude Opus. Hasilnya adalah *builder check* (pemeriksaan oleh pembuat kode; **bukan** audit independen), dan **bukan PASS final**. Keputusan akhir ada pada Owner.

**Mulai dari sini (untuk Opus):**
1. Baca `docs/u4-evidence/U4-9-OPUS-HANDOFF.md` (komit, cara mereproduksi uji, daftar hal yang harus dinilai sendiri).
2. Klasifikasi hasil dan log ada di bagian 14–16 di bawah; temuan yang belum selesai di bagian 18–21.
3. Jangan menganggap angka PASS di sini sebagai bukti: jalankan ulang suite pada kode Anda sendiri (lihat prosedur lingkungan di bagian 20).

Basis: branch `feat/u4-core-ui`, commit dasar `d8c51e3` (U4-8). Remote `origin/feat/u4-core-ui` = `5636bf1` (U4-8 belum di-push). Tidak ada push.
Semua evidence mentah: `docs/u4-evidence/u4-9/` (part1–part4). Serah-terima untuk Opus: `docs/u4-evidence/U4-9-OPUS-HANDOFF.md`.

## 1. Tujuan U4-9
Mengganti placeholder detail tugas dengan halaman nyata di atas mock store (memori tab), dalam tiga bagian berurutan: (1) tampilan detail read-only, (2) ubah **status**, (3) ganti **penanggung jawab**. Aturan bisnis datang dari keputusan Owner (CLAUDE.md §6–§7, J5/J6, G1) dan `access.ts`; tidak ada aturan baru.

## 2. Scope
| Bagian | Dikerjakan | Tidak dikerjakan (tetap di luar U4-9) |
|---|---|---|
| Part 1 — detail read-only | kode, judul, deskripsi, proyek, penanggung jawab, status, prioritas, tanggal mulai, tenggat, progres | |
| Part 2 — ubah status | Select + tombol Simpan, `changeTaskStatus` | buat tugas, edit field lain, hapus tugas |
| Part 3 — ganti penanggung jawab | Select kandidat + tombol Simpan, `reassignTask` | keanggotaan, role global (U4-7/U4-11) |
| Part 4 | regression dan quality gate | |
| Part 5 | evidence dan dokumentasi (dokumen ini) | |

Tidak ada backend, database, role atau persona tambahan (hanya lima role resmi: Owner, Admin Kantor, Mandor, Anggota Tim, Guest), dan tidak ada perubahan pada `access.ts`, model `Task`, atau seed.

## 3. Halaman detail
Komponen: `src/components/tasks/task-detail.tsx` (`TaskDetail`, `TaskDetailView`), `task-status-field.tsx`, `task-assignee-field.tsx`; pendukung `ui/back-link.tsx`, `ui/info-item.tsx`; label di `lib/labels.ts` (`TASK_DETAIL_TEXT`, `TASK_STATUS_EDIT_TEXT`, `TASK_ASSIGNEE_EDIT_TEXT`).
- Header: tautan "Daftar tugas", kode tugas (sekali), judul (`h1`), lencana "Hanya baca" bila proyek Arsip.
- Kartu **Status dan progres** (satu baris 4 kolom di lg, 2x2 di tablet, bertumpuk di mobile): Status, Prioritas, Tenggat (+ lencana terlambat/mendatang terhadap tanggal acuan demo 21 Maret 2026), Progres (data demo), lalu kontrol ubah status.
- Kartu **Informasi tugas**: Proyek (tautan bila `canViewProject`; area ketuk 44px), Penanggung jawab (nama dari relasi `User`, bukan `Task.assigneeName`), Tanggal mulai, Deskripsi (baris baru dipertahankan), lalu kontrol ganti penanggung jawab.
- Catatan "Data demo" (DemoDataNotice) di bawah.

## 4. Dynamic route
`src/app/(app)/tugas/[taskId]/page.tsx` mengikuti pola U4-0: `generateStaticParams` dari seed (t-001..t-006 diprerender); `cacheComponents` dipertahankan; ID runtime (dibuat di memori tab) dibuka lewat navigasi klien dan menjadi not-found bila dokumen dimuat ulang. `not-found.tsx` memakai teks netral dari `TASK_DETAIL_TEXT`. Tidak ada route debug publik baru (`/u4-spike` dari U4-0 tidak diubah; pembersihannya scope U4-10).

## 5. Authorization lima role (representasi UI di atas mock; bukan keamanan server)
Sumber aturan tunggal: `src/lib/access.ts` (tidak diubah sejak `d8c51e3`).
| Role | Lihat tugas | Ubah status | Ganti penanggung jawab |
|---|---|---|---|
| Owner | semua | semua (kecuali proyek Arsip) | semua; kandidat Mandor/Anggota Tim anggota proyek tugas itu |
| Admin Kantor | hanya proyek yang Admin principal-nya dirinya | idem | idem |
| Mandor | tugas di proyek tempatnya menjadi anggota | tugas miliknya dan tugas Anggota Tim di proyek yang sama | hanya tugas yang kini dipegang Anggota Tim, hanya ke Anggota Tim anggota proyek itu |
| Anggota Tim | hanya tugas miliknya | hanya tugas miliknya | tidak pernah (bahkan tugas sendiri) |
| Guest | tidak (dialihkan ke `/akses-ditolak`) | tidak | tidak |

## 6. Status mutation
`changeTaskStatus(actor, taskId, nextStatus, expectedStatus)` di `src/lib/mock-store.ts`. Hanya field `status` yang ditulis; **tanpa aturan transisi** (ketiga status boleh dipilih). Pemeriksaan ulang di store (bukan hanya UI), urutan:
`FORBIDDEN` (pelaku kosong/palsu/Guest) → `NOT_FOUND` (ID tidak ada atau di luar lingkup, identik) → `ARCHIVED` → `FORBIDDEN` (`canChangeTaskStatus`) → `ERROR` (status bukan enum / tidak ada perubahan) → `STALE` (status berubah sejak dilihat; data lama tidak ditimpa diam-diam).
UI: Select hanya mengubah pilihan lokal; simpan lewat tombol "Simpan status"; `try/finally` membebaskan loading pada galat tak terduga.

## 7. Assignee reassignment
`reassignTask(actor, taskId, newAssigneeId, expectedAssigneeId)`. Menulis hanya `assigneeId` dan salinan lama `assigneeName` (diisi dari relasi `User`); satu `commit` atomik; status, progres, tanggal, keanggotaan, role global, dan tugas lain tidak tersentuh. Urutan alasan:
`FORBIDDEN` (pelaku kosong/palsu/Guest) → `NOT_FOUND` → `ARCHIVED` → `FORBIDDEN` (`canReassignTask`) → `STALE` (penanggung jawab berubah) → `INVALID_ASSIGNEE` (bukan salah satu `getAssigneeCandidates`: tidak dikenal, bukan Mandor/Anggota Tim, bukan anggota proyek, keanggotaan dicabut, role berubah, Mandor memilih Mandor) → `ERROR` (sama dengan yang sekarang).
Kandidat dan wewenang **hanya** dari `getAssigneeCandidates`/`canReassignTask`/`isValidAssignee`; tidak ada sumber kandidat kedua.

## 8. Aturan G1 fail-closed (Mandor)
Mandor hanya mengubah status tugas miliknya atau tugas Anggota Tim di proyek yang sama, dan hanya menugaskan ulang tugas yang kini dipegang Anggota Tim ke Anggota Tim proyek itu. Mandor **tidak** mengubah/menugaskan ulang tugas Mandor lain, **tidak** menugaskan kepada Mandor, dan **tidak** menyentuh tugas tanpa penanggung jawab. Mandor yang dapat melihat tugas Mandor lain mendapat `FORBIDDEN` (UI: kalimat "Anda hanya dapat melihat status tugas ini." / "Anda tidak dapat mengganti penanggung jawab tugas ini.").

## 9. No-information-leakage (keputusan F Owner)
- ID tugas tidak dikenal dan tugas di luar lingkup memberi hasil **identik**: di UI (not-found dengan teks yang sama) dan di store (`NOT_FOUND`, objek hasil sama, juga untuk kandidat/acuan yang salah). Teks `NOT_FOUND` tidak menyebut akses, lingkup, atau kode tugas.
- Pelaku kosong, tidak ada di `state.users`, atau Guest selalu `FORBIDDEN` tanpa membedakan keberadaan tugas. Pelaku di-resolve dari `state.users` berdasarkan id: objek palsu dan role yang dipalsukan tidak dipercaya.
- Pelaku yang boleh melihat tetapi tidak berwenang mendapat `FORBIDDEN` (tanpa `STALE`/`INVALID_ASSIGNEE` yang membocorkan data).
- Konsekuensi pada tes lama: `check-u4-access.mjs` dan matriks Part 2 bergeser dari `denied`/`FORBIDDEN` ke `not-found`/`NOT_FOUND` untuk tugas di luar lingkup (ekspektasi disesuaikan atas keputusan F; bukan pelemahan).
- Keterbatasan: lihat §19 (prerender, status HTTP).

## 10. State success / error / blocked / stale / loading
| State | Perilaku |
|---|---|
| Loading | tombol sibuk (`aria-busy`, teks "Menyimpan…"), pilihan nonaktif, fokus dipindah ke tombol, kirim ganda dicegah (`busyRef`) |
| Success | pesan `role="status"` (mis. "Status TSK-003 diubah menjadi Selesai (simulasi)."), nama/badge baru tampil; memilih ulang menghapus pesan sukses |
| Error | pesan spesifik per alasan + "Tidak ada data yang diubah."; nilai lama dipertahankan; galat tak terduga ditangkap (`try/finally`) |
| Blocked | tanpa wewenang: satu kalimat read-only; proyek Arsip: catatan "hanya baca" tanpa kontrol; tanpa kandidat: pesan "Belum ada Mandor atau Anggota Tim…" |
| Stale | peringatan langsung di wilayah status; simpan dengan acuan lama ditolak (`STALE`), form disinkronkan; kandidat dikeluarkan/role berubah → `INVALID_ASSIGNEE`, pilihan kembali ke penanggung jawab sekarang |
Galat/peringatan mengalahkan pesan sukses lama; fokus pindah ke pesan bila formulir dilepas setelah ditolak.

## 11–13. Progres read-only, label "(data demo)", proyek Arsip
- Progres hanya tampil (`ProgressBar`), tanpa slider/input. DONE tidak otomatis 100%, TODO tidak otomatis 0%; mutasi tidak mengubah progres (diuji di store dan browser).
- Label "Progres (data demo)" tetap tampil, nama `progressbar` menyebutnya, ditambah catatan "Angka ini data demo dan tidak dihitung dari status tugas."
- Proyek Arsip: tugas tetap dapat dibuka bila berwenang melihat; tanpa kontrol, lencana "Hanya baca", dan mutasi langsung ke store ditolak (`ARCHIVED`).

## 14–16. Hasil pengujian pada kode final (uji dari commit dasar `d8c51e3` + perubahan U4-9)
Log: `docs/u4-evidence/u4-9/part4/` (`rerun/`, `chainA/`, `chainB/`, `axe-rerun/`, `axe-rerun2/`). Kode U4-9 teruji dengan sidik jari yang sama di tiap chain; satu-satunya selisih sesudahnya adalah empat skrip uji axe (§17).

### Klasifikasi hasil (tidak digabung)
**Ringkasan jujur:** 17 baris di tabel PASS selesai dengan semua asersi lulus. Dua suite **tidak** lulus penuh dan dicatat terpisah: `check:u4-project-members` (113/114, exit 1; satu asersi build internal, penyebab lingkungan) dan `check:login-touch` (240/244, exit 1; baseline `logo.tsx` Owner). Tidak ada klaim PASS final untuk U4-9.

Arti kategori: **PASS** = suite selesai dan semua asersinya lulus (exit 0). **FAIL** = asersi nyata yang gagal. **ENVIRONMENT FAILURE** = server, build, atau browser berhenti sebelum suite selesai normal. **BASELINE EXCEPTION** = kegagalan yang terbukti identik dengan baseline terdokumentasi. **NOT RUN** = belum diuji. **UNRESOLVED** = penyebab atau penyelesaiannya belum dapat dipastikan. Kategori ini sengaja tidak digabung menjadi satu status.

**PASS**
| Suite | Pemeriksaan | Exit | Log |
|---|---|---|---|
| check:u4-task-detail (unit 33 + browser 177) | 210/210 | 0 | `part4/rerun/check-u4-task-detail.log` |
| check:u4-task-status (unit 68 + browser 67) | 135/135 | 0 | `part4/rerun/check-u4-task-status.log` |
| check:u4-task-assignee (unit 54 + browser 65) | 119/119 | 0 | `part4/chainA/check-u4-task-assignee.log` |
| check:u4-foundation | 412/412 | 0 | `part4/chainA/check-u4-foundation.log` |
| check:u4-access (U4-3/U4-7 akses) | 201/201 | 0 | `part4/chainB/check-u4-access.log` |
| check:u4-projects (U4-4) | 261/261 | 0 | `part4/chainB/check-u4-projects.log` |
| check:u4-project-crud (U4-6) | 129/129 | 0 | `part4/chainB/check-u4-project-crud.log` |
| check:dashboard-access (Dashboard Access Correction) | 95/95 | 0 | `part4/chainB/check-dashboard-access.log` |
| check:u4-tasks (U4-8) | 173/173 | 0 | `part4/rerun/check-u4-tasks.log` |
| check:dynamic-routes (U4-0) | 28/28 (28 baris `ok:` di log; `results.json` 0 kegagalan) | 0 | `part4/rerun/check-dynamic-routes.log`, `part4/rerun/dynamic-routes/results.json` |
| check:u4-components | 72/72 (axe DOM aplikasi) | 0 | `part4/axe-rerun2/check-u4-components.log` |
| check:u4-project-detail (U4-5) | 644/644 (axe DOM aplikasi) | 0 | `part4/axe-rerun2/check-u4-project-detail.log` |
| check:responsive-lists | 473/473 (axe DOM aplikasi) | 0 | `part4/axe-rerun/check-responsive-lists.log` |
| check:browser | exit 0; 54/54 flow ok; axe 0 di 375/768/1280; tanpa overflow horizontal (angka dari `results.json`; log teks hanya berisi ringkasan) | 0 | `part4/axe-rerun/check-browser.log`, `part4/axe-rerun/browser/results.json` |
| check:contrast / check:tokens | 57/57 / lulus | 0 | `part4/chainA/` |
| lint / typecheck | 0 galat (1 peringatan lama `mock.ts`) / lulus | 0 | `part4/chainA/` |
| production build normal (tanpa `U4_SPIKE`) | 31/31 halaman statis | 0 | `part4/rerun/build-final.log` |

**FAIL (asersi nyata):** tidak ada pada hasil final. Riwayat: axe `region` pada skip link (dev tooling) sempat gagal di responsive-lists (2), browser (4), components (3), project-detail (1); penyebab terbukti dev-only dan diperbaiki di harness (§17).

**Log non-final yang tetap tersimpan (tidak dihapus) dan kategorinya** — folder yang sama dengan log PASS, jadi baca tabel ini sebelum membuka log lama:
| Log | Hasil lama | Kategori | Digantikan oleh |
|---|---|---|---|
| `part4/chainA/build.log`, `check-u4-task-detail.log`, `check-u4-task-status.log` | build exit 1; 33 dan 68 unit lulus lalu server mati | ENVIRONMENT FAILURE (advisory Next.js) | `part4/rerun/` (210/210, 135/135, build exit 0) |
| `part4/chainB/check-u4-components.log`, `check-u4-project-detail.log`, `check-u4-project-members.log`, `check-u4-tasks.log` (crash `SecurityError`: halaman galat jaringan Chrome), `check-login-touch.log`, `check-dynamic-routes.log` | server/build berhenti | ENVIRONMENT FAILURE | `part4/rerun/` |
| `part4/chainB/check-responsive-lists.log`, `check-browser.log` | 2 dan 4 gagal axe `region` | FAIL → dev tooling terbukti | `part4/axe-rerun/` |
| `part4/rerun/check-u4-components.log` (3/72), `check-u4-project-detail.log` (1/644) | gagal axe `region` | FAIL → dev tooling terbukti | `part4/axe-rerun2/` |
| `part1/`–`part3/` `final*`, `env-flaky/`, `run*.log` | run awal/terputus | campuran FAIL awal (diperbaiki) dan ENVIRONMENT FAILURE | `part4/` |

**ENVIRONMENT FAILURE**
| Suite | Hasil | Penyebab |
|---|---|---|
| check:u4-project-members (U4-7) | 113/114, exit 1 — suite **tidak lulus penuh** | satu asersi "G build production berhasil": build internal dihentikan advisory Next.js. Asersi G sesudahnya lulus (404 berkas keluaran tanpa penanda hook, `window.__PROYEKIN_TEST__` tidak terdefinisi di `next start`, `/u4-spike` 404 di build biasa). Log `part4/rerun/check-u4-project-members.log` |

**BASELINE EXCEPTION**
| Suite | Hasil | Dasar |
|---|---|---|
| check:login-touch | 240/244, exit 1 | 4 asersi logo "Proyekin — kembali ke beranda" 92x40 vs bawaan 91x40 akibat `logo.tsx` Owner (belum di-commit); **identik** dengan baseline tersimpan `docs/u4-evidence/dashboard-access/baseline/login-touch`. `logo.tsx` dan test tidak diubah. Log `part4/rerun/check-login-touch.log` |

**NOT RUN:** pembaca layar fisik; native `<select>` di Android/iOS sungguhan; `check:no-budget` (di luar daftar Owner).

**UNRESOLVED**
- Satu timeout `/u4-spike` pada satu run lama `check:u4-task-detail`: tidak direproduksi secara spesifik; dikaitkan ke advisory Next.js (§20) karena rute itu dimuat normal pada `check:u4-access` 201/201 dan `check:u4-task-detail` 210/210. Tidak ada bukti regresi aplikasi.
- Tiga temuan minor code-review menunggu Opus (§18).

## 17. Aksesibilitas dan responsif
- Diuji di 375 (mobile + sentuhan), 768, 1280 pada `check:u4-task-detail`/`status`/`assignee`: axe 0 pelanggaran, tanpa overflow horizontal (juga 320px reflow), target sentuh ≥44px (pilihan, tombol, tautan kembali, tautan proyek), font pilihan ≥16px di mobile, fokus keyboard (Arrow/Tab/Enter), fokus tetap di tombol setelah simpan, fokus pindah ke pesan bila formulir dilepas, nama/label/`aria-describedby` benar, dua wilayah `role="status"` dengan id unik.
- **Temuan axe `region` (skip link) adalah masalah dev tooling, bukan aplikasi:** `<nextjs-portal>` (hanya `next dev`) mendahului skip link sehingga axe tidak mengenalinya. Bukti: menghapus portal membuat axe bersih (not-found tugas, style-guide); production bersih untuk not-found tugas/proyek, `/akses-ditolak`, `/masuk`, `/`, `/daftar` (`part4/chainA/axe-production-probe.log`, `part4/axe-production-pages-probe.log`, `part4/axe-dev-pages-intervention.log`); `/style-guide` di production = 404 bawaan Next (tanpa pembanding production).
- **Perubahan harness axe** (empat skrip: `check-responsive-lists.mjs`, `browser-check.mjs`, `check-u4-components.mjs`, `check-u4-project-detail.mjs`; atas persetujuan Owner): selama `axe.run`, hanya elemen `<nextjs-portal>` dilepas dari DOM (`MutationObserver`, dilepas di `finally`). Skip link, halaman aplikasi, pengecualian lama, dan semua asersi tidak diubah; jumlah pemeriksaan tetap (mis. 72 dan 644). Di production tidak ada portal, jadi perilaku identik.
- **Batasan harness (jujur):** (a) `<nextjs-portal>` juga overlay galat dev; setelah dilepas ia **tidak dipulihkan**, sehingga pada sisa sesi halaman itu overlay (dan lencana "Insight") tidak tampil; tidak ada asersi yang bergantung padanya. (b) Blok yang sama disalin ke empat skrip; sembilan skrip lain (`check-u4-access`, `check-u4-projects`, `check-u4-project-crud`, `check-u4-project-members`, `check-u4-task-detail/status/assignee`, `check-dashboard-access`, `check-login-touch`) masih menjalankan axe dengan portal di DOM dan lulus "axe 0" karena aturan `region` kebetulan tidak terpicu di halaman-halamannya; perbaikan yang lebih sehat adalah helper bersama di `scripts/lib/` (belum dikerjakan; menunggu keputusan Owner). (c) Pengecualian `exclude: nextjs-portal` lama kini redundan.
- **"axe DOM aplikasi"** pada tabel PASS berarti: axe dijalankan dengan overlay dev dilepas; temuan pada DOM aplikasi tetap dilaporkan. Bukti bahwa ini tidak menyembunyikan masalah nyata: **production bersih pada 20 dari 20 probe terautentikasi** (Owner: `/dashboard`, `/proyek`, `/proyek/p-001`, `/tugas`, `/tugas/t-002`, `/anggota`; Mandor: `/tugas`, `/tugas/t-006`, `/tugas/t-003`; Anggota Tim: `/tugas/t-001`; masing-masing di 375 dan 1280), selain probe halaman publik (`part4/axe-production-authenticated-probe.log`). Satu-satunya halaman tanpa pembanding production adalah `/style-guide` (404 di production).
- Evaluasi visual (screenshot aktual yang saya lihat): 1280 dua kartu koheren, kontrol terbaca; 375 bertumpuk, penuh lebar, mudah dijangkau jempol, tetapi halaman panjang (±3300px); read-only Mandor jelas. Kelemahan: tombol nonaktif sangat pucat sehingga status "tanpa perubahan" kurang terbaca; dua petunjuk "Perubahan baru disimpan…" kalimatnya mirip; lencana oranye "Insight" di gambar adalah indikator `next dev`, bukan aplikasi. Tidak semua gambar saya lihat satu per satu.
- **Belum diuji:** pembaca layar fisik; native `<select>` di perangkat Android/iOS sungguhan (rencana U4-PLAN mengharuskan cek manual Owner di ponsel nyata).

## 18. Temuan code-review (tanpa auto-fix; detail di `docs/u4-evidence/u4-9/part*/`)
- Part 1 (7): diterapkan — baris baru deskripsi, `CardTitle`, komentar keterbatasan prerender, target sentuh tautan proyek; tidak diubah — teks not-found, `getVisibleTasks` (diwajibkan Owner), prop `description` opsional.
- Part 2 (10): diterapkan — aktor di-resolve dari store, `try/finally`, pesan sukses dihapus saat pilihan diganti, fokus ke pesan, tombol nonaktif bila pilihan = status sekarang, urutan alasan, tipe `reason`, tanggal, tes urutan; ditolak/ditunda — refaktor gerbang.
- Part 3 (9): diterapkan 6 + perbaikan regresi yang terdeteksi tes (pesan "Arsip" tertimpa reset pilihan basi); tidak diubah — preseden pemeriksaan kata terlarang yang sudah ada di skrip uji lain, refaktor gerbang.
- Part 4 (seluruh U4-9): agen code-review **mengedit `task-detail.tsx` tanpa diminta** (menghapus `getVisibleTasks` yang diwajibkan Owner dan menutup "oracle Guest" yang tidak ada di UI karena `SessionShell`/`PathGuard` mengalihkan Guest); **dikembalikan persis** (sidik jari kode kembali sama). Tidak ada bypass otorisasi dan tidak ada asersi lama yang dihapus/dilemahkan.
- Part 5 (`code-review` baca-saja, level medium; sidik jari kode sama sebelum/sesudah): delapan temuan baru, **tidak ada yang diterapkan** dan belum ada yang direproduksi (sinkronisasi `expected` saat STALE, `setState` saat render, urutan `ARCHIVED` sebelum `FORBIDDEN`, `notFound()` di komponen klien, duplikasi harness axe, klaim `design:ux-copy` di komentar `labels.ts` yang tidak dapat diverifikasi dari sesi ini, `outline: none` pada wilayah fokus programatik, akses dihitung dua kali). Tabel lengkap: `U4-9-OPUS-HANDOFF.md` bagian 23. `design:ux-copy` Part 5 (baca-saja) menemukan lima catatan teks minor yang tidak diterapkan: `U4-9-OPUS-HANDOFF.md` bagian 22.
- **Menunggu penilaian Opus (ditunda Owner):** (1) gerbang Arsip Part 2 vs Part 3 tidak identik pada cabang yang kini tidak terjangkau; (2) komentar kepala `mock-store.ts` ("TIDAK memeriksa role") bertentangan dengan pengecualian U4-9; (3) duplikasi kerangka feedback antar komponen dan penyesuaian state saat render.

## 19. Keterbatasan (jujur)
- Otorisasi masih di store mock klien (memori tab); **belum ada backend, database, atau otorisasi server-side**. Aplikasi belum aman secara server-side.
- HTML prerender tugas seed memuat datanya bagi semua pengunjung dan hanya disembunyikan oleh `AccessGuard`/`SessionShell`; status HTTP 200 (ID seed) vs 404 (ID lain) terlihat di jaringan. Guard UI bukan batas keamanan.
- Sesi demo hanya `sessionStorage`; perubahan hilang saat halaman dimuat ulang.
- Seed hanya memiliki satu Anggota Tim (Dewi); penugasan Mandor yang berhasil diuji dengan fixture Anggota Tim kedua hanya di memori tes.
- Pembaca layar fisik dan native select di perangkat sungguhan belum diuji.
- Edit field tugas, buat tugas, hapus tugas tidak ada (U4-10/seterusnya).

## 20. Environment failure (advisory Next.js)
Next.js 16.4.2 menulis "receipt" (`.next/cache/next-agentic-upgrade-retries`, TTL 5 menit) dan menghentikan `next dev`/`next build` pertama tanpa receipt; pemanggilan berikutnya dalam 5 menit lolos. Akibatnya setiap pemanggilan kedua gagal secara deterministik (pola selang-seling terbukti di Chain B). Ini bukan regresi kode. Prosedur terkendali (satu `next dev`/`build` pemancing sebelum suite, tanpa delay statis, tanpa upgrade) menyelesaikan suite-suite itu. Upgrade Next.js adalah keputusan Owner terpisah. Rinci: `part4/_env-nudge-analysis.md`.

## 21. Baseline exceptions
`check:login-touch` 4/244 (logo, `logo.tsx` Owner) — lihat klasifikasi di atas.

## 22. Bukti production build
`npm run build` normal (tanpa `U4_SPIKE`): exit 0, kompilasi berhasil, 31/31 halaman statis, rute `/tugas/[taskId]` (seed t-001..t-006 prerender). Log: `part4/rerun/build-final.log`; `part4/chainB/build-final.log`.

## 23. Bukti hook uji tidak tersedia di production
- `grep` penanda `__PROYEKIN_TEST__|installDevTestHooks|dev-test-hooks` pada `.next/static` dan `.next/server` setelah build normal: **0 berkas** (`part4/rerun/_summary.txt`).
- `check:u4-project-members` G: "keluaran build (404 berkas) tanpa penanda hook uji", "`next start`: `window.__PROYEKIN_TEST__` tidak terdefinisi", "tanpa route debug publik (`/u4-spike` 404 di build biasa)" — lulus.
- Hook hanya dipasang di `NODE_ENV === "development"`; U4-9 menambah `changeTaskStatus` dan `reassignTask` ke hook yang sudah ada (tidak ada hook baru).

## 24. Berkas U4-9
**Baru:** `src/components/tasks/task-detail.tsx`, `task-status-field.tsx`, `task-assignee-field.tsx`; `src/components/ui/back-link.tsx`, `info-item.tsx`; `scripts/check-u4-task-detail.mjs`, `check-u4-task-status.mjs`, `check-u4-task-assignee.mjs`.
**Diubah:** `src/app/(app)/tugas/[taskId]/page.tsx`, `not-found.tsx`; `src/components/detail/detail-not-found.tsx`; `src/lib/mock-store.ts` (`changeTaskStatus`, `reassignTask`, gerbang bersama), `labels.ts`, `dev-test-hooks.ts`; `scripts/check-u4-access.mjs`, `check-u4-foundation.mjs`; `package.json` (tiga skrip uji).
**Dihapus:** `src/components/detail/entity-detail-placeholders.tsx`.
**Harness axe (komit terpisah):** `scripts/check-responsive-lists.mjs`, `browser-check.mjs`, `check-u4-components.mjs`, `check-u4-project-detail.mjs`.
**Tidak diubah:** `access.ts`, `types/index.ts` (model `Task`), `data/mock.ts` (seed), `logo.tsx` dan `CLAUDE.md` (milik Owner).

## 25. Komit dan SHA
| Komit | SHA | Isi |
|---|---|---|
| U4-8 (dasar) | `d8c51e3` | daftar tugas; belum di-push |
| remote | `5636bf1` | stabilisasi test `check:u4-components` (dipertahankan) |
| U4-9 implementasi | `36727af` (`36727afbae6b31e2a97a491cd9ba5e16a84dedf1`), 18 berkas | Part 1–3: komponen, store, label, hook dev, tes U4-9, pembaruan tes lama |
| U4-9 harness axe | `ab9cf0b`, 4 berkas | empat skrip uji: lepaskan dev tooling saat axe |
| U4-9 evidence dan dokumentasi | komit yang memuat dokumen ini (`git log -1 -- docs/u4-evidence/U4-9-TASK-DETAIL.md`) | dokumen dan evidence terpilih |
Tidak ada push.

## Lampiran — skill yang dipanggil
Part 1–3: `frontend-design:frontend-design`, `design:design-system`, `design:ux-copy` (sebelum UI), lalu `design:accessibility-review`, `code-review`, `verification-before-completion`. Part 4: `design:accessibility-review`, `code-review`, `verification-before-completion`. Part 5: `design:ux-copy` (dokumentasi), `code-review`, `verification-before-completion`.

## Lampiran — indeks screenshot aktual (hasil akhir, dibawa ke komit)
- `docs/u4-evidence/u4-9/part4/rerun/u4-task-detail/` (11): `budi-t-002-1280`, `budi-t-005-1280`, `siti-t-002-768`, `dewi-t-002-375`, `ahmad-t-005-375`, `ahmad-t-005-320`, `budi-arsip-t-007-1280/768/375`, `dewi-t-001-tidak-ditemukan-1280/375`.
- `docs/u4-evidence/u4-9/part4/rerun/u4-task-status/` (8): `budi-t-003-awal/sukses/stale-1280`, `ahmad-t-002-768`, `ahmad-t-003-readonly-1280`, `ahmad-t-005-readonly-375`, `dewi-t-006-375`, `dewi-t-006-sukses-375`.
- `docs/u4-evidence/u4-9/part4/chainA/task-assignee/` (8): `budi-t-003-awal/sukses/stale-1280`, `siti-t-004-768`, `ahmad-t-006-375`, `ahmad-t-006-sukses-375`, `ahmad-t-003-readonly-1280`, `ahmad-t-005-readonly-375`.
Screenshot lain (±650) tetap lokal di folder evidence dan tidak dihapus.
