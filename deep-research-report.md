> **Salinan cermin (non-kanonis).** Sumber spesifikasi resmi dan kanonis PROYEKIN adalah `docs/deep-research-report.md`. Salinan ini disinkronkan dari versi tersebut (terakhir: penyelarasan M0) dan dipertahankan atas keputusan pemilik; jangan diedit langsung. Bila berbeda, versi `docs/` yang berlaku.

# Rencana Riset Mendalam Proyekin

## Desain UI dan Modul
Proyekin sudah memiliki *wireframe* dan prototipe desain di Figma untuk modul-modul utama (Manajemen Proyek, Manajemen Tugas, Jadwal/Gantt, Laporan Harian, Dokumen, Dashboard, Anggota, Pengaturan). Tema utama aplikasi adalah ~~hijau~~ **[DIGANTI 2026-10-23: identitas resmi kini Orange `#E68D1F` + Charcoal `#293036`, lihat `CLAUDE.md`; hijau hanya untuk warna semantic/success]** dengan antarmuka berbahasa Indonesia. Contoh data proyek awal adalah `PRJ-001 – Renovasi Gedung Kantor Batam`. Desain desktop fokus untuk Owner/Admin, sedangkan untuk Mandor difokuskan pada antarmuka mobile. (Note: modul *tender* dinyatakan tidak masuk MVP; kerja sama vendor diluar Proyekin.) Informasi detail desain akan dikumpulkan untuk memastikan implementasi sesuai spesifikasi visual.

## Arsitektur & Teknologi (Keputusan Teknis)
**Frontend:** Next.js (React) dengan TypeScript. Next.js adalah kerangka kerja React populer yang digunakan perusahaan besar untuk membangun aplikasi web berkinerja tinggi. Kelebihan Next.js antara lain *server-side rendering* (SSR) dan *static generation*. Next.js juga mendukung Tailwind CSS untuk styling langsung.  
**Backend/API:** NestJS (Node.js + TypeScript). NestJS adalah framework progresif untuk aplikasi backend yang efisien dan skalabel. NestJS bekerja di atas Express (atau Fastify) sehingga kita dapat menggunakan beragam modul Node.js.  
**Database:** PostgreSQL. Sebuah RDBMS open-source yang andal, sering disebut “world’s most advanced open source relational database”. PostgreSQL mendukung JSONB, transaksi ACID, *foreign key*, dan *materialized views*, cocok untuk data proyek yang kompleks.  
**ORM/Query:** ~~Prisma. ORM TypeScript populer untuk Node.js. Dokumentasi Prisma bahkan menyediakan *scaffold* proyek NestJS dengan PostgreSQL, memudahkan setup awal dan query tipe-aman.~~ **[DIGANTI M0 2026-11-29 — R1-E2-01: arah database OA-25: SQL migrations sebagai sumber kebenaran skema dan Kysely sebagai lapisan query utama; Prisma bukan pilihan utama. Kelayakan menunggu spike S1, S2, S4, S5.]**
**Autentikasi:** ~~NextAuth.js (untuk Next.js). NextAuth menyediakan solusi autentikasi full-stack dengan dukungan OAuth (Google, Facebook, dsb.), email/passwordless, dan penyimpanan sesi di DB. NextAuth mudah diintegrasikan dan mendukung berbagai basis data (termasuk PostgreSQL).~~ **[DIGANTI M0 2026-11-29 — R1-E2-01: arah autentikasi OA-26: Better Auth tertanam di NestJS (Express) dengan sesi database opaque; web memakai cookie HttpOnly, mobile Expo memakai integrasi cookie resmi dan SecureStore. Kelayakan menunggu spike S3 dan S4.]**
**Penyimpanan Berkas:** Layanan object storage seperti AWS S3 atau MinIO/Supabase Storage direkomendasikan. Banyak tutorial Full-stack (Next.js + PostgreSQL) menggunakan S3 untuk upload/download file. Dengan S3 kompatibel, kita bisa menyimpan dokumen proyek (gambar, PDF, laporan) dengan aman.  

