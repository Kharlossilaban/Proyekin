# PROYEKIN — Register Konflik Pengganti R1 E2

**Versi:** 1.0 (2026-11-29) · **Status:** **APPROVED — Owner, 2026-11-29 (I-6).** Owner memilih `CHANGES` atas draf rekonstruksi (Owner Decision Record Pra-M0 2026-11-29 §3) dan menyetujui sembilan perbaikan yang diterapkan di versi ini. Versi ini disetujui Owner sebagai Register Konflik Pengganti R1 E2 versi 1.0 untuk acceptance M0.

**Asal:** disusun dari tabel E2 pada Roadmap Implementasi Produksi PROYEKIN R1 yang sebelumnya dibagikan Owner dalam percakapan. **Ini bukan R1 asli** dan bukan salinan byte-for-byte; file asli R1/E2 belum tersedia untuk verifikasi. Draf dasar: SHA-256 `3a73ac71c8045827…` (2026-11-29).

**Aturan:** keputusan Owner dan addendum yang berlaku mengungguli redaksi lama. Item yang masih menunggu keputusan Owner tetap OPEN. Catatan historis boleh dipertahankan bila ditandai historis/superseded dan tidak menjadi aturan aktif.

**Batas:** pengesahan register ini **tidak** otomatis menyetujui Roadmap R2, menutup OD-17 atau OD-26, menerima U4-9 atau U4-10, maupun memberi izin M0, coding, spike, commit, atau push. Acceptance M0 merujuk register **versi final yang disahkan**, bukan angka "sebelas konflik"; jumlah item tidak harus sebelas.

**Persona resmi:** Owner, Admin Kantor, Mandor, Guest (OA-15). Tidak ada role, persona, fitur, kategori, akun, maupun entitas untuk Tukang, pekerja lapangan, atau Anggota Tim, dan tidak boleh ada pengganti dengan nama lain.

---

## Register konflik

Rujukan "Spek:n" = nomor baris `docs/deep-research-report.md` pada commit `059d902`.

