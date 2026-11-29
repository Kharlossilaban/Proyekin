# PROYEKIN — OD-26 Decision Record: urutan U4-11, U4-12, U5, U6-Landing

**Versi:** 1.0 (2026-11-29) · **Status:** **APPROVED — Owner, 2026-11-29 (keputusan I-5 dalam pesan "Owner Decisions dan Next Execution").** Isi di bawah berasal dari rekomendasi dokumen *Next Owner Actions OD-17/OD-26/M0* (2026-11-29, SHA-256 `89ab8c4487f3…`), yang disetujui Owner sebagai 26-1 sampai 26-5 tanpa perubahan.

**Tidak diubah oleh record ini:** status U4-9 dan U4-10 (tetap HOLD), izin M0, izin coding, spike, commit, atau push.

## 1. Batas yang sudah diputuskan Owner (bukan bagian keputusan ini)

| Batas | Sumber |
|---|---|
| W2a menjadi dependency mobile; W2b bukan | OA-18 |
| Offboarding perusahaan dan pengeluaran Mandor dari proyek di W2a/M5 | S-6 |
| Mandor memakai aplikasi native mobile; tidak ada jalur laporan Mandor di web | OA-01 |
| Kewenangan keanggotaan proyek: Owner atau Admin penanggung jawab proyek terkait; offboarding perusahaan oleh Admin aktif dalam batas OA-27 | OA-27 |
| Tanpa mock API, mode demo, atau data palsu di produksi; fixture hanya di test/staging | Owner 2026-11-28 |
| `feat/u6-landing` tidak di-merge otomatis | Owner Decision Record Pra-M0 §4 |
| Dokumen hanya render 3D proyek dan foto laporan harian Mandor; lampiran non-foto PENDING OD-07 | F1; OD-07 |

## 2. Keputusan

| ID | Keputusan | Ketentuan |
|---|---|---|
| **26-1** | **R-B:** pekerjaan web dipindahkan dari jalur mock ke milestone produksi | U4-11 → W1/M4. U4-12 inti → W2a/M5. Dashboard → W2b/M12a. U5-0 → M8. U5-1 dan U5-2 → W3/M10. U5-3 dihapus sebagai jalur web Mandor. U5-4 dan U5-5 → M12b. U6-Landing dan Gantt sederhana → M12a (U6-Landing lewat port yang ditinjau dari `feat/u6-landing`, tanpa merge otomatis). **Tidak ada fitur web mock baru setelah keputusan U4-10.** U4-9 dan U4-10 tetap HOLD |
| **26-2** | Seluruh pengelolaan keanggotaan proyek Mandor (tambah, keluarkan, pindah) di **W2a/M5** | M4 hanya keanggotaan perusahaan dan penyediaan akun. Acceptance R2 M4 "Admin bukan penanggung jawab ditolak saat mengubah keanggotaan proyek" berpindah ke M5. Reaktivasi Mandor (OD-32) menyusul setelah offboarding tersedia |
| **26-3** | Asersi uji browser U4 dipetakan ulang ke W1/M4, W2a/M5, dan W3/M10 | Asersi keamanan tidak boleh dilemahkan atau dihapus. Setiap asersi dipetakan ke pengujian pengganti beserta bukti. Perapian helper boleh menunggu W2b/M12a. Matriks keamanan server (endpoint × persona × tenant) mulai M3 |
| **26-4** | Roadmap R2 + Errata Final menjadi **kerangka milestone kerja M0–M13**, bukan persetujuan menyeluruh atas isinya | Keputusan Owner yang sudah disahkan dan koreksi berikutnya mengungguli teks R2: OD-33 (M8, M10), 26-2 (M4/M5), aturan media (M9), auth (M3), serta seluruh catatan Errata. OD-02 tetap teknis-pending sampai S3-server, S4, dan S3 perangkat PASS |
| **26-5** | W3 boleh dikembangkan paralel dengan M9 dan dinilai pada M10 | Kontrak API harus stabil dan disetujui sebelum integrasi. Tanpa mock API, mode demo, atau data produksi palsu. Fixture hanya di test/staging |

**Batas scope M12b:** hanya galeri render 3D proyek dan foto laporan harian Mandor dalam batas OD-07. Pengelolaan kontrak, blueprint, atau dokumen administrasi membutuhkan keputusan Owner baru.

## 3. Dependensi backend dan mobile setelah keputusan ini

| Bagian | Menunggu | Hubungan dengan mobile |
|---|---|---|
| W1 (M4) | M3, M1b | Jalur menuju W2a |
| W2a (M5) | M4 | **Memblokir M7** (mobile baca proyek dan tugas) |
| W2b (M12a) | M5; metrik laporan setelah M10 | Tidak memblokir |
| W3 (M10) | M9, OD-04, OD-09 | Jalur kritis; M11 menunggu M10 |
| U6-Landing, Gantt sederhana (M12a) | M3 (Landing), M5 | Tidak memblokir |
| M12b | M10, OD-11, U5-O6 | Memakai foto laporan dari mobile |

Rantai mobile: M6a → M6b (butuh M3, M1b) → M7 (butuh M5) → M8 → M9 (butuh M9s) → M10 (butuh W3) → M11.

## 4. Persetujuan Owner

- [x] 26-1 disetujui
- [x] 26-2 disetujui
- [x] 26-3 disetujui
- [x] 26-4 disetujui
- [x] 26-5 disetujui
- [ ] Disetujui dengan perubahan (catat): ____________________

Nama/otorisasi Owner: Owner (persetujuan tertulis di percakapan, keputusan I-5)

Tanggal: 2026-11-29