> **Catatan:** Keputusan bahasa pemrograman (TypeScript di frontend dan backend) sudah tersirat dari stack di atas. Jika belum ada keputusan final, disarankan menggunakan stack di atas sebagai rekomendasi sesuai praktik industri (Next.js & NestJS mendukung TS out-of-the-box).

## Fitur MVP (Minimum Viable Product)
Pada rilis awal, modul berikut **wajib** berfungsi (tidak hanya tampilan):

- **Autentikasi & Registrasi:** ~~Pengguna dapat mendaftar akun (Owner/Admin/Mandor/Tim) dan login. Sistem pengelolaan peran (role) ditetapkan saat pendaftaran atau oleh Owner/Admin.~~ Reset kata sandi via email. **[DIGANTI M0 2026-11-29 — R1-E2-02/06: pendaftaran publik hanya untuk Owner (U3-1). Akun Mandor disediakan Owner atau Admin Kantor lewat email dengan alur aktivasi aman (OA-21); akun Admin Kantor ditambahkan Owner (J4). Email wajib dan terverifikasi untuk semua akun terautentikasi; Admin tidak pernah mengetahui, menetapkan, atau mengatur sandi pengguna lain (S-2a, S-2b). Role melekat pada keanggotaan perusahaan dan hanya Owner, Admin Kantor, Mandor; Guest tanpa akun (OA-15).]**
- **Manajemen Proyek:** ~~Owner/Admin dapat membuat, mengubah, menghapus proyek.~~ **[DIKOREKSI M0 2026-11-29 — R1-E2-12: Owner membuat dan menghapus proyek; Admin Kantor mengubah proyek yang ia tangani (J3). Proyek yang masih memiliki tugas, anggota proyek, atau Admin penanggung jawab tidak dapat dihapus, tanpa kaskade (aturan Owner U4-6); penghalang laporan/media menunggu OD-35.]** Setiap proyek berisi detail (nama, deskripsi, ~~anggaran,~~ klien). ~~Proyek terkait ke anggota tim.~~ **[DIKOREKSI M0 — R1-E2-02: proyek memiliki anggota proyek (Mandor) dan satu Admin penanggung jawab; tidak ada entitas tim atau pekerja.]** **[DIHAPUS 2026-10-28: anggaran dikeluarkan dari scope produk untuk semua role, lihat "Catatan Keputusan Pemilik — Dokumen dan Anggaran (2026-10-28)"]**
- **Manajemen Tugas:** Di dalam proyek, dapat dibuat tugas (*task*) dengan atribut (judul, deskripsi, penanggung jawab, tanggal tenggat). Tugas bisa diubah statusnya (misalnya: baru/dalam progres/selesai).  
- **Jadwal/Gantt Chart:** Tampilkan rangkaian tugas proyek dalam format garis waktu (Gantt) agar visualisasi timeline jelas.  
- **Laporan Harian:** Mandor dapat membuat entri laporan harian proyek, termasuk catatan kemajuan, kondisi lapangan, dan lampiran foto atau dokumen. **[M0 2026-11-29 — R1-E2-10: Mandor membuat logbook harian di aplikasi native mobile, satu logbook per Mandor per proyek per tanggal kerja, berisi beberapa aktivitas (OA-01, OA-14). Lampiran yang ditetapkan adalah foto; lampiran non-foto belum diputuskan (OD-07).]**
- **Dokumen Proyek:** ~~Upload/download file relevan (rencana kerja, gambar lapangan, kontrak, dsb.) per proyek. Buat repositori dokumen terstruktur.~~ **[DIGANTI 2026-10-28: menu Dokumen tetap ada, isinya hanya gambar/render 3D proyek dan foto kegiatan/progres dari lampiran Laporan Harian Mandor; lihat "Catatan Keputusan Pemilik — Dokumen dan Anggaran (2026-10-28)"]**  
- **Dashboard Analitik:** Halaman ringkasan (khusus Admin/Owner) menampilkan statistik proyek (total proyek, tugas tertunda, ~~progress anggota~~ **[M0 — R1-E2-08: bukan role Anggota Tim; definisi metrik menunggu keputusan Owner]**) dan grafik dasar untuk memberi gambaran cepat.
- **Manajemen Anggota:** ~~Owner/Admin menambah/menghapus pengguna, menetapkan peran, dan mengelola tim proyek.~~ **[DIGANTI M0 2026-11-29 — R1-E2-07: Owner mengelola seluruh pengguna dan role; Admin Kantor hanya menambah Mandor, tanpa mengubah role global atau mengelola akun Owner/Admin (J4). Akun Mandor disediakan lewat email dengan alur aktivasi aman, dan Admin tidak pernah mengetahui atau mengatur sandi (OA-21, S-2a). "Menghapus pengguna" berarti offboarding: membership perusahaan dinonaktifkan, akun global, laporan, dan riwayat dipertahankan, tanpa penghapusan berantai (OA-22, OA-23). Penambahan dan pengeluaran Mandor dari proyek mengikuti OA-27.]**
- **Halaman Landing Publik:** Halaman depan (landing) untuk publik minimal menampilkan informasi umum Proyekin. (Dokumen tender dapat diakses publik jika disetujui; untuk saat ini ini opsional.)