| ID | Referensi lama | Redaksi/masalah lama | Aturan atau sumber yang lebih baru | Status untuk M0 |
|---|---|---|---|---|
| R1-E2-01 | Spek:12–13, :58, :60 | Prisma, NextAuth, dan Passport JWT disebut sebagai stack | OA-25/OA-26 memilih arah database dan autentikasi yang berbeda; kelayakan tetap menunggu spike S1–S5 | **AMEND / SUPERSEDE** sebagai keputusan stack aktif; pertahankan sebagai riwayat bila perlu |
| R1-E2-02 | Spek:21, :22, :36, :39, :42, :113, :114, :120, **:126** | "Tim", "anggota tim", atau Anggota Tim disebut sebagai role/persona; "role di luar lima role resmi" (:113) dan "Lima role resmi saja" (:126) masih menyatakan lima role aktif | OA-15: empat persona resmi; Anggota Tim dihapus. Larangan Tukang dan pekerja lapangan **tetap** berlaku (OA-15; `CLAUDE.md` §6) | **AMEND / SUPERSEDE**. Lima role lama dan Anggota Tim tidak boleh tetap dinyatakan aktif. Frasa "anggota tim" (:22, :36) ditulis ulang sebagai keanggotaan proyek Mandor, tanpa entitas pekerja. Jangan memperkenalkan pengganti |
| R1-E2-03 | Spek:38, **:42** | Mandor dapat memperbarui status tugas (:38); "Mandor/Anggota hanya mengupdate laporan/tugas" (:42) | OA-20: Mandor hanya melapor; tidak mengubah status atau assignee tugas | **AMEND / SUPERSEDE** |
| R1-E2-04 | Spek:48 | Produk dijelaskan sebagai SaaS berbasis web dengan UI Mandor untuk mobile | OA-01: platform Owner/Admin adalah website, Mandor memakai aplikasi native mobile | **AMEND / SUPERSEDE** |
| R1-E2-05 | Spek:59 | Monorepo Turborepo/workspaces ditulis sebagai struktur | Struktur repository masih tunduk OD-17. V2.2 memberi rekomendasi satu repository dengan aplikasi independen tanpa workspaces; belum menjadi keputusan final Owner | **KEEP PENDING OD-17**; jangan nyatakan rekomendasi sebagai keputusan |
| R1-E2-06 | Spek:113, :121, :125 | Multi-company, verifikasi email, dan undangan ditempatkan di luar MVP/kelas C | OA-05 menetapkan multi-company; OA-21 mengikat email Mandor dan provisioning aman; **S-2a dan S-2b (Owner, 2026-11-29): email wajib dan terverifikasi untuk semua akun terautentikasi; Admin tidak pernah mengetahui, menetapkan, atau mengatur sandi pengguna lain** | **AMEND** bagian multi-company, provisioning, dan verifikasi email. Verifikasi email semua akun adalah **keputusan Owner**; hanya pembuktian teknisnya yang menunggu S3 |
| R1-E2-07 | Spek:28 | "Menambah/menghapus pengguna" menyiratkan penghapusan akun/identitas | OA-22/OA-23: offboarding menonaktifkan membership dan mempertahankan akun global, laporan, dan riwayat; tanpa cascading deletion | **AMEND / SUPERSEDE** istilah "hapus pengguna" untuk alur offboarding |
| R1-E2-08 | Spek:27 | Dashboard memakai istilah "progress anggota" | OA-15 menghapus Anggota Tim; metrik dashboard harus memakai istilah yang tidak menyiratkan entitas/role itu. Definisi metrik yang tepat perlu persetujuan Owner | **AMEND** istilah role di dokumen; **PENDING OWNER** untuk definisi metrik. Kode (`labels.ts:248`) **di luar scope M0**; dikoreksi pada milestone implementasi web yang relevan (refactor role mock di M5/W2a, metrik di M12a) |
| R1-E2-09 | Spek:24, :26, :27, :29 | Gantt, Dokumen, Dashboard, dan Landing disebut modul MVP wajib berfungsi, tetapi sempat dikeluarkan dari jalur implementasi | Modul tersebut tetap MVP. Penjadwalannya diputuskan lewat OD-26 (masih REVISE). Roadmap R2 menjadi rujukan usulan (M12a/M12b), **bukan** dokumen yang disetujui; Gantt penuh tetap OD-18 | **ALIGN** penjadwalan dengan keputusan OD-26 begitu diputuskan. **Pengesahan register ini tidak berarti pengesahan R2 maupun penutupan OD-26** |
| R1-E2-10 | Spek:25, :140 | Laporan dapat memuat "foto atau dokumen" | Scope dokumen yang sudah ditetapkan berpusat pada foto laporan Mandor dan render 3D proyek; lampiran non-foto pada logbook masih OD-07 | **AMEND** agar tidak memperluas document-management scope; **KEEP OD-07 OPEN** untuk lampiran non-foto |
| R1-E2-11 | Spek:77 | "Selalu commit sebelum perubahan besar" | Aturan Git di `CLAUDE.md` §10–§11 dan pengamanan R2 lebih ketat; OD-17 masih harus menetapkan struktur, branch, push, PNG aset Expo, dan CI | **AMEND / SUPERSEDE** aturan commit lama; **KEEP OD-17 OPEN** |
| R1-E2-12 | Spek:22 | "Owner/Admin dapat membuat, mengubah, menghapus proyek" memberi Admin hak membuat dan menghapus proyek | J3 dan aturan Owner U4-6: Owner membuat dan menghapus proyek; Admin hanya mengelola proyek yang ditugaskan kepadanya. Penghapusan proyek berpenghalang tetap ditolak tanpa kaskade; penghalang laporan/media menunggu OD-35 | **AMEND**. Jangan mengasumsikan Admin berhak menghapus proyek |
| R1-E2-13 | Spek:55 | "Baru pada tahap desain … belum ada kode produksi … pengembangan belum dimulai" | Kondisi sudah berubah (UI web di atas mock ada; backend belum ada) | **MARK HISTORICAL**: catatan historis, bukan kondisi sekarang |

## Amendemen aturan G dan J yang masuk paket M0

| ID | Aturan lama | Penyelarasan | Sumber |
|---|---|---|---|
| R1-E2-J2 | J2: Mandor (dan Anggota Tim) diarahkan ke `/tugas` web setelah login | Mandor memakai aplikasi native mobile, bukan website. J2 tetap berlaku untuk "Dashboard analitik hanya Owner/Admin Kantor" | OA-01; Owner Decision Record §3 butir 8 |
| R1-E2-G3 | G3: pengeluaran anggota proyek diblokir selama anggota masih tercatat pada tugas | Pengeluaran Mandor dari proyek boleh dilanjutkan setelah peringatan dan konfirmasi eksplisit; tugas belum selesai menjadi tanpa penanggung jawab dengan riwayat; tugas selesai mempertahankan atribusi | OA-23; S-1 (Owner, 2026-11-29); Owner Decision Record §3 butir 8 |

