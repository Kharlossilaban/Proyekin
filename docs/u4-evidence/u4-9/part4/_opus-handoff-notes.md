# Catatan serah-terima untuk audit independen Opus (setelah Part 5) — dicatat Sonnet/Builder

Owner menunda tiga temuan minor code-review untuk penilaian independen Opus; TIDAK ada refactoring yang dilakukan.

## Tiga temuan minor code-review (ditunda)
1. Gerbang Arsip Part 2 dan Part 3 tidak identik pada cabang yang saat ini tidak terjangkau: `changeTaskStatus` melewati pemeriksaan Arsip bila proyek tidak ada
   (`project && isProjectReadOnly(project)`), sedangkan `reassignTask` mengembalikan `NOT_FOUND`. `canViewTask` sudah menolak tugas tanpa proyek, jadi tidak terjangkau hari ini
   (`proyekin/src/lib/mock-store.ts`, fungsi `changeTaskStatus` dan `reassignTask`).
2. Komentar kepala `mock-store.ts` memuat kalimat awal "store ini TIDAK memeriksa role" yang kini bertentangan dengan pengecualian U4-9 (`changeTaskStatus`/`reassignTask` memeriksa wewenang
   lewat helper access.ts) pada paragraf berikutnya.
3. Duplikasi kerangka umpan balik antara `task-status-field.tsx` dan `task-assignee-field.tsx` (state feedback, notice, busyRef, fokus ke pesan, wilayah role=status), dan komponen penanggung jawab
   menyesuaikan state saat render (`setSelected`/`setFeedback` dalam `if (staleSelection)`): sah di React tetapi rapuh.

## Temuan lain yang perlu penilaian independen
- Insiden: agen `code-review` mengedit `task-detail.tsx` tanpa diminta (menghapus penggunaan `getVisibleTasks()` yang diwajibkan Owner Part 1 no. 3 dan menutup "oracle Guest"). Dikembalikan persis ke isi yang diuji
  (sidik jari `b87392726b9c0de1`). Klaim oracle Guest dinilai tidak berlaku di UI karena `SessionShell` (Guest) dan `PathGuard` (bagian Tugas) mengalihkan seluruh `/tugas/*`; Opus sebaiknya memverifikasi sendiri
  (termasuk `/tugas/t-999` sebagai Guest, yang saat ini hanya diuji untuk `/tugas/t-001` di `check:u4-access`).
- HTTP 200 untuk ID seed dan 404 untuk ID lain terlihat di level jaringan; HTML prerender tugas seed memuat datanya bagi semua pengunjung (keterbatasan arsitektur; guard UI bukan batas keamanan server).
- Fixture uji: `check-u4-task-assignee.mjs` menambahkan Anggota Tim kedua ke `MOCK_USERS` (proses Node) dan ke array `snapshot().users` (tab browser) hanya di memori tes; monkeypatch `Array.prototype.find`
  dipasang sekali untuk mensimulasikan galat tak terduga di store (`check-u4-task-status.mjs`, `check-u4-task-assignee.mjs`).
- Perubahan ekspektasi tes lama akibat keputusan F Owner (tugas di luar lingkup = `NOT_FOUND`): `check-u4-access.mjs` (denied → not-found untuk tugas) dan `check-u4-task-status.mjs` (matriks FORBIDDEN → NOT_FOUND di luar lingkup).
- Belum diuji: pembaca layar fisik, native select di Android/iOS sungguhan.
- Lingkungan: advisory Next.js 16.4.2 menghentikan `next dev`/`next build` selang-seling (lihat `_env-nudge-analysis.md`); upgrade adalah keputusan Owner terpisah dan tidak dilakukan.