Semua alur di atas harus didukung backend (API REST/GraphQL NestJS) dan penyimpanan data sebenarnya (PostgreSQL). Hanya modul yang disebut MVP yang dikembangkan dulu; fitur tambahan seperti penjadwalan lanjutan atau integrasi vendor bisa ke backlog.  

## Aturan Bisnis & Hak Akses
Peran pengguna yang sudah ditentukan dan hak aksesnya (harus diimplementasikan secara eksplisit):

- **Owner Proyek:** Pemilik proyek, kontrol penuh. Bisa membuat/hapus proyek, menetapkan Admin, menambah ~~anggota tim~~ **[M0 — R1-E2-02: anggota proyek (Mandor)]**, akses semua fitur proyek.
- **Admin Kantor:** Staf kantor yang membantu Owner; bisa mengelola proyek yang ditugaskan oleh Owner (buat/ubah tugas, atur penjadwalan, dokumentasi).  
- **Mandor:** ~~Supervisor lapangan; hanya melihat proyek yang ditugaskan, bisa mengupdate status tugas yang di-assign ke timnya, membuat laporan harian, mengunggah foto/dokumen di lapangan.~~ **[DIGANTI M0 2026-11-29 — R1-E2-03/04: supervisor lapangan yang memakai aplikasi native mobile (OA-01). Hanya melihat proyek dan tugas dalam keanggotaan proyek aktifnya, lalu membuat logbook harian beserta foto. Tidak mengubah status tugas, assignee, proyek, maupun keanggotaan (OA-20). Lampiran non-foto: OD-07; tugas yang boleh dilaporkan: OD-08.]**
- ~~**Anggota Tim:** Pelaksana teknis; melihat tugas yang di-assign, menandai progres tugas (misalnya checklist harian).~~ **[DIHAPUS M0 2026-11-29 — R1-E2-02: Anggota Tim bukan role atau persona PROYEKIN (OA-15). Orang yang bekerja di bawah Mandor tidak dimodelkan dalam bentuk apa pun.]**
- **Guest (Tamu):** Hanya mengakses konten publik (misalnya halaman tender publik, jika ada). Tidak bisa membuat atau mengedit data internal.  

Hak akses harus di-check per modul. ~~Contoh: hanya Owner/Admin yang bisa membuat proyek, Mandor/Anggota hanya mengupdate laporan/tugas, dll.~~ **[DIKOREKSI M0 2026-11-29 — R1-E2-02/03: contoh yang berlaku: hanya Owner yang membuat proyek (J3); Mandor hanya membuat laporan dan tidak mengubah tugas (OA-20). Hak akses ditegakkan backend per perusahaan (OA-05, OA-07).]** Skema RBAC (Role-Based Access Control) direkomendasikan.