Amendemen G1, G5, G9, J1, J4, J5, dan J6 mengikuti R2 §A3 M0 dan dicatat di `docs/U4-PLAN.md` serta `docs/PROJECT-SUMMARY.md`.

---

## Catatan pemakaian

1. Register ini adalah rekonstruksi berbasis tabel R1 E2 yang dibagikan dalam percakapan; Owner perlu membandingkannya dengan berkas R1 asli bila tersedia.
2. Setelah disetujui, catat persetujuan dan versinya secara eksplisit. Sebut dokumen ini **Register Konflik Pengganti R1 E2**, bukan "R1 asli".
3. Setiap item berstatus PENDING atau KEEP … OPEN tetap menghalangi bagian milestone yang bergantung padanya. Untuk acceptance M0, item seperti itu dihitung terpenuhi bila redaksi lamanya ditandai SUPERSEDED atau PENDING dengan rujukan keputusannya.
4. Tidak ada item dalam register ini yang memberi izin coding, spike, commit, push, atau perubahan dokumen.
5. **[Catatan 2026-11-29, sesudah persetujuan versi 1.0 (I-6)]** OD-17 **CLOSED — PASS WITH NOTES** (Owner, 2026-11-29). Pada R1-E2-05 dan R1-E2-11, struktur repository (rekomendasi: satu repository dengan aplikasi independen tanpa workspaces) tetap **PENDING sebagai keputusan Owner terpisah**; penutupan OD-17 tidak memutuskannya, sehingga label "KEEP PENDING OD-17" dan "KEEP OD-17 OPEN" dibaca menurut catatan ini. CI ditunda ke M1a; pengecualian PNG aset Expo ditunda ke M6a. Pada R1-E2-09, OD-26 telah **DECIDED (R-B)** (I-5, 2026-11-29; `docs/architecture/PROYEKIN-OD26-DECISION-RECORD.md`), sehingga keterangan "masih REVISE" di sel tersebut adalah keadaan saat register disusun; Roadmap R2 + Errata dipakai sebagai kerangka milestone kerja (26-4), bukan dokumen yang disetujui menyeluruh. Teks sel register yang sudah disetujui tidak ditulis ulang.

## Riwayat perubahan dari draf

| No. | Perubahan (Owner Decision Record §3) | Diterapkan pada |
|---|---|---|
| 1 | Spek:126 ditambahkan ke E2-02; larangan Tukang/pekerja lapangan dijaga | R1-E2-02 |
| 2 | Spek:42 ditambahkan ke E2-03 | R1-E2-03 |
| 3 | Konflik Spek:22 tentang hak Admin membuat/menghapus proyek | R1-E2-12 (baru) |
| 4 | Frasa "anggota tim" (:22, :36) dan "role di luar lima role resmi" (:113) ditinjau di E2-02 | R1-E2-02 |
| 5 | Spek:55 ditandai historis | R1-E2-13 (baru) |
| 6 | `labels.ts:248` dikeluarkan dari scope dokumen M0 | R1-E2-08 |
| 7 | E2-09 tidak lagi berarti pengesahan R2 atau penutupan OD-26 | R1-E2-09; bagian Batas |
| 8 | J2 dan G3 masuk paket amendemen M0 | R1-E2-J2, R1-E2-G3 |
| 9 | Nama "Register Konflik Pengganti R1 E2"; jumlah item tidak harus sebelas; acceptance merujuk versi final | Judul; bagian Batas; Catatan 2–3 |
| S | Penyelarasan E2-06 dengan keputusan S-2a/S-2b yang sudah disetujui (bukan keputusan baru) | R1-E2-06 |

## Persetujuan Owner

- [x] Disetujui sebagai Register Konflik Pengganti R1 E2 versi 1.0 untuk acceptance M0.
- [ ] Disetujui dengan perubahan (catat revisi).
- [ ] Tidak disetujui.

Nama/otorisasi Owner: Owner (persetujuan tertulis di percakapan, keputusan I-6)

Tanggal: 2026-11-29