## Keputusan yang Sudah Disepakati
- **Bahasa dan UI:** Seluruh aplikasi dalam Bahasa Indonesia, ~~tema hijau Proyekin~~ **[DIGANTI 2026-10-23: tema Orange + Charcoal Proyekin, lihat `CLAUDE.md`]** (logo & palet warna).  
- **Contoh Data:** Proyek contoh `PRJ-001 (Renovasi Gedung Kantor Batam)` sebagai referensi.  
- **Modul Utama:** Semua modul di daftar MVP di atas telah didesain; tidak ada modul tender/vendor di MVP.  
- **Platform:** ~~SaaS berbasis web; UI Owner/Admin didesain untuk desktop (resolusi lebar), UI Mandor untuk mobile.~~ **[DIGANTI M0 2026-11-29 — R1-E2-04: dua platform (OA-01). Website untuk Owner dan Admin Kantor (desktop-first, tetap responsif); aplikasi native React Native + Expo khusus Mandor.]**
- **Teknologi:** Frontend Next.js, backend NestJS, database PostgreSQL (post-commit mungkin dikonfirmasi). *Jika belum diputuskan resmi, anggap ini rekomendasi.*  
- **Data dan Integrasi:** Semua data tersentral di PostgreSQL, file disimpan terpisah (S3). API internal menggunakan NestJS.

Semua keputusan di atas **final**; AI seperti Claude **tidak boleh** mengubah scope atau modul tanpa persetujuan. **[M0 2026-11-29: butir Platform di atas digantikan OA-01. Prisma, NextAuth, dan JWT bukan lagi keputusan stack aktif; arah yang berlaku adalah OA-25 (PostgreSQL, SQL migrations, Kysely) dan OA-26 (Better Auth pada NestJS Express), keduanya bersyarat spike S1–S5 yang belum dijalankan. Lihat "Catatan Keputusan Pemilik — Penyelarasan M0".]** Misalnya, tidak membuat modul tender/vendor baru atau mengubah bahasa UI tanpa konfirmasi.

## Kondisi Proyek Saat Ini
**[HISTORIS — R1-E2-13: kondisi per 2026-10-23, bukan kondisi sekarang. Sejak itu UI web dibangun di atas data mock; backend, database, dan aplikasi mobile belum ada.]** Berdasarkan informasi tersedia, saat ini **baru pada tahap desain**. Prototipe UI ada di Figma, namun belum ada kode produksi. Belum ada aplikasi yang berjalan. Figma digunakan sebagai rujukan visual, tetapi **Claude atau AI lain tidak dapat mengakses Figma secara otomatis**. Jika perlu, detail desain (UI, workflow) harus diceritakan lewat instruksi prompt agar AI memahami tampilan yang diharapkan. Pengembangan belum dimulai; dokumentasi ini untuk memastikan tim (atau AI) punya gambaran lengkap sebelum coding.

## Rekomendasi Teknis & Langkah Selanjutnya
- **Autentikasi:** ~~Implementasikan NextAuth.js di frontend, NestJS Passport (JWT) di backend untuk keamanan sesi.~~ **[DIGANTI M0 2026-11-29 — R1-E2-01: lihat OA-26 pada butir Autentikasi di atas.]**
- **Arsitektur Proyek:** Pertimbangkan monorepo (misal dengan Turborepo) untuk menyatukan Next.js dan NestJS dalam satu repositori, memudahkan sharing modul (seperti tipe data/klien API). **[M0 2026-11-29 — R1-E2-05: OD-17 CLOSED 2026-11-29. Struktur repository PENDING sebagai keputusan Owner terpisah (tidak diputuskan oleh penutupan OD-17); rekomendasi satu repository dengan aplikasi independen tanpa workspaces belum menjadi keputusan. CI ditunda ke M1a; pengecualian PNG aset Expo ditunda ke M6a.]**
- **Model Data Awal:** ~~Rancang skema PostgreSQL: tabel User (role, profil), Project, Task (terhubung ke Project), DailyReport, Document, dsb. Gunakan Prisma schema untuk migrate DB cepat.~~ **[DIGANTI M0 2026-11-29 — R1-E2-01: skema PostgreSQL berbagi schema dengan `company_id`, composite FK, dan RLS, didefinisikan lewat SQL migrations (OA-25). Role disimpan pada keanggotaan perusahaan (Owner, Admin Kantor, Mandor), bukan pada User. Dokumen hanya foto laporan dan render 3D (F1). Rancangan: `docs/architecture/PROYEKIN-ERD-v1.md`.]**
- **API:** Buat modul NestJS sesuai fitur (ProjectController, TaskController, dll). Tes API dengan Postman.  
- **Desain & UI:** Jika perlu penyesuaian desain, lakukan review desain Figma dengan pemangku kepentingan. Pastikan lapisan mobile/desktop konsisten.  
- **Infrastruktur:** Rencanakan hosting: misal Frontend ke Vercel/Netlify (Next.js), Backend ke AWS/GCP/Heroku (NestJS Docker). Siapkan CI/CD (GitHub Actions/GitLab CI).  
- **Pengujian:** Buat unit test dan end-to-end test awal (misal Jest).  

## Panduan dan Contoh Prompt untuk Claude (AI)
Agar Claude (atau coding agent lainnya) memahami konteks Proyekin, berikan instruksi yang eksplisit:

- **Awali dengan Analisis Proyek:** Misalnya:
  > *“Claude, analisis konteks proyek Proyekin (platform manajemen proyek konstruksi) beserta modul dan peran yang sudah ditetapkan. Kemudian **tambahkan fitur [Nama Fitur]** sesuai desain yang ada. Contoh: Buatkan halaman Dashboard Admin modern dengan sidebar, statistik pengguna/proyek, grafik aktivitas, dan tabel data terbaru. Gunakan framework yang telah dipilih (Next.js/NestJS). Hubungkan elemen frontend ke API/backend terkait. Tampilkan langkah-langkah implementasi secara rinci dan minta persetujuan sebelum mengubah kode.”*  
  Contoh prompt di atas meminta Claude membuat **rencana implementasi terlebih dahulu**.

- **Persetujuan dan Implementasi Bertahap:** Setelah Claude memberikan rencana, balas dengan:
  > *“Saya setuju dengan rencana tersebut. Laksanakan implementasi secara bertahap. Gunakan skill/code agent ECC untuk membantu coding jika tersedia, dan jalankan pengujian setiap selesai modul.”*  
  Ini memastikan Claude mengkonfirmasi rencana sebelum coding, dan menandakan menggunakan ECC (Engine Code Chooser) atau CI tools sesuai integrasi tim.

- **Commit dan Review:** ~~Selalu buat commit di Git sebelum perubahan besar agar mudah rollback.~~ **[DIGANTI M0 2026-11-29 — R1-E2-11: commit dan push mengikuti `CLAUDE.md` §10–§11 (staging path eksplisit, gerbang gambar, push hanya lewat skrip Owner); OD-17 CLOSED 2026-11-29; struktur repository PENDING keputusan Owner terpisah; CI ditunda ke M1a; pengecualian PNG aset Expo ditunda ke M6a.]** Misalnya:
  > *“(Commit sebelum memulai fitur: `feat: mulai implementasi halaman dashboard admin`)*. Kemudian perintahkan Claude melanjutkan.”*  
  Setelah selesai, minta ulasan:  
  > *“Mintalah GPT (atau reviewer manusia) memeriksa kode yang baru dibuat untuk memastikan kualitas.”*  
  Misalnya: *“GPT, tolong review kode modul dashboard ini dan cek kesesuaian dengan spesifikasi Proyekin.”*  

- **Detail yang Diperlukan:** Claude tidak bisa membaca Figma; berikan deskripsi fitur dengan jelas (warna tema, layout, nama field). ~~Sebutkan bahwa UI harus serupa desain Figma yang ada. Contoh warna hijau #009543, dsb., jika perlu.~~ **[DIPERBARUI 2026-10-23: Figma adalah referensi visual dan fungsional, bukan desain final yang ditiru pixel-perfect. Warna mengikuti Brand Color System di `CLAUDE.md`; `#009543` hanya catatan historis.]**  

### Instruksi Umum
- Jangan tambahkan fitur di luar scope yang sudah ditentukan.  
- Pastikan setiap modul baru konsisten dengan desain dan bahasa.  
- Gunakan bahasa Indonesia di antarmuka.  
- Simpan pekerjaan langkah demi langkah dan minta umpan balik setelah tiap bagian besar selesai.  

Dengan panduan di atas, tim (atau asisten AI seperti Claude) dapat mulai implementasi Proyekin secara terstruktur, dengan fokus pada keputusan yang sudah ada dan arahan MVP. 

**Sumber Referensi:** Kami merujuk dokumentasi teknologi dan praktik industri untuk rekomendasi stack:
- Next.js (React) framework  
- NestJS (Node/TypeScript) framework  
- Prisma ORM + NestJS example (referensi historis; lihat R1-E2-01)
- NextAuth.js for Next.js authentication (referensi historis; lihat R1-E2-01)
- Tutorial file storage Next.js + S3  
- PostgreSQL overview.

---

## Catatan Keputusan Pemilik (2026-10-23)

Bagian ini menambah, bukan menghapus, keputusan di atas. Bila ada pertentangan dengan teks sebelumnya, bagian ini yang berlaku.

- **Warna brand:** Orange `#E68D1F` + Charcoal `#293036` menggantikan tema hijau. Detail dan aturan kontras ada di `CLAUDE.md`. Hijau hanya boleh sebagai warna semantic (success).
- **Tipografi:** Geist sebagai font utama. Dark mode ditunda; fokus light mode.
- **Figma:** referensi visual dan fungsional, bukan desain final. Business rules dan scope MVP di dokumen ini tetap menjadi acuan utama.
- **Scope fitur Figma di luar daftar MVP** (klasifikasi A/B/C; tidak ada yang boleh diimplementasikan tanpa persetujuan):
  - A (MVP): Dashboard, auth/reset password, penugasan tugas, laporan harian, ~~dokumen (upload/download, repositori)~~ **[DIGANTI 2026-10-28: Dokumen visual — render 3D proyek dan foto lampiran laporan harian]**, landing publik. Kanban hanya boleh sebagai alternatif visualisasi tugas yang sudah ada.
  - B (pasca-MVP): Manajemen Vendor, Vendor Invitation, Contractor Login.
  - C (butuh keputusan pemilik): WBS, multi-company, versioning/arsip/pengaturan publikasi dokumen, undangan pengguna (MVP mengikuti mekanisme penambahan pengguna di spesifikasi ini), verifikasi email (detail harus diajukan dulu), halaman Tentang Kami dan Kontak (kandidat landing), role di luar lima role resmi, model harga (`MOCK_PRICING`), notifikasi. **[M0 2026-11-29 — R1-E2-02/06: multi-company bukan lagi kelas C (OA-05). Verifikasi email semua akun sudah diputuskan (S-2b). Penyediaan akun Mandor lewat email (OA-21) menjadi mekanisme MVP. Frasa "lima role resmi" dibaca sebagai empat persona resmi (OA-15).]**
- ~~**Role resmi hanya lima:** Owner, Admin Kantor, Mandor, Anggota Tim, Guest.~~ **[DIGANTI M0 2026-11-29 — R1-E2-02: persona resmi hanya empat: Owner, Admin Kantor, Mandor, Guest (OA-15).]**

## Catatan Keputusan Pemilik — Autentikasi U3 (2026-10-24)

Bagian ini menambah, bukan menghapus, keputusan di atas. Bila ada pertentangan dengan teks sebelumnya (termasuk butir "Autentikasi & Registrasi" di bagian fitur), bagian ini yang berlaku.

- **U3-1 Registrasi publik hanya untuk Owner.** Admin Kantor, Mandor, dan Anggota Tim ditambahkan lewat mekanisme internal (oleh Owner/Admin di dalam aplikasi), bukan registrasi publik. Guest tidak memerlukan akun. **[M0 2026-11-29 — R1-E2-02/06: Anggota Tim dihapus (OA-15). Akun Mandor disediakan lewat email dengan alur aktivasi aman (OA-21); akun Admin Kantor ditambahkan Owner (J4); semua akun wajib email terverifikasi (S-2a, S-2b).]**
- **U3-2 Verifikasi email tidak diimplementasikan di U3.** Struktur disiapkan agar dapat ditambahkan nanti; detail dan scope tetap harus diajukan dulu (klasifikasi C). **[DIGANTI M0 2026-11-29 — R1-E2-06: verifikasi email wajib untuk semua akun terautentikasi (S-2b); pembuktian teknis di spike S3.]**
- **U3-3 Company onboarding tidak termasuk U3.** Registrasi hanya simulasi pembuatan akun.
- **U3-4 Workspace selector dan multi-company tidak termasuk MVP.** Satu workspace; login langsung ke dashboard. **[DIGANTI M0 2026-11-29: multi-company ditetapkan (OA-05). Sesuai OD-01, satu pengguna hanya boleh mempunyai satu membership perusahaan berstatus ACTIVE pada satu waktu; akun global yang sama boleh bergabung ke perusahaan lain setelah membership sebelumnya tidak aktif; tidak ada pemilih perusahaan dan tidak ada akses aktif serentak ke beberapa perusahaan.]**
- **U3-5 Logo yang sudah memuat tulisan "Proyekin" tidak boleh diberi teks tambahan.**
- **U3-6 Invitation flow tidak termasuk U3.** Penambahan anggota mengikuti halaman Anggota sesuai spesifikasi ini. **[M0 2026-11-29 — R1-E2-06: akun Mandor disediakan lewat email dengan alur aktivasi aman (OA-21); rinciannya ditetapkan di milestone autentikasi dan membership.]**
- **Aturan mutlak:** PROYEKIN tidak memiliki role Tukang. Jangan menambahkan role tersebut ~~atau menyamakannya dengan Anggota Tim. Lima role resmi saja.~~ **[DIKOREKSI M0 2026-11-29 — R1-E2-02: larangan Tukang dan pekerja lapangan tetap berlaku. Anggota Tim juga dihapus (OA-15). Persona resmi: Owner, Admin Kantor, Mandor, Guest. Jangan membuat pengganti dengan nama lain.]**
- **Sifat implementasi U3:** semua alur auth di frontend adalah simulasi UI (data mock, `sessionStorage`). Bukan autentikasi atau authorization sungguhan; penegakan akses ada di backend (lihat `docs/BACKEND-ROADMAP.md`; dokumen itu kini historis, lihat Catatan M0).
- **Guest:** tidak melihat App Shell. Bila sesi ber-role Guest terdeteksi di area aplikasi, pengguna dialihkan ke halaman Akses Ditolak tanpa merender shell.

## Catatan Keputusan Pemilik — Dokumen dan Anggaran (2026-10-28)

Bagian ini menambah, bukan menghapus, keputusan di atas. Bila ada pertentangan dengan teks sebelumnya (termasuk butir "Manajemen Proyek", "Dokumen Proyek", dan klasifikasi A pada Catatan 2026-10-23), bagian ini yang berlaku. Kedua keputusan berstatus **FINAL**.

**Keputusan 1 — Dokumen tetap ada, scope sempit.**
- Menu Dokumen **dipertahankan**. Isinya hanya: (A) gambar/render 3D proyek atau bangunan yang sedang dikerjakan; (B) foto kegiatan/progres yang dilampirkan Mandor melalui Laporan Harian.
- Foto laporan memiliki **satu sumber data**, yaitu lampiran laporan harian. Menu Dokumen menampilkannya sebagai galeri/tampilan turunan. Tidak ada proses unggah foto kedua yang menduplikasi lampiran.
- Tidak termasuk scope: kontrak, RAB, surat, berita acara, administrasi umum; blueprint/denah, spesifikasi material, repositori berkas serbaguna; versioning, publikasi, arsip/restore, approval dokumen yang kompleks; viewer model 3D interaktif tanpa keputusan baru.
- Menu Dokumen dan fitur foto laporan Mandor tidak boleh dihapus.
- Dokumen internal pengembang (`AGENTS.md`, `CLAUDE.md`, roadmap, ringkasan project, evidence) bukan konten fitur Dokumen aplikasi.
- Belum diputuskan: apakah Laporan Harian boleh membawa lampiran selain foto (butir "Laporan Harian" dan peran Mandor menyebut "foto atau dokumen"). Sampai diputuskan, lampiran non-foto tidak ditampilkan di menu Dokumen.

**Keputusan 2 — Anggaran dihapus total dari fitur PROYEKIN.**
- Fitur anggaran/budget tidak dibutuhkan oleh role mana pun, termasuk Owner dan Admin Kantor. Ini **bukan** aturan menyembunyikan anggaran per role; anggaran dikeluarkan dari scope produk sepenuhnya.
- Tidak ada nominal anggaran di Dashboard; tidak ada kolom, kartu, atau detail anggaran di halaman Proyek; tidak ada input anggaran di form tambah/ubah Proyek; tidak ada statistik, kalkulasi, validasi bisnis, atau permission terkait anggaran; tidak ada data anggaran yang ditampilkan di UI role mana pun.
- Anggaran tidak diganti dengan fitur keuangan lain.
- Rencana penghapusan bertahap dari kode (data legacy dipertahankan sementara secara internal selama transisi, tanpa dipakai sebagai fitur) dicatat di `docs/U4-PLAN.md` §6.

## Catatan Keputusan Pemilik — Penyelarasan M0 (2026-11-29)

Bagian ini menambah, bukan menghapus, keputusan di atas. Bila ada pertentangan dengan teks sebelumnya, bagian ini yang berlaku. Penanda `[… M0 …]` di atas merujuk item di `docs/architecture/PROYEKIN-R1-E2-Replacement-Conflict-Register.md`. Daftar keputusan lengkap beserta sumber dan statusnya ada di `docs/architecture/PROYEKIN-OWNER-DECISION-REGISTER.md`.

- **Persona:** Owner, Admin Kantor, Mandor, Guest (OA-15). Guest tanpa akun, sesi, maupun keanggotaan. Tidak ada Anggota Tim, Tukang, pekerja lapangan, atau pengganti dengan nama lain.
- **Platform:** website untuk Owner dan Admin Kantor; aplikasi native React Native + Expo khusus Mandor (OA-01).
- **Perusahaan:** multi-company dengan isolasi data yang ditegakkan backend (OA-05, OA-07); tepat satu Owner per perusahaan (OA-06); satu pengguna hanya boleh mempunyai satu membership ACTIVE pada satu waktu dan boleh bergabung ke perusahaan lain setelah membership sebelumnya tidak aktif, tanpa pemilih perusahaan (OD-01).
- **Admin:** satu jenis role Admin Kantor; penanggung jawab proyek adalah penugasan, bukan role (OA-19). Kewenangan atas keanggotaan Mandor mengikuti OA-27.
- **Mandor:** hanya membuat logbook harian; tidak mengubah status tugas, assignee, proyek, maupun keanggotaan (OA-20).
- **Akun:** email wajib dan terverifikasi untuk semua akun terautentikasi; Admin tidak pernah mengetahui, menetapkan, atau mengatur sandi pengguna lain (OA-21, S-2a, S-2b).
- **Offboarding:** berbeda dari pemindahan proyek (OA-22). Boleh dilanjutkan tanpa pengganti setelah peringatan dan konfirmasi; tugas belum selesai menjadi tanpa penanggung jawab dengan riwayat; tugas selesai mempertahankan atribusi; laporan dan riwayat tidak dihapus (OA-23, S-1). Tidak ada penghapusan berantai.
- **Tugas:** tidak ada hapus tugas. Syarat "Mandor aktif" berlaku untuk penugasan baru dan tugas belum selesai (S-1).
- **Logbook:** satu logbook per Mandor per proyek per tanggal kerja (OA-14); logbook berstatus REJECTED membebaskan kombinasi itu untuk logbook baru (OD-33). Revisi yang diterima server immutable; status terkirim hanya setelah konfirmasi server; review: Approved, Revision Required, Rejected (OA-08, OA-10). Gantt Actual hanya dari laporan Approved (OA-12).
- **Dokumen dan anggaran:** Keputusan 1 dan 2 (2026-10-28) tetap berlaku.
- **Arah teknis:** OA-25 dan OA-26 diterima sebagai arah dengan syarat spike S1–S5; belum ada yang terbukti. Dokumen `docs/BACKEND-ROADMAP.md` historis untuk stack dan model data.
- **Belum diputuskan:** antara lain OD-07 (lampiran non-foto), OD-08 (tugas yang boleh dilaporkan), definisi metrik dashboard pengganti "progress anggota", dan OD-35 (penghalang hapus proyek karena laporan/media). Sampai diputuskan, jangan mengisi celah ini dengan asumsi.
