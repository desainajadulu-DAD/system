# Daftar Task Sistem DAD

Turunan dari `docs/PRD.md` dan `docs/FITUR.md` versi 1.0 (6 Desember 2026).

## Cara memakai

1. Kerjakan **satu task per sesi**, berurutan, mulai TASK-001. Jangan mulai task yang ketergantungannya belum di-merge.
2. Di awal sesi, ketik:
   ```text
   Kerjakan TASK-XXX dengan skill kerja-bertahap.
   ```
   Perintah ini sudah mencakup pemeriksaan awal (`scripts/cek-sesi.sh`), peta skill per tahap, membaca hanya bagian PRD yang dirujuk, dan pola laporan (N76).
3. Setelah pull request di-merge, centang task di tabel urutan di bawah, lalu jalankan `/clear`.
4. Task bertanda **[menunggu keputusan X]** tidak dikerjakan sebelum butir X diputuskan di `docs/keputusan-terbuka.md`. Lewati ke task berikutnya yang tidak tertahan.
5. **Alur per fitur: Frontend → Backend → Testing → Deploy** (keputusan Owner 7 Desember 2026). Baca `docs/alur-pengembangan.md`. Kolom **Tahap** di tabel urutan menunjukkan tahap setiap task. Task berlabel Campuran dikerjakan dengan urutan yang sama di dalam task.
6. TASK-001 sampai TASK-004 adalah **fondasi kualitas** (lingkungan, skill, pemeriksa kode, kerangka tes, GitHub Actions). Tidak ada task fitur sebelum keempatnya di-merge.
7. Bila task terasa terlalu besar untuk satu sesi, pecah menjadi TASK-XXXa, TASK-XXXb di berkas ini lewat pull request terpisah sebelum mengerjakannya.

## Kriteria baku

Setiap task menyertakan satu atau lebih blok ini di kriteria selesainya.

**KB-S (server):**
- [ ] Tes ditulis dulu dan gagal, lalu lulus setelah kode dibuat
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm audit --audit-level=high` lulus
- [ ] Jalur gagal (hak akses, validasi, aturan bisnis) punya tes
- [ ] Pesan galat dan teks berbahasa Indonesia; tidak ada angka bisnis ditulis mati

**KB-D (basis data):**
- [ ] Migrasi `up` dan `down` berjalan bersih di basis data kosong dan basis data berisi data uji
- [ ] Nama tabel dan kolom sesuai PRD 6.1; uang `BIGINT _rp`; persentase `INTEGER _bp`; status dengan `CHECK`
- [ ] Indeks untuk kolom yang dipakai mencari, menyaring, dan foreign key

**KB-A (Android):**
- [ ] `./gradlew ktlintCheck detekt testDebugUnitTest` lulus
- [ ] Tes ViewModel untuk keadaan memuat, berhasil, kosong, dan galat
- [ ] Teks dari `strings.xml` berbahasa Indonesia; uang memakai `Long`

**KB-L (layar, Android maupun web):**
- [ ] 8 keadaan komponen yang relevan dibuat (`docs/desain/komponen-dan-navigasi.md` bagian 1)
- [ ] 7 uji navigasi kembali lulus (bagian 3.3 dokumen yang sama); tes UI Compose atau Playwright untuk alur utama
- [ ] Warna, huruf, dan animasi sesuai `docs/desain/` dan sistem desain hasil TASK-005
- [ ] Diuji manual di HP asli dan tablet (Android) atau Chrome (web); tangkapan layar di pull request

**KB-F (tahap frontend):**
- [ ] Kontrak API modul ditulis atau diperbarui di `server/src/kontrak/`, data contoh lolos validasi skema
- [ ] Layar memakai data contoh lewat repositori palsu; bentuk data sama persis dengan kontrak
- [ ] Tangkapan layar HP dan tablet di pull request; Owner menyetujui tampilan sebelum backend dimulai
- [ ] Label `tahap:frontend`

**KB-K (tahap backend yang menyambungkan layar):**
- [ ] API memenuhi kontrak tanpa mengubah bentuknya (atau perubahan kontrak dijelaskan dan layar ikut diperbarui)
- [ ] Layar beralih dari data contoh ke API; repositori palsu tetap dipakai untuk tes
- [ ] Tes kontrak lulus; label `tahap:backend`

**KB-G (semua task):**
- [ ] GitHub Actions hijau di pull request
- [ ] Pull request berbahasa Indonesia menyebut kode task dan kode kebutuhan PRD

## Urutan kerja per fitur

**Jalur cepat POS (keputusan Owner 10 Desember 2026):** aplikasi Android dan kasir (POS) didahulukan. Urutan 13–32 hanya memuat task yang dibutuhkan kasir agar bisa dipakai di toko: layar kasir, katalog, struk, layar harga, login dan hak akses server, jejak audit, katalog dan harga server, kasir server, pelanggan dan catatan pesanan di kasir, antrean siap diambil, batal transaksi, laporan harian, testing, lalu deploy. Pelunasan pesanan proyek di kasir (TASK-118) menyusul setelah pencatatan pembayaran (TASK-036). Penawaran, pesanan proyek, desain, dan produksi menyusul sesudahnya.

Kerjakan dari atas ke bawah. Kolom **Tahap** mengikuti `docs/alur-pengembangan.md`: Frontend (layar dengan data contoh, disetujui Owner) → Backend (API dan basis data, sambungkan layar) → Testing → Deploy (staging, lalu produksi dengan persetujuan Owner). Campuran berarti kedua tahap dalam satu task, tetap berurutan frontend lalu backend.

| No | Task | Judul | Fitur | Tahap | Status |
|---|---|---|---|---|---|
| 1 | TASK-001 | Siapkan PC dan pasang semua skill | G0 · Fondasi | Fondasi | [x] |
| 2 | TASK-002 | Fondasi server Next.js | G0 · Fondasi | Fondasi | [x] |
| 3 | TASK-003 | Fondasi Android dua aplikasi | G0 · Fondasi | Fondasi | [x] |
| 4 | TASK-004 | GitHub Actions gerbang kualitas | G0 · Fondasi | Fondasi | [x] |
| 5 | TASK-009 | Kontrak API dan data contoh | G0 · Fondasi | Fondasi | [x] |
| 6 | TASK-005 | Sistem desain sekali jalan | G0 · Fondasi | Fondasi | [x] |
| 7 | TASK-006 | Komponen dasar Android | G0 · Fondasi | Fondasi | [x] |
| 8 | TASK-007 | Kerangka navigasi Android dan aturan kembali | G0 · Fondasi | Fondasi | [x] |
| 9 | TASK-008 | Kerangka web manajemen | G0 · Fondasi | Fondasi | [x] |
| 10 | TASK-017 | Login, PIN, dan sidik jari Android | G1 · Akun dan keamanan | Frontend | [x] Digabung (PR #13); tampilan I11 di PR #14 |
| 11 | TASK-018 | Layar pengguna, pengaturan, persetujuan (web) | G1 · Akun dan keamanan | Frontend | [x] PR #15 digabung |
| 12 | TASK-010 | Skema akun, peran, sesi | G1 · Akun dan keamanan | Backend | [x] PR #16 disetujui Owner dan digabung |
| 13 | TASK-071a | Layar kasir Android: buka kasir, produk, keranjang, bayar | Jalur cepat POS · G4 · Kasir | Frontend | [ ] tampilan disetujui Owner 10 Des 2026 (PR #26); uji HP asli dan tablet menyusul |
| 14 | TASK-071b | Layar kasir Android: kontrak API, draf Room, tutup kasir, indikator | Jalur cepat POS · G4 · Kasir | Frontend | [ ] tampilan disetujui Owner 10 Des 2026 (PR #26); uji HP asli dan tablet menyusul |
| 15 | TASK-022 | Layar katalog dan kalkulator Android | Jalur cepat POS · G1 · Katalog dan harga | Frontend | [ ] menunggu tinjauan Owner (data contoh, tersambung API) |
| 16 | TASK-072 | Cetak struk Bluetooth | Jalur cepat POS · G4 · Kasir | Frontend | [ ] menunggu tinjauan Owner dan uji di printer toko |
| 17 | TASK-023 | Layar master produk dan harga (web) | Jalur cepat POS · G1 · Katalog dan harga | Frontend | [x] frontend DEMO disetujui Owner 13 Desember 2026 (N30); backend di TASK-019 sampai TASK-021 |
| 18 | TASK-011 | Login, sesi, kunci gagal login, blokir jarak jauh | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [x] |
| 19 | TASK-012 | Verifikasi dua langkah | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [x] |
| 20 | TASK-013 | Pemeriksa hak akses per endpoint | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [x] |
| 21 | TASK-014 | Jejak audit append-only | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [ ] menunggu tinjauan Owner |
| 22 | TASK-019 | Master satuan dan konversi | Jalur cepat POS · G1 · Katalog dan harga | Backend | [x] |
| 23 | TASK-020 | Master produk dan data awal P01–W06 | Jalur cepat POS · G1 · Katalog dan harga | Backend | [x] |
| 24 | TASK-021 | Daftar harga dan kalkulator harga | Jalur cepat POS · G1 · Katalog dan harga | Backend | [x] layar web tersambung untuk sumber `api`; halaman masuk web selesai di TASK-143 |
| 25 | TASK-070 | Kasir (server) | Jalur cepat POS · G4 · Kasir | Backend | [x] langkah 4 menunggu G6, G7 |
| 26 | TASK-114 | Pelanggan di kasir: nama dan nomor WhatsApp atau "Pelanggan umum" | Jalur cepat POS · G4 · Kasir | Campuran | [x] |
| 27 | TASK-115 | Catatan pesanan kasir: teks stempel, foto, dan file desain | Jalur cepat POS · G4 · Kasir | Campuran | [x] catatan teks dan wajib catatan; foto dan lampiran dipindah ke TASK-115b (N41) |
| 27b | TASK-115b | Foto dan lampiran pesanan kasir | Jalur cepat POS · G4 · Kasir | Campuran | [ ] menunggu TASK-050 |
| 28 | TASK-116 | Antrean pesanan kasir dan status siap diambil | Jalur cepat POS · G4 · Kasir | Campuran | [x] menunggu tinjauan Owner dan uji HP asli |
| 29 | TASK-117 | Batal (void) transaksi kasir dengan alasan dan persetujuan | Jalur cepat POS · G4 · Kasir | Campuran | [x] menunggu tinjauan Owner dan uji HP asli |
| 30 | TASK-119 | Laporan harian kasir untuk Owner | Jalur cepat POS · G4 · Kasir | Campuran | [x] menunggu tinjauan Owner dan uji HP asli |
| 31 | TASK-070a | Testing jalur cepat POS | Jalur cepat POS | Testing | [x] tes otomatis lulus; uji manual HP asli, tablet, dan printer menunggu Owner (`docs/uji/uat-jalur-cepat-pos.md`) |
| 32 | TASK-082 | Server staging, produksi, dan deploy otomatis | Jalur cepat POS · G4 · Server, cadangan, rilis | Deploy | [ ] menunggu D2 |
| 33 | TASK-083 | Rilis APK internal | Jalur cepat POS · G4 · Server, cadangan, rilis | Deploy | [ ] |
| 34 | TASK-015 | Pengaturan sistem dengan riwayat | G1 · Akun dan keamanan | Backend | [ ] menunggu tinjauan Owner |
| 35 | TASK-016 | Antrean persetujuan | G1 · Akun dan keamanan | Backend | [x] menunggu tinjauan Owner (N45 a, c, e) |
| 36 | TASK-025a | Layar pelanggan web | G1 · Pelanggan | Frontend | [x] frontend DEMO disetujui Owner 13 Desember 2026 (N33); backend di TASK-024 |
| 37 | TASK-025b | Layar pelanggan Android | G1 · Pelanggan | Frontend | [ ] menunggu tinjauan Owner (data contoh, tersambung API) |
| 38 | TASK-024 | Data pelanggan (server) | G1 · Pelanggan | Backend | [ ] menunggu tinjauan Owner (N34 sudah diputuskan) |
| 39 | TASK-029 | Testing gelombang G1 | G1 · Uji dan deploy G1 | Testing | [x] tes otomatis lulus, siap deploy; uji manual HP dan tablet menunggu Owner (`docs/uji/uat-g1.md`) |
| 40 | TASK-039 | Layar inquiry dan penawaran Android | G2 · Penawaran | Frontend | [x] menunggu persetujuan desain Owner |
| 41 | TASK-030 | Inquiry dan survei lokasi | G2 · Penawaran | Backend | [x] buat, ubah, tugaskan survei; hasil ukur dan foto ditunda (N48) |
| 42 | TASK-031 | Penawaran berversi, diskon, termin | G2 · Penawaran | Backend | [x] server, versi, diskon, termin, terjadwal (N49) |
| 43 | TASK-032 | PDF dokumen berkop | G2 · Penawaran | Backend | [x] PDF penawaran berkop, kanal di pengaturan (N50) |
| 44 | TASK-033 | Tautan pelanggan dan persetujuan penawaran | G2 · Penawaran | Backend | [x] |
| 45 | TASK-040 | Layar pesanan Android | G2 · Pesanan | Frontend | [x] menunggu persetujuan desain Owner (N52) |
| 46 | TASK-034 | Pesanan dua jalur dan mesin status | G2 · Pesanan | Backend | [x] (N53) |
| 47 | TASK-041 | Layar pembayaran dan verifikasi Android | G2 · Pembayaran | Frontend | [x] menunggu persetujuan desain Owner (N55) |
| 48 | TASK-042a | Layar penawaran dan pesanan (web) | G2 · Pembayaran | Frontend | [x] (N54) |
| 48b | TASK-042b | Layar pembayaran dan verifikasi (web) | G2 · Pembayaran | Frontend | [x] menunggu persetujuan desain Owner (N57) |
| 48c | TASK-042c | Formulir inquiry dan penawaran (web) | G2 · Pembayaran | Frontend | [x] (N56) |
| 49 | TASK-035 | Penomoran dokumen dan invoice | G2 · Pembayaran | Backend | [x] invoice per termin, DP otomatis, void lewat persetujuan (N58) |
| 50 | TASK-036 | Pencatatan pembayaran dan alokasi | G2 · Pembayaran | Backend | [x] |
| 51 | TASK-118 | Terima pelunasan pesanan proyek di kasir | G2 · Pembayaran | Campuran | [x] |
| 52 | TASK-037 | Verifikasi pembayaran dua orang | G2 · Pembayaran | Backend | [x] |
| 53 | TASK-038 | Pembalik, nota kredit, refund | G2 · Pembayaran | Backend | [x] |
| 54 | TASK-043 | Perubahan order dan pembatalan | G2 · Perubahan dan pembatalan | Campuran | [x] menunggu tinjauan Owner |
| 55 | TASK-049 | Testing gelombang G2 | G2 · Uji dan deploy G2 | Testing | [x] tes otomatis lulus, siap deploy; uji manual HP dan tablet menunggu Owner (`docs/uji/uat-g2.md`) |
| 55a | TASK-049a | Id penawaran di respons API (temuan T-G2-01) | G2 · Uji dan deploy G2 | Backend | [x] |
| 56 | TASK-055 | Layar desain Android | G3 · Desain | Frontend | [x] menunggu persetujuan desain Owner (N63) |
| 57 | TASK-050 | Penyimpanan berkas dan unggah file pelanggan | G3 · Desain | Backend | [x] menunggu angka batas unggah dari Owner (N69) |
| 58 | TASK-051 | Desain berversi dan jatah revisi | G3 · Desain | Backend | [x] |
| 59 | TASK-056 | Layar SPK dan antrean Android | G3 · Produksi | Frontend | [x] menunggu persetujuan desain Owner (N64) |
| 60 | TASK-052 | SPK dan antrean produksi (server) | G3 · Produksi | Backend | [x] server selesai; sambungan Android ke API menyusul (N70) |
| 61 | TASK-057 | Layar QC dan serah terima Android | G3 · QC dan serah terima | Frontend | [x] menunggu persetujuan desain Owner (N66) |
| 62 | TASK-053 | QC (server) | G3 · QC dan serah terima | Backend | [x] |
| 63 | TASK-054 | Serah terima dan instalasi (server) | G3 · QC dan serah terima | Backend | [x] |
| 64 | TASK-058 | Tautan status lengkap | G3 · Tautan status dan komunikasi | Campuran | [ ] frontend DEMO disetujui Owner 11 Desember 2026; backend inti selesai di TASK-058b; sisa: halaman status dan lacak lepas dari layout toko online agar bisa dibuka sebelum toko buka (N73 h, perlu Stitch), tombol keputusan desain, unduh invoice dan kuitansi, ajukan komplain, ulasan Google, testimoni, izin portofolio, ikon media sosial |
| 64a | TASK-058b | Tautan status dari basis data (server) | G3 · Tautan status dan komunikasi | Backend | [x] (N73) |
| 65 | TASK-059 | WhatsApp satu ketuk | G3 · Tautan status dan komunikasi | Campuran | [ ] |
| 66 | TASK-060 | Notifikasi internal dan push | G3 · Tautan status dan komunikasi | Campuran | [ ] |
| 67 | TASK-061 | Komplain dan garansi | G3 · Komplain, tutup pesanan, web | Campuran | [ ] |
| 68 | TASK-062 | Checklist tutup pesanan | G3 · Komplain, tutup pesanan, web | Backend | [ ] |
| 69 | TASK-063 | Layar alur kerja (web) | G3 · Komplain, tutup pesanan, web | Frontend | [ ] |
| 70 | TASK-069 | Testing gelombang G3 | G3 · Uji dan deploy G3 | Testing | [ ] |
| 71 | TASK-074 | Layar absensi Android | G4 · Absensi dan SOP | Frontend | [ ] UI DEMO di PR #98, menunggu uji perangkat dan tinjauan Owner |
| 72 | TASK-073 | Absensi (server) | G4 · Absensi dan SOP | Backend | [ ] |
| 73 | TASK-075 | Izin, cuti, lembur, koreksi, rekap | G4 · Absensi dan SOP | Campuran | [ ] |
| 74 | TASK-076 | Checklist SOP harian | G4 · Absensi dan SOP | Campuran | [ ] |
| 75 | TASK-077 | Ringkasan Owner dan laporan | G4 · Laporan | Campuran | [ ] |
| 76 | TASK-078 | Ekspor laporan dan uji rekonsiliasi | G4 · Laporan | Testing | [ ] |
| 77 | TASK-079 | Animasi wajib | G4 · Animasi | Frontend | [ ] |
| 78 | TASK-080 | Intro logo | G4 · Animasi | Frontend | [ ] menunggu H1 |
| 79 | TASK-081 | Cadangan harian dan uji pemulihan | G4 · Server, cadangan, rilis | Deploy | [ ] menunggu N5 |
| 80 | TASK-084 | UAT dan go-live | G4 · UAT dan go-live | Testing | [ ] |
| 81 | TASK-102 | Layar gaji dan stok Android dan web | G5 · Layar G5 | Frontend | [ ] |
| 82 | TASK-090 | Data karyawan dan pengaturan gaji | G5 · Gaji | Backend | [ ] |
| 83 | TASK-091 | Hitung gaji dan peringatan | G5 · Gaji | Backend | [ ] menunggu N4 |
| 84 | TASK-092 | Periode gaji dan persetujuan | G5 · Gaji | Backend | [ ] |
| 85 | TASK-093 | Slip gaji PDF | G5 · Gaji | Backend | [ ] |
| 86 | TASK-094 | Master pendukung | G5 · Stok dan biaya | Backend | [ ] |
| 87 | TASK-095 | Mutasi dan saldo stok | G5 · Stok dan biaya | Backend | [ ] |
| 88 | TASK-096 | Pembelian dan penerimaan barang | G5 · Stok dan biaya | Backend | [ ] |
| 89 | TASK-097 | Stok opname | G5 · Stok dan biaya | Backend | [ ] |
| 90 | TASK-098 | BOM, HPP, laba per pesanan | G5 · Stok dan biaya | Backend | [ ] |
| 91 | TASK-099 | Pengeluaran dan kas kecil | G5 · Stok dan biaya | Backend | [ ] |
| 92 | TASK-100 | Impor data awal | G5 · Data dan pemasaran | Backend | [ ] menunggu M1 |
| 93 | TASK-101 | Arsip desain dan laporan pemasaran | G5 · Data dan pemasaran | Campuran | [ ] |
| 94 | TASK-109 | Testing gelombang G5 | G5 · Uji dan deploy G5 | Testing | [ ] |
| 95 | TASK-110 | API katalog publik dan kalkulator situs | G6 · Situs, kanal, member, lanjutan | Backend | [ ] |
| 96 | TASK-111 | Kanal digital | G6 · Situs, kanal, member, lanjutan | Campuran | [ ] |
| 97 | TASK-112 | Aplikasi member | G6 · Situs, kanal, member, lanjutan | Campuran | [ ] menunggu D5 |
| 98 | TASK-113 | Fitur lanjutan | G6 · Situs, kanal, member, lanjutan | Campuran | [ ] |
| 99 | TASK-120 | Pindai QR nomor pesanan di kasir | G4 · Kasir | Campuran | [ ] |
| 100 | TASK-121 | Widget layar depan: omzet hari ini untuk Owner | G4 · Laporan | Campuran | [ ] |
| 101 | TASK-122 | Target bulanan dan perbandingan bulan lalu | G4 · Laporan | Campuran | [ ] |
| 102 | TASK-130 | Toko online pelanggan: beranda, katalog, detail, minta penawaran, keranjang, checkout, status bayar (data contoh DEMO) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 10 Des 2026 (PR #32); uji HP asli dan tablet menyusul |
| 103 | TASK-131 | Toko online: persetujuan penawaran, akun member, poin, Bantuan/FAQ (data contoh) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 11 Des 2026 (PR #32); uji HP asli dan tablet menyusul |
| 104 | TASK-132 | Panel staf toko: pesanan online, verifikasi pembayaran, kasus khusus, rekonsiliasi, checklist konfigurasi (web) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 11 Des 2026 (PR #32); uji HP asli dan tablet menyusul |
| 105 | TASK-133 | Panel member dan CRM: wizard aturan, profil, segmen, persetujuan, draf kampanye, funnel (web) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 11 Des 2026 (PR #32 digabung); uji HP asli dan tablet menyusul |
| 106 | TASK-134 | Katalog toko dan pengaturan toko (server) | G7 · Toko online | Frontend → Backend | [x] frontend disetujui Owner 13 Des 2026; [x] backend (unggah foto dan QRIS menunggu TASK-050) |
| 107 | TASK-135 | Checkout online, unggah bukti, verifikasi, kasus khusus (server) | G7 · Toko online | Backend | [ ] |
| 108 | TASK-136 | Akun pelanggan dan persetujuan komunikasi (server) | G7 · Toko online | Backend | [ ] menunggu D5 |
| 109 | TASK-137 | Buku poin dan tier idempotent (server) | G7 · Toko online | Backend | [ ] menunggu T13 |
| 110 | TASK-138 | CRM: segmen, preferensi, draf kampanye, notifikasi akun, adapter kanal (server) | G7 · Toko online | Backend | [ ] menunggu T7, T9 |
| 111 | TASK-139 | Kiriman ke antrean kasir dan adapter POS eksternal idempotent (server) | G7 · Toko online | Backend | [ ] menunggu T8 |
| 112 | TASK-140 | Testing toko online: 10 kriteria penerimaan | G7 · Toko online | Testing | [ ] |
| 114 | TASK-142 | Bukti bayar lewat WhatsApp dan pencatatan oleh staf | G7 · Toko online | Frontend | [x] disetujui Owner 11 Desember 2026; backend bersama TASK-135 dan TASK-050 |
| 115 | TASK-143 | Halaman masuk web manajemen | G1 · Akun dan keamanan | Frontend → Backend | [x] frontend disetujui Owner 13 Des 2026; [x] backend |
| 113 | TASK-141 | Deploy toko: staging DEMO, produksi dengan izin Owner | G7 · Toko online | Deploy | [ ] D2 dan T2 diputuskan; menunggu G1 dan VPS |

---

## G0 Fondasi

### TASK-001: Siapkan PC dan pasang semua skill
Fitur: F-001
Tujuan: Memastikan PC siap dan semua skill MVP terpasang sebelum kode pertama ditulis.
Skill: Kerja Bertahap, Superpowers
Berkas/area: `scripts/pasang-skill.ps1`, `scripts/pasang-skill.sh`, `docs/lingkungan.md` (baru)
Langkah:
1. Periksa semua alat di PRD 9.1 dengan perintah cek di tabel itu; catat versinya di `docs/lingkungan.md`.
2. Jalankan skrip `scripts/pasang-skill.ps1` (Windows) untuk memasang 4 plugin dan memeriksa 15 skill yang sudah disertakan di repositori.
3. Tutup dan buka ulang Claude Code; pastikan `/plugin` menampilkan 4 plugin dan semua skill di `docs/skill-pengembangan.md` terbaca (`/plugin` dan folder `.claude/skills/`).
4. Catat versi Android setiap HP tim dan tablet di `docs/lingkungan.md`; bila ada yang di bawah Android 8.0, laporkan ke Owner sebelum TASK-003.
5. Aktifkan perlindungan cabang `main` di GitHub (wajib pull request dan pemeriksaan hijau); bila belum bisa dari CLI, tulis langkahnya untuk Owner.
Kriteria selesai:
- [ ] Semua alat di PRD 9.1 lulus cek dan tercatat versinya
- [ ] Semua skill terpasang dan terbaca setelah Claude Code dibuka ulang
- [ ] Daftar versi Android perangkat tim tercatat
- [ ] KB-G
Bergantung pada: —

### TASK-002: Fondasi server Next.js
Fitur: F-002
Tujuan: Kerangka server yang sudah punya pemeriksa kode, tes, dan basis data lokal sebelum ada fitur.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, DAD Postgres, Postgres Best Practices, Database Migrations
Berkas/area: `server/`, `docker-compose.yml`, `.env.example`
Langkah:
1. Buat aplikasi Next.js (App Router, TypeScript `strict`) di `server/` dengan struktur PRD 8.3.
2. Pasang ESLint (aturan ketat, larang `any`), Vitest, Zod, Kysely dengan migrator `up`/`down`.
3. `docker-compose.yml` untuk PostgreSQL lokal dan basis data tes terpisah.
4. Buat fungsi bantu: format galat seragam (PRD 8.4), pembungkus transaksi, dan konfigurasi dari variabel lingkungan yang divalidasi Zod.
5. Endpoint `GET /api/v1/kesehatan` yang memeriksa koneksi basis data.
6. Skrip npm: `lint`, `typecheck`, `test`, `db:migrasi`, `db:mundur`.
Kriteria selesai:
- [ ] `GET /api/v1/kesehatan` mengembalikan status basis data; tes integrasi lulus dengan PostgreSQL asli
- [ ] Migrasi contoh maju dan mundur berjalan
- [ ] Contoh respons galat sesuai format PRD 8.4 dengan pesan bahasa Indonesia
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-001

### TASK-003: Fondasi Android dua aplikasi
Fitur: F-003
Tujuan: Proyek Android multi-modul dengan pemeriksa kode dan tes sebelum ada layar fitur.
Skill: Kerja Bertahap, Superpowers, Material 3, Android Skills
Berkas/area: `android/app-internal`, `android/app-member`, `android/core/*`
Langkah:
1. Buat proyek Gradle (Kotlin DSL, version catalog) dengan modul `app-internal`, `app-member`, `core:desain`, `core:jaringan`, `core:data`, `core:umum`.
2. Pasang Compose, Material 3, Hilt, Navigation Compose, kotlinx.serialization, klien HTTP, Room, WorkManager, DataStore.
3. Pasang ktlint dan detekt dengan konfigurasi ketat; JUnit dan tes UI Compose (dengan Robolectric agar bisa jalan di CI).
4. `minSdk` sesuai hasil TASK-001 (bawaan 26); `strings.xml` bahasa Indonesia; locale `id-ID` untuk format angka dan tanggal.
5. Fungsi bantu format rupiah (`Long` → `Rp1.250.000`) dan tanggal WIB beserta tesnya.
Kriteria selesai:
- [ ] Kedua aplikasi terpasang di emulator dan HP asli dengan layar sambutan berbahasa Indonesia
- [ ] Tes format rupiah dan tanggal lulus
- [ ] KB-A, KB-G
Bergantung pada: TASK-001

### TASK-004: GitHub Actions gerbang kualitas
Fitur: F-004
Tujuan: Setiap pull request otomatis menjalankan semua gerbang kualitas.
Skill: Kerja Bertahap, Superpowers, ci-cd-and-automation
Berkas/area: `.github/workflows/server.yml`, `.github/workflows/android.yml`
Langkah:
1. Alur server: instal, lint, typecheck, migrasi maju dan mundur ke PostgreSQL layanan CI, tes, `npm audit --audit-level=high`.
2. Alur Android: ktlint, detekt, tes unit, tes UI Compose (Robolectric), build APK debug.
3. Jalankan hanya bila berkas di folder terkait berubah; simpan cache dependensi.
4. Buat pull request contoh yang sengaja melanggar lint untuk membuktikan alur gagal, lalu perbaiki.
Kriteria selesai:
- [ ] Pelanggaran lint dan tes gagal membuat pemeriksaan merah
- [ ] Pull request bersih menjadi hijau
- [ ] KB-G
Bergantung pada: TASK-002, TASK-003

### TASK-009: Kontrak API dan data contoh
Fitur: F-002, F-003
Tujuan: Menyiapkan pola kontrak API agar setiap fitur bisa dibangun frontend dulu dengan data contoh (`docs/alur-pengembangan.md`).
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills
Berkas/area: `server/src/kontrak/`, `android/core/data/contoh/`, `server/src/contoh/`
Langkah:
1. Folder `server/src/kontrak/<modul>/` berisi skema Zod permintaan dan respons, kode galat, dan berkas data contoh JSON.
2. Skrip yang mengekspor kontrak menjadi OpenAPI dan menyalin data contoh ke `android/core/data/contoh/`.
3. Pola repositori palsu di Android (`Fake...Repository`) dan penyedia data contoh di web, dipilih lewat konfigurasi.
4. Tes kontrak: data contoh wajib lolos validasi skema; contoh modul `kesehatan`.
Kriteria selesai:
- [ ] Data contoh yang tidak sesuai skema membuat tes gagal
- [ ] Android dan web bisa beralih antara data contoh dan API lewat konfigurasi
- [ ] KB-S, KB-A, KB-G
Bergantung pada: TASK-004

### TASK-005: Sistem desain sekali jalan
Fitur: F-005
Tujuan: Menghasilkan sistem desain resmi DAD satu kali dan menerapkannya sebagai tema Android dan web.
Skill: Kerja Bertahap, UI UX Pro Max, Material 3, Vercel React Best Practices
Berkas/area: `docs/desain/sistem-desain.md` (baru), `android/core/desain`, `server/src/gaya/`
Langkah:
1. Jalankan UI UX Pro Max **sekali** dengan masukan `docs/desain/arah-visual.md`, `docs/desain/komponen-dan-navigasi.md`, dan `docs/brand/`. Palet, aturan kontras, dan huruf di dokumen itu tidak boleh diganti.
2. Simpan hasil di `docs/desain/sistem-desain.md`: token warna (terang dan gelap), tipografi Plus Jakarta Sans dengan angka tabular, jarak, sudut, bayangan, efek kaca, durasi animasi.
3. Terapkan sebagai tema Material 3 di `core:desain` dan sebagai variabel CSS di web.
4. Tes kontras otomatis untuk setiap pasangan warna tulisan dan latar yang dipakai (minimal 4,5:1).
Kriteria selesai:
- [ ] `docs/desain/sistem-desain.md` tersimpan; sesi berikutnya cukup membaca berkas ini
- [ ] Tema Android dan web memakai token yang sama nilainya
- [ ] Tes kontras lulus; teal dan oranye tidak dipakai sebagai latar tulisan putih
- [ ] KB-A, KB-S, KB-G
Bergantung pada: TASK-009

### TASK-006: Komponen dasar Android
Fitur: F-006
Tujuan: Komponen yang dipakai ulang di semua layar, lengkap dengan 8 keadaan.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/core/desain/komponen/`
Langkah:
1. Buat komponen dasar dari katalog `docs/desain/komponen-dan-navigasi.md` bagian 2.1–2.4: tombol, kolom isian (termasuk isian rupiah), kartu, chip status pesanan dengan 12 warna, daftar, kerangka memuat, keadaan kosong, keadaan galat, snackbar dengan Batalkan, dialog, bottom sheet.
2. Setiap komponen punya pratinjau (preview) untuk setiap keadaannya.
3. Area sentuh 48 dp dan label pembaca layar.
Kriteria selesai:
- [x] Setiap komponen punya 8 keadaan yang relevan dan tes UI-nya
- [x] Chip status menampilkan warna sesuai PRD 5.2
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus; uji di HP asli dan tablet serta tinjauan Owner belum)
Bergantung pada: TASK-005

### TASK-007: Kerangka navigasi Android dan aturan kembali
Fitur: F-006
Tujuan: Navigasi aplikasi internal yang mematuhi semua aturan tombol kembali.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/app-internal/navigasi/`
Langkah:
1. Menu bawah per peran (Beranda, Pesanan, Kasir, Produksi, Lainnya; isi menyesuaikan peran) dan rel navigasi untuk tablet.
2. Riwayat per menu bawah, pemulihan posisi gulir dan saringan, dialog "Buang perubahan?", tekan dua kali untuk keluar di Beranda.
3. Tautan dalam (deep link) dari notifikasi membuka layar dengan induk logis.
4. Keadaan bertahan saat layar diputar atau aplikasi dimatikan sistem.
Kriteria selesai:
- [x] Ketujuh uji navigasi `komponen-dan-navigasi.md` bagian 3.3 punya tes UI dan lulus (enam uji Android di `app-internal/src/test/.../navigasi/`; uji web dicakup tes Playwright TASK-008)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus; uji di HP asli dan tablet, tinjauan Owner, dan keputusan N8 belum)
Bergantung pada: TASK-006

### TASK-008: Kerangka web manajemen
Fitur: F-006, F-078
Tujuan: Tata letak web manajemen dengan komponen dasar dan URL per layar.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/`, `server/src/komponen/`
Langkah:
1. Tata letak dengan bilah samping per peran, header, dan area konten; responsif untuk layar komputer.
2. Komponen dasar web setara TASK-006 dengan 8 keadaan.
3. Setiap layar punya URL; saringan dan halaman tabel disimpan di URL agar tombol kembali dan muat ulang bekerja.
4. Tes Playwright untuk navigasi kembali dan muat ulang.
Kriteria selesai:
- [x] Tombol kembali dan muat ulang browser mempertahankan layar dan saringan (26 tes Playwright lulus)
- [ ] KB-S, KB-L, KB-G (ESLint, tsc, 137 tes unit, dan `npm audit` lulus; tinjauan Owner dan keputusan N7 belum)
Bergantung pada: TASK-005

---

## G1 Inti data

### TASK-010: Skema akun, peran, sesi
Fitur: F-010, F-013
Tujuan: Tabel akses sebagai dasar semua modul.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/db/migrasi/`, `server/src/modul/akses/`
Langkah:
1. Migrasi `pengguna`, `peran`, `hak_akses`, `peran_pengguna`, `sesi`, `perangkat` (PRD 6.2) dengan `UNIQUE` nomor HP.
2. Data awal 8 peran dari PRD bagian 2 dan matriks hak akses awal per modul.
3. Akun awal Owner dibuat lewat skrip satu kali dengan kata sandi dari variabel lingkungan.
Kriteria selesai:
- [x] Nomor HP ganda ditolak basis data (juga bila ditulis `+628…` atau `628…`)
- [x] Akun tidak bisa dihapus bila punya riwayat (hanya dinonaktifkan); kontrak `pengguna` lebih ketat: akun tidak pernah dihapus
- [x] KB-S, KB-D, KB-G (ESLint, tsc, 534 tes dengan PostgreSQL asli, migrasi maju-mundur, dan `npm audit` lulus; GitHub Actions hijau di PR #16; disetujui Owner, keputusan N18 diputuskan 8 Desember 2026)
Bergantung pada: TASK-018

### TASK-011: Login, sesi, kunci gagal login, blokir jarak jauh
Fitur: F-010, F-012
Tujuan: Masuk aman dengan sesi yang bisa dicabut.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices
Berkas/area: `server/src/modul/akses/`, `/api/v1/sesi`
Langkah:
1. Login nomor HP dan kata sandi (Argon2id); token sesi acak disimpan sebagai hash; cookie `httpOnly` untuk web dan header untuk Android.
2. Lima kali gagal berturut-turut mengunci 15 menit; tercatat di jejak audit (gunakan pencatat sementara bila TASK-014 belum ada, lalu sambungkan).
3. Owner memblokir akun dan mencabut semua sesinya.
Kriteria selesai:
- [ ] Sesi yang dicabut ditolak pada permintaan berikutnya (AKS-04)
- [ ] Penguncian setelah 5 kali gagal teruji (AKS-06)
- [ ] KB-S, KB-G
Bergantung pada: TASK-010

### TASK-012: Verifikasi dua langkah
Fitur: F-011
Tujuan: TOTP wajib untuk Owner dan Manager.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/modul/akses/`
Langkah:
1. Pendaftaran TOTP dengan kode QR dan kode cadangan sekali pakai (disimpan sebagai hash).
2. Login peran `OWNER` dan `MANAGER` ditolak tanpa kode TOTP yang benar.
Kriteria selesai:
- [ ] Tes: tanpa kode ditolak, kode salah ditolak, kode benar diterima, kode cadangan hanya sekali (AKS-03)
- [ ] KB-S, KB-G
Bergantung pada: TASK-011

### TASK-013: Pemeriksa hak akses per endpoint
Fitur: F-013
Tujuan: Setiap endpoint memeriksa peran di server dengan satu mekanisme.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices
Berkas/area: `server/src/modul/akses/izin.ts`
Langkah:
1. Fungsi pembungkus endpoint yang mewajibkan deklarasi hak akses; endpoint tanpa deklarasi gagal di tes.
2. Tes matriks: untuk setiap endpoint, setiap peran yang tidak berhak mendapat 403.
3. Aturan data milik sendiri (karyawan hanya melihat slip dan absensinya sendiri) disiapkan sebagai fungsi bantu.
Kriteria selesai:
- [ ] Tes yang memindai semua endpoint dan gagal bila ada endpoint tanpa deklarasi hak akses (AKS-05, R11)
- [ ] KB-S, KB-G
Bergantung pada: TASK-011

### TASK-014: Jejak audit append-only
Fitur: F-014
Tujuan: Satu cara mencatat tindakan sensitif yang tidak bisa diubah siapa pun.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/audit/`
Langkah:
1. Tabel `jejak_audit` dengan pemicu yang menolak `UPDATE` dan `DELETE`.
2. Fungsi `catatAudit()` yang wajib dipanggil di dalam transaksi yang sama dengan tindakan.
3. Endpoint pencarian untuk Owner dan Manager (per orang, objek, rentang tanggal).
Kriteria selesai:
- [x] `UPDATE`/`DELETE` pada `jejak_audit` ditolak basis data (APV-04)
- [x] Bila tindakan gagal, catatan audit ikut batal (satu transaksi)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-013

### TASK-015: Pengaturan sistem dengan riwayat
Fitur: F-015
Tujuan: Semua angka bisnis yang bisa berubah disimpan di pengaturan.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pengaturan/`
Langkah:
1. Tabel `pengaturan` (kunci, nilai bertipe, tanggal berlaku) dan `riwayat_pengaturan`.
2. Nilai awal dari keputusan Owner: persen DP 5000 bp, batas persetujuan Rp30.000, tindak lanjut 1 hari, jatah revisi cetak 3 dan desain 3D 2. Nilai yang belum diputuskan dibiarkan kosong.
3. Fungsi `ambilPengaturan(kunci, tanggal)` yang mengembalikan nilai yang berlaku pada tanggal transaksi.
4. Daftar pengaturan kosong untuk ringkasan Owner (PGT-03).
Kriteria selesai:
- [ ] Transaksi lama tetap memakai nilai lama setelah pengaturan diubah (PGT-02)
- [ ] Fitur yang membutuhkan pengaturan kosong menolak dengan pesan yang menyebut pengaturannya (PGT-03)
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-014

### TASK-016: Antrean persetujuan
Fitur: F-016
Tujuan: Satu mekanisme persetujuan untuk diskon, harga, refund, void, pembatalan, dan lainnya.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/persetujuan/`
Langkah:
1. Tabel `persetujuan` dan `langkah_persetujuan` dengan `CHECK` pemohon ≠ penyetuju.
2. Jenis persetujuan dari `docs/workflow-tim.md` bagian 6 dan blueprint bagian 9; batas nominal dari pengaturan.
3. Pemanggil (misalnya penawaran) menunggu status `DISETUJUI` sebelum lanjut; notifikasi ke Owner disiapkan sebagai kejadian.
Kriteria selesai:
- [x] Pemohon tidak bisa menyetujui permintaannya sendiri (APV-02, R09): server dan `CHECK` basis data
- [x] Nilai di atas batas masuk antrean; di bawah batas tidak (APV-01)
- [x] KB-S, KB-D, KB-G
- [x] KB-K: layar web persetujuan dan pengaturan tersambung ke API; layar pengguna web menunggu endpoint kelola pengguna (N45 j)
Bergantung pada: TASK-015

### TASK-017: Login, PIN, dan sidik jari Android
Fitur: F-010
Tujuan: Masuk ke aplikasi internal dengan aman dan cepat.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/akses/`, `android/core/jaringan/`
Langkah:
1. Layar login, pendaftaran PIN 6 angka, dan buka dengan BiometricPrompt.
2. Token disimpan terenkripsi; sesi dicabut membawa pengguna ke layar login dengan pesan jelas.
3. Layar TOTP untuk Owner dan Manager.
Kriteria selesai:
- [x] Alur login, PIN, sidik jari, dan sesi dicabut teruji (tes unit `PengelolaAkses`, 20 uji layar `GerbangAksesTest`, dan uji ujung ke ujung `UjiAksesAplikasiTest` di aplikasi internal)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus: ktlint, detekt, 217 tes unit, build debug; tangkapan layar emulator HP, tablet, dan mode gelap di `docs/tangkapan-layar/task-017/`; sidik jari dicoba di emulator dengan sidik jari terdaftar; uji di HP asli dan tablet serta tinjauan Owner belum)
- [x] KB-F (tahap frontend: data contoh sesuai kontrak `akses` di `server/src/kontrak/akses/`; disetujui Owner 8 Desember 2026 di PR #13. Keputusan N9–N15 dan D11–D12 tetap terbuka)
Bergantung pada: TASK-009, TASK-007

### TASK-018: Layar pengguna, pengaturan, persetujuan (web)
Fitur: F-012, F-015, F-016
Tujuan: Owner mengelola akun, pengaturan, dan persetujuan dari komputer.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/pengguna`, `.../pengaturan`, `.../persetujuan`
Langkah:
1. Daftar dan formulir pengguna, peran, blokir, nonaktifkan.
2. Layar pengaturan dengan riwayat perubahan.
3. Antrean persetujuan dengan detail, setuju atau tolak dengan alasan.
Kriteria selesai:
- [ ] Pengguna dan Pengaturan hanya bisa dibuka Owner; antrean persetujuan hanya Owner, Manager, dan Admin (keputusan N16; tes Playwright)
- [ ] KB-S, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-017, TASK-008

### TASK-019: Master satuan dan konversi
Fitur: F-017
Tujuan: Satuan resmi dan konversi terverifikasi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/satuan`
Langkah:
1. Tabel `satuan` dengan data awal semua kode di `02-master-satuan.md` bagian 2 ditambah `BLOK`.
2. Tabel `konversi_satuan` terikat bahan atau kemasan, pembilang dan penyebut bilangan bulat.
3. Endpoint baca untuk semua peran internal; ubah hanya Owner dan Manager.
Kriteria selesai:
- [x] Kode satuan ganda ditolak; konversi tanpa bahan atau kemasan ditolak (MST-01, MST-04)
- [x] KB-S, KB-D, KB-G

Catatan pelaksanaan (13 Desember 2026): migrasi 0011 (tabel `satuan`, `bahan` minimal, `konversi_satuan`), 0012 (19 satuan awal), 0013 (Manager MST KELOLA, N30); `GET /api/v1/master/satuan` untuk semua peran internal yang masuk. Satuan baru ditambahkan lewat migrasi setelah keputusan Owner (A3), bukan lewat layar, sehingga belum ada endpoint ubah satuan. Konversi dijaga di basis data (terikat acuan, pecahan bulat, nilai tidak bisa diubah); endpoint dan layar konversi dibuat bersama layar bahan di modul stok. Kemasan produk (misalnya 1 blok = 50 lembar) ditambahkan ke batasan acuan di TASK-020.
Bergantung pada: TASK-023

### TASK-020: Master produk dan data awal P01–W06
Fitur: F-018
Tujuan: Katalog produk dua jalur dengan validasi aktivasi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/produk`
Langkah:
1. Tabel `kategori`, `produk`, `varian_produk` sesuai MST-02 (MOQ dan kelipatan terpisah; jalur `CETAK`/`PROYEK`; penanda "boleh kasir").
2. Data awal P01–P12 dan W01–W06 berstatus `DRAF` dengan MOQ dan durasi dari MST-06; tanpa harga.
3. Aktivasi lewat persetujuan Owner dan checklist validasi `02-master-satuan.md` bagian 9.
4. Hapus hanya bila belum dipakai transaksi; selain itu nonaktifkan.
Kriteria selesai:
- [x] Produk tanpa satuan jual atau MOQ tidak bisa diaktifkan (MST-03)
- [x] Data awal 18 produk terisi dengan nilai sesuai keputusan B1–B8
- [x] KB-S, KB-D, KB-G

Catatan pelaksanaan (13 Desember 2026): migrasi 0014 (kunci idempotensi, dipakai semua endpoint ubah berikutnya), 0015 (`produk`, `varian_produk`, `konfirmasi_produk`; konversi kini bisa terikat kemasan varian), 0016 (18 produk Draf tanpa harga + konversi 1 blok = 50 lembar, keputusan A4). Endpoint daftar, detail, ubah, konfirmasi checklist, dan status produk memakai aturan murni `src/modul/master/katalog.ts` yang sama dengan layar TASK-023. Kategori disimpan sebagai teks seperti kontrak dan layar; tabel `kategori` dibuat bila ada layar pengelolaan kategori. Langkah 4 (hapus): belum ada tabel transaksi, jadi belum ada endpoint hapus; produk dan varian hanya dinonaktifkan dan basis data menolak penghapusan yang masih dirujuk.
Bergantung pada: TASK-019

### TASK-021: Daftar harga dan kalkulator harga
Fitur: F-019, F-020
Tujuan: Harga resmi dengan riwayat dan kalkulator yang menolak jumlah tidak sah.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/harga`
Langkah:
1. Tabel `daftar_harga` dan `item_daftar_harga` (per produk, varian, rentang jumlah); perubahan lewat persetujuan; harga lama tersimpan.
2. Fungsi kalkulator murni (tanpa basis data) untuk banner (luas), stiker (lembar), dan jumlah; validasi MOQ dan kelipatan (R14).
3. Pembulatan memakai pengaturan **[N4]**; sampai diputuskan, pakai nilai sementara "ke rupiah terdekat" yang ditandai jelas di pengaturan.
4. Produk tanpa harga ditandai "harga lewat penawaran" (MST-08).
Kriteria selesai:
- [x] Tes tabel contoh: banner 300 × 100 cm, stiker A3, kaos DTF 1 pcs (ditolak), nota 40 blok (diterima)
- [x] Tidak ada perhitungan uang dengan angka desimal
- [x] KB-S, KB-D, KB-G
- [x] KB-K untuk layar web TASK-023 (sumber `api`); layar Android TASK-022 memakai `PabrikRepositori.katalog()` (sumber `API` atau `CONTOH`)

Catatan pelaksanaan (13 Desember 2026): migrasi 0017 (`daftar_harga` tidak bisa dihapus dan tidak bisa diubah setelah diputuskan; `item_daftar_harga` append-only; pemohon bukan penyetuju kecuali harga langsung dari Owner, N30). Endpoint ajukan harga dan keputusan Owner. Kalkulator murni `src/modul/master/kalkulator.ts`: luas dalam cm² bilangan bulat, pembulatan sekali di akhir. Pembulatan sementara "ke rupiah terdekat, setengah ke atas" ditandai `PEMBULATAN_HARGA_SEMENTARA` sampai N4 diputuskan; belum dimasukkan ke tabel pengaturan karena kelompok dan layar pengaturannya belum ada, dipindah ke pengaturan setelah N4. Belum ada produk banner (bersatuan M2) di data awal, jadi tes banner memakai produk uji. Layar `/katalog` memakai layanan server saat `NEXT_PUBLIC_SUMBER_DATA=api`, dengan pelaku dari sesi login; data contoh tetap untuk tes dan tinjauan. Web manajemen belum punya halaman masuk, jadi mode `api` baru bisa dipakai setelah TASK-143.
Bergantung pada: TASK-020

### TASK-022: Layar katalog dan kalkulator Android
Fitur: F-018, F-020
Tujuan: Tim melihat produk dan menghitung harga dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/katalog/`
Langkah:
1. Daftar produk dengan saring jalur dan kategori; detail produk dengan MOQ, durasi, varian.
2. Kalkulator dengan isian ukuran dan jumlah; pesan galat bila di bawah MOQ.
Kriteria selesai:
- [x] Harga yang tampil sama dengan hasil server untuk tabel contoh TASK-021: rumus `core/data/.../katalog/KalkulatorHarga.kt`, tes `KalkulatorHargaTest` memakai tabel yang sama dengan `kalkulator.test.ts`
- [x] KB-A, KB-L, KB-G: ktlint, detekt, tes unit dan tes antarmuka Compose lulus di lokal; GitHub Actions menunggu PR
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner): layar memakai kontrak `master` dan sudah tersambung ke `GET /api/v1/master/produk`; menunggu tinjauan Owner
Bergantung pada: TASK-071 (jalur cepat POS; semula TASK-016)

Catatan pengerjaan (13 Desember 2026): modul `android/fitur/katalog/`, dibuka dari menu Lainnya → Data → Katalog & harga (keputusan N36). Daftar disaring jalur, kategori, dan kata cari; detail menampilkan varian dengan MOQ dan kelipatan, daftar harga berlaku, dan kalkulator (ukuran untuk satuan M2, jumlah untuk yang lain) yang menolak jumlah di bawah MOQ. Nilai yang belum diberikan Owner tampil "Belum diatur". Belum diuji di HP dan tablet asli.

### TASK-023: Layar master produk dan harga (web)
Fitur: F-018, F-019
Tujuan: Owner dan Manager mengelola produk, varian, harga, dan aktivasi.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/produk`
Langkah:
1. Tabel produk, formulir produk dan varian, checklist aktivasi.
2. Formulir harga yang mengirim permintaan persetujuan; riwayat harga.
Kriteria selesai:
- [x] Perubahan harga tidak berlaku sebelum disetujui Owner (MST-05): tes `src/modul/master/katalog.test.ts` dan `tes/e2e/katalog.spec.ts`
- [x] KB-S, KB-L, KB-G: GitHub Actions hijau di PR #34
- [x] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner): kontrak `src/kontrak/master`, layar `/katalog`; disetujui Owner 13 Desember 2026 bersama keputusan N30. Layar dipoles dengan Unslop Anything (laporan `.unslop-anything/visits/`)
Bergantung pada: TASK-022 (jalur cepat POS)

Catatan pengerjaan (13 Desember 2026): layar web dibuat lebih dulu daripada TASK-022 Android karena jalur toko butuh katalog. Data awal 18 produk ada di `server/src/modul/master/data-awal.ts` (MOQ dan durasi dari B1–B8 dan A4); nilai yang belum diberikan Owner tetap kosong dan tampil "Belum diatur". Tidak ada harga di data awal.

### TASK-024: Data pelanggan (server)
Fitur: F-021
Tujuan: Data pelanggan minimal dengan izin dan perlindungan privasi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pelanggan`
Langkah:
1. Tabel `pelanggan`, `alamat_pelanggan`, `izin_pelanggan`, `saldo_pelanggan` (PLG-01, PLG-03).
2. Peringatan nomor WhatsApp ganda; normalisasi nomor ke format `62…`.
3. Anonimisasi atas permintaan (PLG-05); pembatasan kolom per peran (PLG-06).
Kriteria selesai:
- [x] Anonimisasi menghapus data pribadi tetapi transaksi tetap utuh
- [x] Peran `PRODUKSI` tidak menerima nomor HP pelanggan
- [ ] KB-S, KB-D, KB-G — KB-S dan KB-D lulus di lokal; KB-G menunggu GitHub Actions di pull request
- [ ] KB-K (tahap backend: layar TASK-025a dan TASK-025b tersambung ke API, tes kontrak lulus) — layar web TASK-025a dan layar Android TASK-025b tersambung, tes kontrak Android lulus; menunggu uji ujung ke ujung dengan server
Bergantung pada: TASK-025a

### TASK-025a: Layar pelanggan web
Fitur: F-021
Tujuan: Ayura mengelola dan Ananda melihat pelanggan dari komputer (keputusan N33).
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, UI UX Pro Max (membaca `docs/desain/`), Unslop Anything
Berkas/area: `server/src/kontrak/pelanggan`, `server/src/app/(kelola)/pelanggan`
Langkah:
1. Kontrak API pelanggan dan data contoh (dipakai juga oleh TASK-025b dan dipenuhi TASK-024).
2. Daftar dengan pencarian nama atau nomor, detail dengan riwayat, formulir dengan izin terpisah dan sumber pelanggan.
3. Simpan titik lokasi dari tautan Google Maps yang ditempel.
Kriteria selesai:
- [x] Peringatan duplikat muncul saat nomor sudah ada (PLG-02)
- [ ] KB-S, KB-L, KB-G — lint, tsc, 1442 tes unit, audit, dan 113 tes Playwright lulus di lokal; menunggu GitHub Actions, tangkapan layar, dan uji manual di Chrome
- [x] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner 13 Desember 2026)
Bergantung pada: TASK-021

### TASK-025b: Layar pelanggan Android
Fitur: F-021
Tujuan: Ayura mengelola dan Ananda melihat pelanggan dari HP (keputusan N33).
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pelanggan/`
Langkah:
1. Layar daftar, detail, dan formulir yang sama dengan TASK-025a, memakai kontrak `pelanggan` yang sudah ada.
2. Simpan titik lokasi dari tautan Google Maps yang ditempel.
Kriteria selesai:
- [x] Peringatan duplikat muncul saat nomor sudah ada (PLG-02)
- [ ] KB-A, KB-L, KB-G — ktlint, detekt, 315 tes unit dan Compose, dan assembleDebug lulus di lokal; menunggu GitHub Actions dan uji di HP asli dan tablet
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner) — tangkapan layar siap ditinjau; repositori API (`ApiPelangganRepository`) sudah tersambung ke endpoint TASK-024
Bergantung pada: TASK-025a

### TASK-029: Testing gelombang G1
Fitur: semua fitur G1
Tujuan: Membuktikan seluruh fitur G1 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur akun, katalog, kalkulator, pelanggan (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U18, U19 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v0.1.0`.
Kriteria selesai:
- [x] Semua tes ujung ke ujung dan regresi lulus (`docs/uji/uat-g1.md`)
- [ ] Hasil uji manual HP dan tablet tercatat (daftar centang di `docs/uji/uat-g1.md`, menunggu Owner)
- [x] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy"): ditandai siap deploy
- [x] KB-G
Bergantung pada: TASK-024

---

## G2 Uang aman

### TASK-030: Inquiry dan survei lokasi
Fitur: F-030
Tujuan: Brief pelanggan tercatat lengkap sebelum penawaran.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/penjualan/inquiry`
Langkah:
1. Tabel `inquiry` (butir brief SOP bagian 3, sumber pelanggan, daftar pertanyaan terbuka) dan `survei` (jadwal, petugas, hasil ukur, foto, titik Google Maps).
2. Endpoint buat, ubah, tugaskan survei ke Heru.
Kriteria selesai:
- [x] Inquiry tanpa pelanggan atau produk ditolak; survei hanya untuk item Jalur Proyek (PSN-10)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-039

### TASK-031: Penawaran berversi, diskon, termin
Fitur: F-031
Tujuan: Penawaran lengkap sesuai SOP yang terkunci setelah dikirim.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/penjualan/penawaran`
Langkah:
1. Tabel `penawaran`, `versi_penawaran`, `item_penawaran` (salinan spesifikasi dan harga), `termin_penawaran`.
2. Status PRD 5.3; diskon atau harga custom di atas batas membuat permintaan persetujuan dan menahan pengiriman.
3. Termin Jalur Proyek wajib berjumlah 10.000 bp; Jalur Cetak memakai persen DP dari pengaturan.
4. Jatah revisi per item dari pengaturan; ketentuan pembatalan G2 tercantum.
5. Pekerjaan terjadwal: pengingat tindak lanjut setelah batas waktu; ubah ke `KEDALUWARSA` setelah masa berlaku (isian per penawaran sampai N2).
Kriteria selesai:
- [x] Versi terkirim tidak bisa diubah; perubahan membuat versi baru (PNW-04)
- [x] Penawaran gabungan cetak dan proyek bisa dibuat (PNW-02)
- [x] Termin yang totalnya bukan 100% ditolak (PNW-05)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-030

### TASK-032: PDF dokumen berkop
Fitur: F-032
Tujuan: Penawaran (dan nanti invoice, kuitansi, slip) sebagai PDF berkop DAD.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/modul/dokumen/`
Langkah:
1. Templat kop: logo (PNG sementara sampai H1), alamat, WhatsApp, kode QR Google Maps, akun media sosial dari pengaturan.
2. Templat penawaran dengan semua butir PNW-01; huruf Plus Jakarta Sans dengan angka tabular.
3. Tes isi PDF (teks yang diekstrak) untuk butir wajib.
Kriteria selesai:
- [x] PDF memuat semua butir wajib PNW-01 dan ketentuan DP tidak dikembalikan
- [x] KB-S, KB-G
Bergantung pada: TASK-031

### TASK-033: Tautan pelanggan dan persetujuan penawaran
Fitur: F-033
Tujuan: Pelanggan menyetujui atau menolak penawaran tanpa akun.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices
Berkas/area: `server/src/modul/tautan`, `server/src/app/(tautan)/p/[kode]/` (halaman di `/p/`, keputusan N51)
Langkah:
1. Tabel `tautan_pelanggan`: kode acak 128 bit, disimpan sebagai hash, bisa dicabut dan dibuat ulang.
2. Halaman penawaran ramah HP: rincian, termin, masa berlaku, tombol **Setuju** dan **Tolak** (dengan alasan).
3. Simpan versi, waktu, IP, perangkat saat setuju; pembatasan laju permintaan.
Kriteria selesai:
- [x] Kode salah atau dicabut menampilkan halaman tidak ditemukan tanpa membocorkan data
- [x] Persetujuan versi lama ditolak bila ada versi lebih baru
- [x] Rate limit teruji (TTS-06)
- [x] KB-S, KB-L, KB-G
- [x] KB-K (tahap backend: layar TASK-039 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-032

### TASK-034: Pesanan dua jalur dan mesin status
Fitur: F-034
Tujuan: Pesanan dibuat dari penawaran yang disetujui dan hanya berpindah status lewat transisi sah.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pesanan`
Langkah:
1. Tabel `pesanan`, `item_pesanan` (salinan dari versi penawaran), `pekerjaan` per jalur.
2. Mesin status 12 status sesuai diagram PRD 5.2 sebagai tabel transisi; endpoint tindakan per transisi.
3. Status pesanan gabungan dihitung dari status pekerjaannya.
4. Penanda terlambat dihitung dari tenggat; daftar dengan saringan PSN-09.
Kriteria selesai:
- [x] Tes untuk setiap transisi sah dan contoh transisi tidak sah yang ditolak (PSN-02)
- [x] Masuk `PROSES_DESAIN`/`PRODUKSI` tanpa DP terverifikasi ditolak (PSN-04, R06)
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-040 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-040

### TASK-035: Penomoran dokumen dan invoice
Fitur: F-035
Tujuan: Invoice DP, termin, dan pelunasan dengan nomor berurutan yang tidak bisa dipakai ulang.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/keuangan/invoice`
Langkah:
1. Tabel penghitung nomor per jenis dokumen per tahun dengan kunci baris (R13).
2. Tabel `invoice`, `item_invoice`; status PRD 5.3; invoice terbit tidak bisa diubah (pemicu basis data).
3. Invoice DP otomatis saat penawaran disetujui; nominal dari persen DP atau termin 1.
4. Void lewat persetujuan Owner; nomor lama tetap tercatat.
5. PDF invoice memakai templat TASK-032, hanya menampilkan rekening resmi (G1; bila kosong, invoice tidak bisa diterbitkan).
Kriteria selesai:
- [x] Penerbitan bersamaan tidak menghasilkan nomor ganda (tes konkurensi)
- [x] Invoice terbit tidak bisa diubah; void tanpa persetujuan ditolak (BYR-02)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-042b

### TASK-036: Pencatatan pembayaran dan alokasi
Fitur: F-036
Tujuan: Ayura mencatat pembayaran dengan bukti; uang selalu terhubung ke invoice.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/keuangan/pembayaran`
Langkah:
1. Tabel `pembayaran`, `alokasi_pembayaran`, `dana_belum_teridentifikasi`; metode dari BYR-03.
2. Endpoint catat dengan header `Idempotency-Key`; status `MENUNGGU_VERIFIKASI`.
3. Alokasi ke beberapa invoice dengan total ≤ nominal (R16); kelebihan menjadi saldo pelanggan.
4. Fungsi saldo pesanan BYR-11 di server.
Kriteria selesai:
- [x] Permintaan ganda dengan kunci idempotensi sama hanya tercatat sekali
- [x] Alokasi melebihi nominal ditolak; kasus 3–7 `alur-pembayaran.md` teruji
- [x] KB-S, KB-D, KB-G
Catatan N59: unggah bukti dan penyambungan layar menyusul (TASK-037, TASK-038); dana belum teridentifikasi baru tersedia lewat API.
Bergantung pada: TASK-035

### TASK-037: Verifikasi pembayaran dua orang
Fitur: F-036
Tujuan: Pembayaran sah hanya setelah diverifikasi orang lain dari mutasi.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Code Review
Berkas/area: `server/src/modul/keuangan/pembayaran`
Langkah:
1. Endpoint verifikasi dan tolak (dengan alasan) untuk Manager; Owner untuk pembayaran yang dicatat Manager.
2. `CHECK (diverifikasi_oleh <> dicatat_oleh)` dan pemeriksaan server (R07).
3. Verifikasi memperbarui status invoice dan memicu transisi pesanan (DP → `PROSES_DESAIN`; pelunasan → `SIAP_DISERAHKAN`).
4. Kuitansi PDF terbit otomatis.
Kriteria selesai:
- [x] Pencatat yang sama ditolak di server dan basis data (BYR-05, U05)
- [x] DP terverifikasi menaikkan status pesanan; DP kurang tidak (persetujuan Owner untuk DP kurang di TASK-043, N53(f))
- [x] KB-S, KB-D, KB-G
Catatan N61: tunai diverifikasi lewat tutup kasir; kuitansi `KWT` terbit untuk pesanan proyek dan PDF-nya di `GET /api/v1/pembayaran/{id}/kuitansi/pdf`; jalur `MENUNGGU_DP → PRODUKSI` menunggu keputusan Owner.
Catatan N39 dan N42: pesanan kasir QRIS atau transfer berstatus `MENUNGGU_PELUNASAN`; verifikasi mutasinya memindahkan pesanan ke status dari `statusSetelahMutasiTerverifikasi()` di `server/src/modul/kasir/antrean.ts`: `PRODUKSI` (masuk antre) bila `pesanan.perlu_dikerjakan`, selain itu `SIAP_DISERAHKAN`.
Bergantung pada: TASK-036

### TASK-038: Pembalik, nota kredit, refund
Fitur: F-037
Tujuan: Semua koreksi uang lewat transaksi baru yang merujuk transaksi asal.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Code Review
Berkas/area: `server/src/modul/keuangan/koreksi`
Langkah:
1. Pembalik pembayaran (`DIBALIK`) dengan alasan dan `merujuk_id`; tidak ada endpoint ubah atau hapus pembayaran.
2. Nota kredit merujuk invoice asal; refund dengan alur BYR-10 (Owner menyetujui nominal, Manager mentransfer dan mengunggah bukti).
3. Refund tunai dari laci ditolak.
Kriteria selesai:
- [x] Setelah pembalik, saldo benar dan catatan asal tetap terlihat (U10)
- [x] Pemicu basis data menolak `UPDATE`/`DELETE` pada nilai pembayaran (R02)
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-041, TASK-042a, TASK-042b tersambung ke API, tes kontrak lulus); foto bukti menyusul TASK-050
Bergantung pada: TASK-037

Catatan N62: dikerjakan dua bagian. TASK-038a (server): migrasi 0035 (`alasan_pembalik`, tabel `refund` terkunci), endpoint pembalik, ajukan refund, rincian refund, catat transfer, nota kredit PDF, dan daftar pembayaran, dengan tes U10, R02, refund dua orang, dan kursor. TASK-038b: menyambungkan layar web `/pembayaran` dan Android fitur pembayaran ke API (KB-K). Unggah bukti menyusul di TASK-050.

### TASK-039: Layar inquiry dan penawaran Android
Fitur: F-030, F-031
Tujuan: Ayura membuat inquiry dan penawaran dari HP lalu mengirimnya.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/penawaran/`
Langkah:
1. Formulir inquiry bertahap; pilih produk dari katalog dengan kalkulator; item custom.
2. Penawaran: item, diskon (menampilkan status persetujuan), termin, masa berlaku; pratinjau PDF.
3. Tombol kirim tautan (sementara salin tautan; WhatsApp satu ketuk di TASK-059).
Kriteria selesai:
- [ ] Formulir setengah jadi tersimpan sebagai draf saat kembali
- [ ] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-029

### TASK-040: Layar pesanan Android
Fitur: F-034
Tujuan: Semua peran melihat pesanan yang menjadi bagiannya.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pesanan/`
Langkah:
1. Daftar dengan chip status, tanda terlambat, saringan PSN-09, tarik untuk segarkan.
2. Detail dengan garis waktu status, item per jalur, pembayaran, dan tindakan sesuai peran.
Kriteria selesai:
- [x] Posisi gulir dan saringan pulih saat kembali dari detail
- [x] Tindakan yang tidak diizinkan peran tidak tampil, dan server tetap menolak bila dipanggil (penolakan server diuji di TASK-034)
- [x] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-033

### TASK-041: Layar pembayaran dan verifikasi Android
Fitur: F-036, F-037
Tujuan: Ayura mencatat pembayaran dan Ananda memverifikasi dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pembayaran/`
Langkah:
1. Formulir catat pembayaran dengan foto bukti (unggah lewat antrean WorkManager) dan kunci idempotensi.
2. Antrean "Menunggu verifikasi" untuk Ananda; verifikasi atau tolak dengan alasan; animasi tanda berhasil dan getar.
3. Layar pembalik dan refund sesuai peran.
Kriteria selesai:
- [x] Ketukan ganda tidak menghasilkan dua pembayaran
- [x] Unggahan yang gagal terkirim ulang otomatis
- [x] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner) — data contoh selesai, menunggu persetujuan Owner
Bergantung pada: TASK-034

### TASK-042a: Layar penawaran dan pesanan (web)
Fitur: F-031, F-034
Tujuan: Penawaran dan pesanan bisa dikelola penuh dari web manajemen.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/penawaran`, `.../pesanan`
Langkah:
1. Tabel dengan saring, urut, cari, halaman; detail dan tindakan setara Android, memakai kontrak dan modul server yang sudah ada (TASK-031, TASK-034).
   Catatan: urutan daftar tetap terbaru diubah lebih dulu dengan halaman kursor; menyusun inquiry dan penawaran dari web dipindah ke TASK-042c (N54).
Kriteria selesai:
- [x] Alur U01 bagian penawaran (kirim, tautan, versi baru) dan pesanan (buat dari penawaran disetujui, tindakan status, catatan) bisa dijalankan dari web (tes Playwright `penawaran.spec.ts`, `pesanan.spec.ts`)
- [x] KB-S, KB-L, KB-G
- [x] KB-F (tahap frontend: data contoh sesuai kontrak; persetujuan Owner di PR)
Bergantung pada: TASK-040, TASK-034

### TASK-042c: Formulir inquiry dan penawaran (web)
Fitur: F-030, F-031
Tujuan: Admin bisa mencatat inquiry dan menyusun atau mengubah draf penawaran dari web manajemen, setara layar Android TASK-039.
Skill: Kerja Bertahap, Vercel React Best Practices, Stitch (N46)
Berkas/area: `server/src/app/(kelola)/penawaran`
Langkah:
1. Rancang formulir inquiry dan penawaran (baris per jalur, biaya tambahan, diskon, termin, masa berlaku, ketentuan) di Stitch.
2. Sambungkan ke kontrak `buatInquiry`, `ubahInquiry`, `buatPenawaran`, `ubahPenawaran` yang sudah dipenuhi server (TASK-030, TASK-031).
Kriteria selesai:
- [x] Alur U01 dari inquiry sampai penawaran terkirim bisa dijalankan sepenuhnya dari web (tes Playwright)
- [x] Formulir lulus uji navigasi kembali dan dialog buang perubahan
- [x] KB-S, KB-L, KB-G, KB-F
Catatan: item baru dari web selalu custom dan harga yang diketik disimpan MANUAL; pencarian produk katalog di formulir web menunggu kontrak pencarian katalog (N56).
Bergantung pada: TASK-042a

### TASK-042b: Layar pembayaran dan verifikasi (web)
Fitur: F-036
Tujuan: Pembayaran dicatat dan diverifikasi dari web manajemen.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/pembayaran`
Langkah:
1. Tabel pembayaran dengan saring, urut, cari, halaman; tindakan setara Android.
2. Layar verifikasi dengan tampilan bukti berdampingan dengan rincian.
   Catatan: urutan antrean tetap terlama lebih dulu dengan halaman kursor; cari ditambahkan ke kontrak daftar; foto bukti baru keterangannya sampai TASK-050 (N57).
Kriteria selesai:
- [x] Alur U01 bagian pembayaran bisa dijalankan sepenuhnya dari web (tes Playwright `tes/e2e/pembayaran.spec.ts`)
- [x] KB-S, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-041 (kontrak pembayaran), TASK-042a

### TASK-043: Perubahan order dan pembatalan
Fitur: F-038
Tujuan: Perubahan setelah disetujui dan pembatalan berjalan terkendali.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/pesanan/perubahan`, layar Android dan web terkait
Langkah:
1. `permintaan_perubahan` dengan penilaian dampak, penawaran revisi, persetujuan pelanggan, dan persetujuan Owner bila kenaikan di atas batas.
2. Pembatalan dengan alasan, ringkasan biaya yang sudah keluar, persetujuan Owner (kecuali penawaran ditolak atau kedaluwarsa), DP tidak dikembalikan.
3. Tombol di Android dan web.
Dipecah (N65): **TASK-043a** pembatalan (langkah 2 dan 3 untuk pembatalan; selesai, menunggu tinjauan Owner) dan **TASK-043b** permintaan perubahan order (langkah 1 dan 3 untuk perubahan). TASK-043b dipecah lagi (N67): **TASK-043b-1** server (tabel `perubahan_order`, kontrak, endpoint, invoice selisih DP; selesai, menunggu tinjauan Owner) dan **TASK-043b-2** layar web dan Android (Stitch dulu; selesai, menunggu tinjauan Owner). Owner memutuskan setiap perubahan order perlu persetujuan Owner.
Kriteria selesai:
- [x] U13 lulus (TASK-043a: tes integrasi server, Playwright web, tes Compose Android)
- [x] Perubahan tanpa persetujuan pelanggan tidak mengubah spesifikasi produksi (TASK-043b-1: `server/tes/integrasi/perubahan-order.test.ts`)
- [x] KB-S, KB-A, KB-L, KB-G (TASK-043a lulus; TASK-043b-1 server lulus; TASK-043b-2 layar web dan Android lulus: Playwright `server/tes/e2e/perubahan.spec.ts`, tes Compose `TampilanPerubahanTest`, tes ViewModel `PerubahanOrderViewModelTest`)
Bergantung pada: TASK-041, TASK-042a, TASK-042b

### TASK-049: Testing gelombang G2
Fitur: semua fitur G2
Tujuan: Membuktikan seluruh fitur G2 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur penawaran, pesanan, invoice, pembayaran, pembatalan (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U05–U10, U13 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v0.2.0`.
Kriteria selesai:
- [x] Semua tes ujung ke ujung dan regresi lulus (`docs/uji/uat-g2.md`)
- [ ] Hasil uji manual HP dan tablet tercatat (daftar uji siap, menunggu Owner)
- [x] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy"): **siap deploy**
- [x] KB-G
Bergantung pada: TASK-043

### TASK-049a: Id penawaran di respons API (temuan T-G2-01)
Fitur: F-033, F-034, F-035
Tujuan: Klien yang hanya memakai API (Android) bisa membuat pesanan dan invoice dari penawaran.
Skill: Kerja Bertahap, Superpowers
Berkas/area: `server/src/kontrak/penawaran/`, `server/src/modul/penjualan/penawaran/`, `android/core/data/.../penawaran/`
Langkah:
1. Tambahkan `penawaranId` (id penawaran, bukan id versi) pada respons penawaran dan contoh kontrak.
2. Samakan model Android.
3. `server/tes/integrasi/uat-g2.test.ts` memakai `penawaranId` dari API, bukan `bacaKonteksPenawaran`.
Kriteria selesai:
- [x] Respons penawaran memuat `penawaranId` dan tes kontrak lulus
- [x] Tes UAT G2 memakai id dari API
Bergantung pada: TASK-049

---

## G3 Alur kerja

### TASK-050: Penyimpanan berkas dan unggah file pelanggan
Fitur: F-050
Tujuan: File asli pelanggan dan foto kerja tersimpan aman.
Skill: Kerja Bertahap, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/berkas`, `server/src/modul/tautan/unggah.ts`, `server/src/app/(tautan)/u/[kode]`, migrasi 0039
Langkah:
1. Antarmuka `PenyimpananBerkas` dengan implementasi disk lokal (bisa diganti penyimpanan S3-compatible nanti).
2. Tabel `berkas` (pemilik objek, jenis, ukuran, hash); periksa jenis dan ukuran (batas dari pengaturan).
3. Halaman unggah di tautan pelanggan; unduh lewat URL bertanda tangan berumur pendek.
Kriteria selesai:
- [x] Jenis file berbahaya dan ukuran berlebih ditolak
- [x] File tidak bisa diakses tanpa hak atau tautan yang sah
- [x] KB-S, KB-D, KB-G
Catatan N69: jenis berkas ditentukan dari isinya; batas dari pengaturan toko bagian Unggahan (20 MB teknis selama Owner belum mengatur); tautan `/u/{kode}` satu aktif per pesanan; staf membuka berkas dengan hak DSN LIHAT, pelanggan lewat URL bertanda tangan 5 menit. Desain Stitch: `docs/desain/stitch/TASK-050.md`.
Bergantung pada: TASK-055

### TASK-051: Desain berversi dan jatah revisi
Fitur: F-051
Tujuan: Persetujuan desain sah dan revisi terhitung.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/desain`
Langkah:
1. Tabel `versi_desain`, `catatan_revisi`; status PRD 5.3.
2. Kirim draf, setuju atau minta revisi di tautan; hitung revisi terhadap jatah; revisi berlebih memerlukan biaya tambahan yang disetujui pelanggan.
3. Persetujuan menyimpan versi, waktu, IP, perangkat; versi disetujui menjadi file final.
4. Checklist cek file siap cetak (DSN-05).
Kriteria selesai:
- [x] U11 lulus (revisi keempat produk cetak meminta biaya tambahan)
- [x] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-055 tersambung ke API, tes kontrak lulus) — respons server lulus skema kontrak `desain` dan `desain-pelanggan`; sambungan Android (pengganti repositori contoh desain) menyusul
Catatan N71 (15 Desember 2026): migrasi 0041 (`pekerjaan_desain`, `versi_desain`, `berkas_versi_desain`, `keputusan_desain`), keputusan pelanggan lewat tautan jenis DESAIN (`/d/{kode}`; halaman pelanggan di TASK-058), biaya revisi tambahan lewat alur perubahan order, `MULAI_PRODUKSI` dari tahap desain menunggu desain final.
Bergantung pada: TASK-050

### TASK-052: SPK dan antrean produksi (server)
Fitur: F-052
Tujuan: SPK hanya terbit bila syarat terpenuhi dan progres tercatat.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/produksi`
Langkah:
1. Tabel `spk`, `tahap_spk`, `log_produksi`, `foto_progres`; syarat SPK-01.
2. Antrean cetak per tenggat; antrean proyek per tahap; tugaskan ke Bima atau Heru dan tim.
3. Tindakan hentikan dan minta klarifikasi (SPK-06).
Kriteria selesai:
- [x] SPK sebelum DP terverifikasi atau sebelum desain disetujui ditolak (U06)
- [x] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-056 tersambung ke API, tes kontrak lulus) — respons server lulus skema kontrak `spk`; sambungan Android (pengganti `FakeSpkRepository`) menyusul
Catatan N70 (15 Desember 2026): SPK terbit otomatis saat `MULAI_PRODUKSI` (DP terverifikasi wajib), migrasi 0040, tahap terakhir selesai memindahkan pekerjaan ke QC, foto progres disimpan di `berkas`.
Bergantung pada: TASK-056

### TASK-053: QC (server)
Fitur: F-053
Tujuan: Pemeriksaan hasil dengan checklist dan foto sebelum ditagih lunas.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/qc`
Langkah:
1. `templat_qc`, `butir_templat_qc` dengan data awal butir SOP bagian 10 per jenis produk.
2. `pemeriksaan_qc`; pemeriksa sesuai jalur (QC-02); foto wajib untuk Jalur Proyek dan custom.
3. Hasil `PERBAIKAN` membuat SPK perbaikan; `TOLAK` membuat permintaan keputusan Manager atau Owner; `LULUS` menerbitkan invoice pelunasan atau langsung `SIAP_DISERAHKAN` bila saldo nol.
Kriteria selesai:
- [x] U12 lulus; QC Jalur Proyek tanpa foto ditolak (`server/tes/integrasi/qc.test.ts`)
- [x] KB-S, KB-D, KB-G
- Catatan (N72): `PERBAIKAN` memakai SPK yang sama tanpa dokumen SPK perbaikan terpisah; tindak lanjut `TOLAK` dan angka toleransi menunggu Owner; layar Android QC (TASK-057) belum tersambung ke API.
Bergantung pada: TASK-057

### TASK-054: Serah terima dan instalasi (server)
Fitur: F-054
Tujuan: Barang hanya keluar setelah lunas, dengan bukti.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/serah-terima`
Langkah:
1. Tabel `serah_terima`, `item_serah_terima`, `log_instalasi`, `garansi`.
2. Pemeriksaan saldo nol (R08); cara ambil, ekspedisi dengan resi, atau instalasi; tanda tangan sebagai gambar.
3. Serah terima bertahap untuk pesanan gabungan; garansi mulai saat serah terima.
Kriteria selesai:
- [x] U07 lulus (saldo belum nol ditolak)
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-057 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-053
Catatan: keputusan N74. Lama garansi per produk, tempo yang disetujui Owner (G5), layar jadwal instalasi, dan penutupan pesanan (PSN-08) belum termasuk.

### TASK-055: Layar desain Android
Fitur: F-051
Tujuan: Bima mengelola antrean desain dari HP atau tablet.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/desain/`
Langkah:
1. Antrean desain, unggah draf, lihat catatan revisi dan sisa jatah, tandai file final, checklist siap cetak.
Kriteria selesai:
- [x] Bima tidak melihat data pembayaran (kontrak desain tanpa data uang, dijaga tes kontrak server dan tes Android)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus: ktlint, detekt, 178 tes unit dan Compose; uji di HP asli dan tablet serta tinjauan Owner belum)
- [ ] KB-F (tahap frontend: kontrak dan data contoh sesuai, layar memakai repositori palsu; persetujuan Owner atas tampilan belum; keputusan N63)
Bergantung pada: TASK-049

### TASK-056: Layar SPK dan antrean Android
Fitur: F-052
Tujuan: Pelaksana produksi memperbarui pekerjaan dan mengunggah foto progres.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/produksi/`
Langkah:
1. Antrean per peran, detail SPK, perbarui tahap, kendala, foto progres dengan CameraX lewat antrean unggah.
2. Tombol hentikan dan minta klarifikasi; tombol **Buka di Google Maps** untuk lokasi proyek.
Kriteria selesai:
- [x] Foto tetap terkirim setelah koneksi pulih (foto progres masuk antrean unggah WorkManager yang sama dengan foto bukti; dijaga tes `SpkRepositoryTest` dan `ProduksiViewModelTest`)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus: ktlint, detekt, 189 tes unit dan Compose; uji kamera di HP asli dan tablet serta tinjauan Owner belum)
- [ ] KB-F (tahap frontend: kontrak dan data contoh sesuai, layar memakai repositori palsu; persetujuan Owner atas tampilan belum; keputusan N64)
Bergantung pada: TASK-051

### TASK-057: Layar QC dan serah terima Android
Fitur: F-053, F-054
Tujuan: Ayura dan Heru menjalankan QC dan serah terima dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pascaproduksi/` (QC dan serah terima dalam satu modul, N66 k), `android/core/kamera/`
Langkah:
1. Checklist QC dengan foto wajib; hasil dan alasan.
2. Serah terima dengan tombol terkunci saat saldo belum nol (alasan ditampilkan), tanda tangan di layar, foto sebelum dan sesudah.
Kriteria selesai:
- [x] Tombol serah terima nonaktif dengan alasan saat saldo belum nol
- [x] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner) — data contoh sesuai kontrak sudah; menunggu persetujuan desain Owner (N66)
Bergantung pada: TASK-052

### TASK-058: Tautan status lengkap
Fitur: F-055
Tujuan: Pelanggan melihat seluruh perjalanan pesanannya tanpa bertanya.
Skill: Kerja Bertahap, Vercel React Best Practices, Motion.dev Animations
Berkas/area: `server/src/app/s/[kode]/`
Langkah:
1. Semua bagian TTS-02: ringkasan, garis waktu (animasi garis progres), desain, foto progres, pembayaran dan unduhan, serah terima, bantuan.
2. Tidak menampilkan alamat lengkap (TTS-03); lokasi toko, ikon kanal, dan saat selesai tombol ulasan Google, testimoni, izin portofolio (TTS-05).
3. Status per item untuk pesanan gabungan.
Kriteria selesai:
- [x] Tes Playwright tampilan HP untuk setiap status pesanan (TASK-058b)
- [ ] KB-S, KB-L, KB-G
Bergantung pada: TASK-057

### TASK-058b: Tautan status dari basis data (server)
Fitur: F-055
Tujuan: Halaman status pelanggan membaca data pesanan asli, bukan data contoh.
Skill: Kerja Bertahap, DAD Postgres, Database Migrations, Vercel React Best Practices
Berkas/area: `server/src/modul/status-pesanan/`, `server/src/app/api/v1/status/`, `server/src/app/api/v1/pesanan/[id]/tautan-status/`, `server/src/app/(toko)/toko/_data/repositori-status.ts`
Langkah:
1. Jenis tautan `STATUS` per pesanan (migrasi 0043); staf berhak kelola pesanan melihat dan membuat ulang tautan (TTS-01).
2. `GET /api/v1/status/{kode}` dan `POST /api/v1/status/lacak` dari basis data dengan pembatas laju per IP (TTS-06).
3. Halaman `/toko/status/{kode}` dan lacak memakai layanan yang sama saat sumber data `api`.
Kriteria selesai:
- [x] Tes integrasi: isi status tanpa data pribadi, dana hanya terverifikasi, status per item, desain, foto progres, lacak, pembatas laju, hak akses, audit
- [x] Tes Playwright tampilan HP untuk setiap status pesanan
- [x] KB-S, KB-G
Bergantung pada: TASK-058 (frontend), TASK-051, TASK-052

### TASK-059: WhatsApp satu ketuk
Fitur: F-056
Tujuan: Pesan ke pelanggan terkirim dalam satu ketukan dan tercatat.
Skill: Kerja Bertahap, Material 3, Android Skills, Vercel React Best Practices
Berkas/area: `server/src/modul/komunikasi`, `android/core/umum/whatsapp`
Langkah:
1. Templat pesan per momen `workflow-pelanggan.md` bagian 3, bisa diubah Manager; variabel terisi otomatis.
2. Tombol **Kirim lewat WhatsApp** di Android dan web membuka `wa.me` dengan teks terisi; catat di `log_komunikasi`.
3. Antarmuka pengirim dipisah agar nanti bisa diganti WhatsApp Business Platform (NTF-06).
Kriteria selesai:
- [ ] Tautan `wa.me` terbentuk benar untuk nomor `62…` dan teks dengan karakter khusus
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-058

### TASK-060: Notifikasi internal dan push
Fitur: F-057
Tujuan: Orang yang tepat tahu saat ada yang perlu dikerjakan.
Skill: Kerja Bertahap, Android Skills, Vercel React Best Practices
Berkas/area: `server/src/modul/notifikasi`, `android/fitur/notifikasi/`
Langkah:
1. Tabel `notifikasi`; kejadian di `workflow-tim.md` bagian 7 memicu notifikasi ke peran yang tertera.
2. Push lewat Firebase Cloud Messaging; tautan dalam ke layar terkait dengan induk logis.
3. Lencana dan daftar notifikasi; tandai dibaca.
Kriteria selesai:
- [ ] Tes: setiap kejadian menghasilkan notifikasi ke penerima yang benar saja
- [ ] Kembali dari layar yang dibuka lewat notifikasi menuju induk logis
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-059

### TASK-061: Komplain dan garansi
Fitur: F-058
Tujuan: Keluhan pelanggan tertangani sampai tuntas dengan bukti.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Material 3, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/komplain`, `android/fitur/komplain/`
Langkah:
1. Tabel `komplain` dengan status PRD 5.3 dan klasifikasi KMP-02; masuk dari tautan status atau dicatat Ayura.
2. Tindakan oleh Manager, persetujuan Owner bila ada biaya; SPK perbaikan; tutup dengan bukti.
Kriteria selesai:
- [ ] Komplain tidak bisa ditutup tanpa bukti penyelesaian (KMP-04)
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-060

### TASK-062: Checklist tutup pesanan
Fitur: F-059
Tujuan: Pesanan hanya ditutup bila semua dokumen dan saldo lengkap.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/pesanan/tutup`
Langkah:
1. Checklist SOP bagian 17 dihitung otomatis dari data; butir yang belum terpenuhi ditampilkan.
2. Hanya Manager yang bisa menutup; status `SELESAI`.
Kriteria selesai:
- [ ] Pesanan dengan butir belum lengkap tidak bisa ditutup (PSN-08)
- [ ] KB-S, KB-G
Bergantung pada: TASK-061

### TASK-063: Layar alur kerja (web)
Fitur: F-051 sampai F-059
Tujuan: Desain, SPK, QC, serah terima, komplain, dan notifikasi tersedia di web manajemen.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/`
Langkah:
1. Layar setara Android untuk modul G3 dengan tabel dan saringan.
Kriteria selesai:
- [ ] U01–U03 bisa dijalankan dari web (tes Playwright)
- [ ] KB-S, KB-L, KB-G
Bergantung pada: TASK-062

### TASK-069: Testing gelombang G3
Fitur: semua fitur G3
Tujuan: Membuktikan seluruh fitur G3 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur desain, SPK, QC, serah terima, tautan status, WhatsApp, komplain (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U01–U03, U06, U07, U11, U12 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v0.3.0`.
Kriteria selesai:
- [ ] Semua tes ujung ke ujung dan regresi lulus
- [ ] Hasil uji manual HP dan tablet tercatat
- [ ] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy")
- [ ] KB-G
Bergantung pada: TASK-063

---

## G4 Toko harian

### TASK-070: Kasir (server)
Fitur: F-070
Tujuan: Transaksi tunai dan pesanan cepat tercatat tanpa celah.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/kasir`
Langkah:
1. `kasir_harian` dengan status PRD 5.3; transaksi tunai ditolak sebelum kasir dibuka.
2. Pesanan cepat untuk produk "boleh kasir": lunas di depan, tanpa penawaran dan DP (E3).
3. Tutup kasir: jumlah seharusnya, hasil hitung, selisih dengan alasan, verifikasi Manager (bukan pencatat).
4. `setoran_kas` dicocokkan dengan mutasi; pengeluaran dari laci ditolak (G6).
Kriteria selesai:
- [x] U04 dan U14 lulus di tingkat server (`server/tes/integrasi/kasir.test.ts`); uji di HP asli di TASK-070a
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-071, TASK-072 tersambung ke API, tes kontrak lulus)
- [ ] Langkah 4 (`setoran_kas`, pengeluaran laci) menunggu keputusan G6 dan G7 (N38 g)
Catatan jalur cepat POS: pesanan cepat dan pembayaran lunasnya dibuat di modul kasir dengan tabel yang nanti dipakai ulang oleh TASK-034 (pesanan), TASK-035 (penomoran), dan TASK-036 (pembayaran), bukan tabel terpisah yang harus dipindah.
Bergantung pada: TASK-072, TASK-014, TASK-021 (jalur cepat POS)

### TASK-070a: Testing jalur cepat POS
Fitur: F-070, F-071, F-072
Tujuan: Kasir terbukti aman dipakai di toko sebelum deploy.
Skill: Kerja Bertahap, Superpowers
Berkas/area: tes ujung ke ujung server dan Android
Langkah:
1. Skenario UAT U04 (stempel di kasir) dan U14 (tutup kasir dengan selisih).
2. Jalur gagal: transaksi sebelum kasir dibuka, MOQ tidak terpenuhi, printer mati, internet putus saat bayar.
3. Uji manual di HP Android asli dan tablet toko dengan printer struk.
Kriteria selesai:
- [x] U04 dan U14 lulus ujung ke ujung (otomatis: `server/tes/integrasi/uat-jalur-cepat-pos.test.ts`; manual: `docs/uji/uat-jalur-cepat-pos.md`)
- [x] KB-G
Bergantung pada: TASK-070

### TASK-114: Pelanggan di kasir
Fitur: F-070
Tujuan: Setiap transaksi kasir tahu siapa pelanggannya, untuk struk WhatsApp, riwayat, dan pesan ulang.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3, DAD Postgres
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`
Langkah:
1. Frontend: pilih pelanggan dari pencarian nama atau nomor WhatsApp, tambah pelanggan baru dalam satu lembar bawah, atau pilih "Pelanggan umum" tanpa data.
2. Backend: transaksi menyimpan rujukan pelanggan dan salinan nama serta nomor saat transaksi dibuat. Tabel pelanggan memakai tabel yang nanti dipakai TASK-024, bukan tabel terpisah.
3. Nomor WhatsApp hanya terlihat oleh peran yang berhak (`docs/workflow-pelanggan.md` bagian 8).
Kriteria selesai:
- [x] Transaksi tanpa pelanggan tetap bisa dengan "Pelanggan umum"
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N40)
Bergantung pada: TASK-070

### TASK-115: Catatan pesanan kasir
Fitur: F-070
Tujuan: Isi stempel, nama di ID card, atau file desain tercatat di pesanan, tidak tercecer di chat.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`
Langkah:
1. Frontend: catatan per baris keranjang (teks stempel, ukuran huruf, warna tinta), foto dari kamera, dan lampiran file asli.
2. Backend: catatan dan lampiran tersimpan sebagai bagian salinan transaksi; berkas asli tanpa kompresi.
3. Produk yang wajib catatan (misalnya stempel) tidak bisa dibayar sebelum catatan terisi.
Kriteria selesai:
- [x] Catatan tampil di struk; di antrean produksi ditampilkan oleh TASK-116 dari `baris[].catatan`
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N41)
Catatan N41: foto dari kamera dan lampiran file asli dipindah ke TASK-115b karena butuh penyimpanan berkas TASK-050.
Bergantung pada: TASK-114

### TASK-115b: Foto dan lampiran pesanan kasir
Fitur: F-070
Tujuan: Foto dari kamera dan file desain asli tersimpan bersama baris pesanan kasir, tanpa kompresi.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3, DAD Postgres
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`, `server/src/modul/berkas`
Langkah:
1. Frontend: tombol foto (kamera) dan lampiran file pada lembar catatan baris keranjang.
2. Backend: lampiran diunggah lewat penyimpanan berkas TASK-050 dan dirujuk dari baris pesanan; berkas asli tanpa kompresi.
Kriteria selesai:
- [ ] Lampiran terlihat di antrean pesanan kasir (layar TASK-116 sudah ada)
- [ ] KB-A, KB-L, KB-G, KB-F, KB-K
Bergantung pada: TASK-115, TASK-050

### TASK-116: Antrean pesanan kasir dan status siap diambil
Fitur: F-070
Tujuan: Bima melihat pesanan kasir yang harus dicetak; Ayura tahu kapan barang siap diserahkan (`docs/workflow-tim.md` 4.1).
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3
Berkas/area: `android/fitur/kasir/`, `android/app-internal/`, `server/src/modul/kasir`
Langkah:
1. Status pesanan kasir: dibayar → dikerjakan → diperiksa → siap diambil → diserahkan. Status mengikuti peran: Bima mengerjakan, Ayura memeriksa dan menyerahkan.
2. Nomor ambil pada struk; pencarian dengan nomor ambil di kasir.
3. Pesan WhatsApp "siap diambil" satu ketuk ke pelanggan yang punya nomor.
Kriteria selesai:
- [x] Serah terima tercatat dengan waktu dan petugas (`riwayat_tahap_pesanan` append-only dan jejak audit `PESANAN_DISERAHKAN`)
- [x] KB-A, KB-F, KB-K: ktlint, detekt, tes unit, tes antarmuka Compose; kontrak `kasir.antreanKasir` dan `kasir.ubahTahapAntreanKasir`; tes integrasi server
- [ ] KB-L: diuji di HP asli dan tablet; KB-G: GitHub Actions hijau dan tinjauan Owner
Catatan N39: pesanan kasir non-tunai baru boleh diserahkan setelah `SIAP_DISERAHKAN` (mutasi terverifikasi); serah terima memindahkannya ke `SELESAI`.
Catatan N42 (dikerjakan): produk ditandai "Perlu dikerjakan setelah dibayar di kasir" di master produk (bawaan tidak, Owner atau Manager mencentang per produk). Tunai berisi produk itu masuk antre (`PRODUKSI`); QRIS dan transfer `MENUNGGU_PELUNASAN` dengan tombol terkunci. Nomor ambil = bagian angka nomor pesanan (`PSN-2026-00012` → 12), tercetak besar di struk. Menu Produksi Android membuka antrean; layar kasir punya tombol Buka antrean. Kepala Produksi ditambahkan Owner 14 Desember 2026 (TASK-116b); Periklanan tidak mendapat antrean.
Bergantung pada: TASK-115

### TASK-117: Batal (void) transaksi kasir
Fitur: F-070
Tujuan: Salah input bisa dikoreksi tanpa menghapus transaksi (aturan tidak ada tombol hapus).
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), DAD Postgres, Security and Hardening
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`
Langkah:
1. Void membuat transaksi pembalik yang merujuk transaksi asal, dengan alasan wajib.
2. Void perlu persetujuan: void oleh kasir disetujui Manager, void yang diajukan Manager disetujui Owner, Owner boleh menyetujui void siapa pun; pengaju tidak boleh menyetujui void-nya sendiri (N21, diputuskan 14 Desember 2026).
3. Uang tunai dikembalikan hanya untuk void di sesi kasir yang sama; refund setelah tutup kasir mengikuti `docs/alur-pembayaran.md` bagian 7 (tidak dari laci).
Kriteria selesai:
- [x] Transaksi asal tetap terlihat dengan tanda dibatalkan; tutup kasir menghitung void
- [x] Jejak audit mencatat siapa, kapan, alasan, dan penyetuju
- [x] KB-A, KB-L, KB-G, KB-F, KB-K
Bergantung pada: TASK-070, TASK-014

### TASK-118: Terima pelunasan pesanan proyek di kasir
Fitur: F-070, F-036
Tujuan: Pelanggan pesanan besar yang datang ke toko bisa melunasi di kasir, dan sisa tagihan langsung terlihat.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), DAD Postgres
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`, `server/src/modul/pembayaran`
Langkah:
1. Cari pesanan dengan nomor pesanan atau nama pelanggan; tampilkan invoice terbuka dan sisa tagihan.
2. Pembayaran tunai masuk laci dan dialokasikan ke invoice; non-tunai menunggu verifikasi seperti biasa.
3. Pembayaran lebih menjadi saldo pelanggan (`docs/alur-pembayaran.md` bagian 6).
Kriteria selesai:
- [x] Tombol serah terima tetap terkunci sampai saldo nol (tes integrasi `pelunasan-kasir.test.ts`, tes tampilan `TampilanPelunasanTest`)
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N60; uji di HP asli dan tablet menunggu Owner)
Bergantung pada: TASK-036, TASK-070

### TASK-119: Laporan harian kasir untuk Owner
Fitur: F-070
Tujuan: Owner melihat penjualan, metode bayar, selisih kas, dan void hari itu tanpa membuka setiap transaksi.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Data Visualization
Berkas/area: `server/src/modul/kasir`, web manajemen, `android/app-internal/`
Langkah:
1. Ringkasan per sesi kasir: jumlah transaksi, total per metode, produk terlaris, void, dan selisih tutup kasir.
2. Daftar non-tunai yang belum terverifikasi.
3. Ekspor ke spreadsheet.
Kriteria selesai:
- [x] Angka laporan sama dengan jumlah transaksi dan tutup kasir (tes integrasi `laporan-kasir.test.ts`)
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N44)
Bergantung pada: TASK-070, TASK-117

### TASK-120: Pindai QR nomor pesanan di kasir
Fitur: F-070 (usulan Claude, disetujui Owner 10 Desember 2026)
Tujuan: Kasir menemukan pesanan dengan memindai QR di nota atau tautan status, tanpa mengetik nomor.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/kasir/`, nota dan tautan status
Langkah:
1. QR berisi nomor pesanan saja (bukan data pribadi) dicetak di nota dan tautan status.
2. Pindai dengan kamera di layar kasir; nomor tidak dikenal menampilkan pesan jelas.
3. Izin kamera diminta saat dipakai; tanpa izin, kasir tetap bisa mengetik nomor.
Kriteria selesai:
- [ ] QR rusak atau asing tidak membuka pesanan lain
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-116

### TASK-121: Widget layar depan: omzet hari ini untuk Owner
Fitur: F-076 (usulan Claude, disetujui Owner 10 Desember 2026)
Tujuan: Owner melihat omzet dan DP menunggu verifikasi hari ini tanpa membuka aplikasi.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/app-internal/`
Langkah:
1. Widget (Jetpack Glance) hanya tampil untuk akun Owner yang masih masuk; keluar akun mengosongkan widget.
2. Angka diambil dari server berkala; saat luring tampil waktu pembaruan terakhir.
3. Pilihan menyembunyikan angka (privasi saat HP dilihat orang lain).
Kriteria selesai:
- [ ] Angka sama dengan laporan harian (TASK-119)
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-119

### TASK-122: Target bulanan dan perbandingan bulan lalu
Fitur: F-076 (usulan Claude, disetujui Owner 10 Desember 2026)
Tujuan: Owner menetapkan target omzet bulanan dan melihat kemajuannya dibanding bulan lalu.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Data Visualization
Berkas/area: `server/src/modul/laporan`, web manajemen, `android/app-internal/`
Langkah:
1. Target diisi Owner di pengaturan (angka dari Owner, tidak diisi otomatis), tersimpan dengan riwayat.
2. Grafik kemajuan harian terhadap target dan terhadap bulan lalu.
Kriteria selesai:
- [ ] Angka sama dengan laporan pembayaran terverifikasi
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-119, TASK-015

### TASK-071: Layar kasir Android
Dipecah (aturan 7): **TASK-071a** langkah 1 tanpa draf Room, langkah 2 tanpa tutup kasir, dan langkah 4, memakai data contoh di modul `fitur/kasir` (harga contoh, bukan harga resmi). **TASK-071b** sisanya: kontrak API kasir dan data contoh di `server/src/kontrak/kasir/`, draf keranjang di Room, tutup kasir, dan indikator KSR-05 (menunggu D4).
Fitur: F-070, F-072
Tujuan: Kasir cepat untuk Ayura, tanpa menunggu animasi.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/kasir/`
Langkah:
1. Buka kasir, keranjang dengan pencarian produk, varian, jumlah, validasi MOQ; draf keranjang di Room.
2. Pembayaran tunai atau non-tunai; tutup kasir.
3. Indikator dasar KSR-05: pesanan siap diambil, jatuh tempo hari ini, saldo pelanggan yang dilayani.
4. Tata letak tablet dua panel.
Kriteria selesai:
- [x] Keranjang selamat bila aplikasi ditutup; dialog konfirmasi saat kembali dari transaksi belum selesai
- [x] Tidak ada intro logo atau animasi penahan di layar kasir (KSR-09)
- [ ] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-017 (jalur cepat POS; semula TASK-069)

### TASK-072: Cetak struk Bluetooth
Fitur: F-071
Tujuan: Struk tercetak dari printer Bluetooth yang sudah ada.
Skill: Kerja Bertahap, Android Skills
Berkas/area: `android/core/printer/`
Langkah:
1. Pemindaian dan pemasangan printer Bluetooth; izin Bluetooth sesuai versi Android.
2. Pembentuk perintah ESC/POS (teks, rata, garis, kode QR Google Maps) dengan tes unit atas byte yang dihasilkan.
3. Lebar kertas 58 atau 80 mm dipilih di pengaturan perangkat; cetak ulang struk.
4. Tautan struk lewat WhatsApp sebagai cadangan.
Kriteria selesai:
- [ ] Struk tercetak di printer toko (uji manual, foto di pull request): menunggu merek printer (D1) dan uji di toko
- [x] Gagal cetak menampilkan pesan dan pilihan cetak ulang, transaksi tetap tersimpan: tes `TampilanCetakStrukTest`
- [x] KB-A, KB-L, KB-G: ktlint, detekt, tes unit (byte ESC/POS di `core/printer`) dan tes antarmuka Compose lulus di lokal; GitHub Actions menunggu PR
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner): menunggu tinjauan Owner
Bergantung pada: TASK-071

Catatan pengerjaan (14 Desember 2026): modul `android/core/printer/` (perintah ESC/POS, tata letak struk 58/80 mm, printer Bluetooth SPP, penyimpan pilihan printer) dan tombol cetak di layar "Pembayaran tercatat". Kasir memilih printer yang sudah dipasangkan dan lebar kertas dari dialog "Printer struk"; gagal cetak menampilkan alasan, tombol "Cetak ulang", dan "Kirim struk lewat WhatsApp". Keputusan N37. Belum diuji di printer dan HP asli.

### TASK-073: Absensi (server)
Fitur: F-073
Tujuan: Absen sah hanya di lokasi kerja, dengan privasi terjaga.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/absensi`
Langkah:
1. Tabel `karyawan` (dasar), `absensi`; jarak dihitung di server dari titik dan radius di pengaturan **[N3]**.
2. Absen proyek terhubung ke SPK survei atau instalasi.
3. Swafoto dan lokasi hanya untuk Manager dan Owner; akses tercatat di jejak audit.
4. Persetujuan pemberitahuan privasi tersimpan sebelum absen pertama.
Kriteria selesai:
- [ ] U15 lulus (di luar radius ditolak) dengan titik dan radius uji
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-074 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-074

### TASK-074: Layar absensi Android
Fitur: F-073
Tujuan: Absen cepat dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/absensi/`
Langkah:
1. Pemberitahuan privasi pertama kali; absen masuk dan pulang dengan CameraX dan lokasi sekali ambil.
2. Riwayat absensi milik sendiri.
Kriteria selesai:
- [ ] Lokasi tidak diambil di luar saat absen (tidak ada layanan latar belakang lokasi)
- [ ] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-070

### TASK-075: Izin, cuti, lembur, koreksi, rekap
Fitur: F-074
Tujuan: Pengajuan dan rekap kehadiran yang menjadi dasar gaji.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Material 3, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/`, `android/fitur/absensi/`, `server/src/app/(kelola)/absensi`
Langkah:
1. `pengajuan_izin`, `pengajuan_lembur` (sebelum jam lembur), `koreksi_absensi`; disetujui Manager.
2. Rekap bulanan per karyawan dan ekspor CSV.
3. Jam kerja dari pengaturan; peringatan bila jam normal mingguan di atas 40 jam **[N6]**.
Kriteria selesai:
- [ ] U16 lulus (lembur tanpa pengajuan tidak dihitung)
- [ ] KB-S, KB-D, KB-A, KB-L, KB-G
Bergantung pada: TASK-073

### TASK-076: Checklist SOP harian
Fitur: F-075
Tujuan: SOP harian dijalankan dan terlihat.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Material 3, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sop`, `android/fitur/sop/`
Langkah:
1. `checklist_sop` dan `isian_checklist` dengan data awal tiga checklist `fitur-tambahan.md` bagian 3.
2. Butir wajib foto; pengingat untuk yang belum selesai; tutup toko diverifikasi Manager.
Kriteria selesai:
- [ ] Checklist dengan butir wajib foto tidak bisa diselesaikan tanpa foto
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-075

### TASK-077: Ringkasan Owner dan laporan
Fitur: F-076
Tujuan: Owner dan Manager melihat kondisi usaha dalam satu layar.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, Material 3
Berkas/area: `server/src/modul/laporan`, `android/fitur/ringkasan/`, `server/src/app/(kelola)/ringkasan`
Langkah:
1. Kueri ringkasan LAP-01 (dengan indeks yang tepat), laporan harian SOP bagian 15, dan laporan pembayaran LAP-03.
2. Layar ringkasan dengan animasi angka odometer; pengaturan yang belum diisi tampil sebagai peringatan.
Kriteria selesai:
- [ ] Setiap angka bisa diketuk untuk melihat daftar transaksi sumbernya
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-076

### TASK-078: Ekspor laporan dan uji rekonsiliasi
Fitur: F-077
Tujuan: Laporan bisa diekspor dan terbukti cocok dengan transaksi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/laporan`
Langkah:
1. Ekspor PDF dan CSV.
2. Tes rekonsiliasi: total laporan sama dengan jumlah transaksi sumber pada data uji yang beragam (U21).
Kriteria selesai:
- [ ] Tes rekonsiliasi lulus
- [ ] KB-S, KB-G
Bergantung pada: TASK-077

### TASK-079: Animasi wajib
Fitur: F-081
Tujuan: 11 animasi selain intro logo sesuai arah visual.
Skill: Kerja Bertahap, Material 3, Android Skills, Vercel React Best Practices, Motion.dev Animations
Berkas/area: `android/core/desain/animasi`, `server/src/gaya/`
Langkah:
1. Animasi 2–12 di `arah-visual.md` bagian 6 dengan durasi dari sistem desain.
2. Semua animasi mati bila pengaturan kurangi gerakan aktif.
Kriteria selesai:
- [ ] Tes: dengan kurangi gerakan aktif, tidak ada animasi berjalan
- [ ] KB-A, KB-S, KB-L, KB-G
Bergantung pada: TASK-078

### TASK-080: Intro logo [menunggu keputusan H1]
Fitur: F-081
Tujuan: Intro logo dari berkas vektor asli.
Skill: Kerja Bertahap, Material 3
Berkas/area: `android/core/desain/animasi`
Langkah:
1. Pakai berkas vektor asli dari Owner; animasikan per bagian (ungu, teal, oranye). Dilarang menggambar ulang logo.
2. Sekali per hari, bisa dilewati satu ketukan, tidak tampil di kasir.
Kriteria selesai:
- [ ] Bentuk, warna, dan proporsi sama dengan berkas asli (perbandingan tangkapan layar)
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-079, keputusan H1

### TASK-081: Cadangan harian dan uji pemulihan [menunggu keputusan N5]
Fitur: F-079
Tujuan: Data aman bila server rusak.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `scripts/cadangan/`, `docs/operasional/cadangan.md`
Langkah:
1. Skrip cadangan basis data (`pg_dump` terenkripsi) dan berkas, dikirim ke lokasi di luar server, disimpan minimal 30 hari.
2. Skrip pulihkan ke basis data uji; tes laporan cocok setelah pulih (U20).
3. Peringatan ke Owner bila cadangan gagal.
Kriteria selesai:
- [ ] Uji pemulihan tercatat berhasil
- [ ] KB-G
Bergantung pada: TASK-082, keputusan N5

### TASK-082: Server staging, produksi, dan deploy otomatis [menunggu keputusan D2]
Fitur: F-080
Tujuan: Menyiapkan tahap deploy di `docs/alur-pengembangan.md`: staging otomatis setelah merge, produksi lewat rilis bertag dengan persetujuan Owner.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, ci-cd-and-automation, observability-and-instrumentation, security-and-hardening
Berkas/area: `.github/workflows/deploy-staging.yml`, `.github/workflows/deploy-produksi.yml`, `docs/operasional/server.md`
Langkah:
1. Siapkan paket Hostinger yang diputuskan (kemungkinan VPS): Node.js, PostgreSQL, HTTPS, firewall, pengguna non-root. Staging dan produksi terpisah (basis data dan subdomain berbeda), staging hanya berisi data contoh.
2. GitHub Environment `staging` (otomatis) dan `produksi` (wajib persetujuan Surya); rahasia server disimpan di Environment, bukan di repositori.
3. Alur deploy staging setiap merge ke `main`: build, migrasi, jalankan ulang, cek `GET /api/v1/kesehatan`.
4. Alur deploy produksi dari tag `v*`: cadangan basis data dulu, migrasi, jalankan ulang, cek kesehatan, kembali ke rilis sebelumnya bila gagal.
5. Varian APK `staging` yang menunjuk server staging.
6. Catat biaya bulanan dan pastikan ≤ Rp500.000 (NFR-13).
Kriteria selesai:
- [ ] Merge ke `main` otomatis memperbarui staging; `GET /api/v1/kesehatan` hijau lewat HTTPS
- [ ] Deploy produksi tidak berjalan tanpa persetujuan Surya
- [ ] Uji kembali ke rilis sebelumnya berhasil
- [ ] KB-G
Bergantung pada: TASK-004, keputusan D2. **Kerjakan segera setelah D2 diputuskan**, boleh disisipkan di gelombang mana pun.

### TASK-083: Rilis APK internal
Fitur: F-080
Tujuan: APK bertanda tangan untuk dibagikan ke HP tim.
Skill: Kerja Bertahap, Android Skills, observability-and-instrumentation
Berkas/area: `android/app-internal`, `docs/operasional/rilis-apk.md`
Langkah:
1. Kunci rilis dibuat dan dicadangkan aman (tidak di repositori); build rilis dengan R8.
2. Pemeriksaan versi minimum dari server; aplikasi lama diminta memperbarui.
3. Laporan crash diaktifkan.
Kriteria selesai:
- [ ] APK rilis terpasang di semua HP tim dan tablet
- [ ] KB-A, KB-G
Bergantung pada: TASK-082

### TASK-084: UAT dan go-live
Fitur: semua fitur Wajib
Tujuan: Owner dan tim menguji dan menyetujui sistem sebelum dipakai resmi.
Skill: Kerja Bertahap, Superpowers, Security Audit, security-and-hardening, accessibility-engineering
Berkas/area: `docs/uat.md`
Langkah:
1. Buat `docs/uat.md` dari PRD 10.2 dengan kolom hasil, catatan, dan penguji.
2. Jalankan U01–U23 yang relevan bersama tim; setiap temuan menjadi task perbaikan.
3. Owner menyetujui master data, SOP, batas persetujuan, dan hasil UAT.
Kriteria selesai:
- [ ] Semua skenario relevan lulus dan disetujui Owner
- [ ] KB-G
Bergantung pada: TASK-083, TASK-081

---

## G5 Kelola usaha

### TASK-090: Data karyawan dan pengaturan gaji
Fitur: F-090
Tujuan: Data karyawan dan semua tarif gaji bisa disetel Owner.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/gaji`
Langkah:
1. Lengkapi `karyawan` sesuai GAJ-01; peringatan upah di bawah UMK.
2. Pengaturan GAJ-02 dengan tanggal berlaku; UMK 2026 disimpan Rp3.229.958 (dibulatkan ke atas).
Kriteria selesai:
- [ ] Akhir training lebih dari 3 bulan ditolak
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-102

### TASK-091: Hitung gaji dan peringatan [menunggu keputusan N4]
Fitur: F-091
Tujuan: Gaji dihitung tepat sesuai rumus dan aturan.
Skill: Kerja Bertahap, Superpowers
Berkas/area: `server/src/modul/sdm/gaji/hitung.ts`
Langkah:
1. Fungsi murni rumus `penggajian.md` bagian 4.3 dengan bilangan bulat; pembulatan dari pengaturan.
2. Tes tabel contoh: bulanan UMK penuh, 1 hari alpa, 3 jam lembur disetujui, pekerja harian, potongan melewati 50%.
3. Peringatan GAJ-08.
Kriteria selesai:
- [ ] Hasil tes sama dengan hitungan manual yang ditulis di tes (U17)
- [ ] KB-S, KB-G
Bergantung pada: TASK-090, keputusan N4

### TASK-092: Periode gaji dan persetujuan
Fitur: F-092
Tujuan: Alur gaji dari tutup periode sampai dibayar.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/gaji`
Langkah:
1. `periode_gaji` dengan status PRD 5.3; tutup periode mengunci absensi dan lembur.
2. Draf otomatis, diperiksa Manager, disetujui Owner, pembayaran dicatat dengan bukti.
Kriteria selesai:
- [ ] Absensi periode tertutup tidak bisa diubah kecuali lewat koreksi yang disetujui
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-091

### TASK-093: Slip gaji PDF
Fitur: F-093
Tujuan: Karyawan melihat dan mengunduh slip miliknya.
Skill: Kerja Bertahap, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/gaji/slip`
Langkah:
1. `slip_gaji`, `baris_slip_gaji`; slip terbit terkunci; slip koreksi merujuk slip asal.
2. PDF berisi semua butir `penggajian.md` bagian 4.5; setiap akses tercatat di jejak audit.
Kriteria selesai:
- [ ] Karyawan tidak bisa membuka slip orang lain (tes hak akses)
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-102 (gaji) tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-092

### TASK-094: Master pendukung
Fitur: F-094
Tujuan: Data bahan, pemasok, mesin, area kerja, gudang, finishing.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/`
Langkah:
1. Tabel MST-10 dengan kode unik; nonaktifkan bila sudah dipakai.
Kriteria selesai:
- [ ] Kode ganda ditolak
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-093

### TASK-095: Mutasi dan saldo stok
Fitur: F-095
Tujuan: Stok hanya berubah lewat mutasi yang tidak bisa diedit.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/stok`
Langkah:
1. `mutasi_stok`, `saldo_stok`; jenis mutasi STK-01; saldo dengan kunci baris.
2. Stok tersedia STK-02; tolak stok minus; peringatan stok kritis.
Kriteria selesai:
- [ ] U23 lulus; mutasi terposting tidak bisa diubah
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-094

### TASK-096: Pembelian dan penerimaan barang
Fitur: F-096
Tujuan: Pembelian terkendali dengan pencocokan tiga arah.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pembelian`
Langkah:
1. Permintaan bahan dari SPK; PO dengan status PRD 5.3 dan persetujuan di atas batas; penerimaan dengan hitung dan foto selisih.
2. Pencocokan PO, penerimaan, dan tagihan pemasok sebelum pembayaran pemasok.
Kriteria selesai:
- [ ] Penerimaan sebagian dan berlebih teruji
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-095

### TASK-097: Stok opname
Fitur: F-097
Tujuan: Hitung fisik dan penyesuaian yang disetujui.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/stok/opname`
Langkah:
1. Hitung fisik, periksa ulang oleh orang berbeda, penyesuaian lewat persetujuan.
2. Nilai persediaan disembunyikan sampai A6 diputuskan.
Kriteria selesai:
- [ ] Penghitung dan pemeriksa ulang harus berbeda orang
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-096

### TASK-098: BOM, HPP, laba per pesanan
Fitur: F-098
Tujuan: Biaya produk dan laba pesanan bisa dihitung.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/biaya`
Langkah:
1. `versi_bom`, `baris_bom` dengan aktivasi lewat persetujuan; pencatatan bahan aktual per SPK (SPK-05).
2. Perhitungan HPP dan laba per pesanan (HPP-02, HPP-04).
Kriteria selesai:
- [ ] Satu produk uji dihitung ulang sama dengan hitungan manual (HPP-03)
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-102 (stok) tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-097

### TASK-099: Pengeluaran dan kas kecil
Fitur: F-099
Tujuan: Semua uang keluar tercatat dan disetujui.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/keuangan/pengeluaran`
Langkah:
1. `pengeluaran`, `kategori_pengeluaran`; persetujuan di atas batas; bukti foto.
2. Rekonsiliasi kas dan rekening dengan selisih beralasan.
Kriteria selesai:
- [ ] Pengeluaran di atas batas tidak bisa dibayar sebelum disetujui
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-102 (pengeluaran) tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-098

### TASK-100: Impor data awal [menunggu keputusan M1]
Fitur: F-100
Tujuan: Memindahkan data lama yang dipilih Owner.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/impor`, templat CSV di `docs/impor/`
Langkah:
1. Templat CSV per jenis data yang diputuskan M1; pratinjau, laporan baris gagal, impor idempoten.
Kriteria selesai:
- [ ] Impor dua kali tidak menggandakan data (MIG-02)
- [ ] KB-S, KB-G
Bergantung pada: TASK-084, keputusan M1

### TASK-101: Arsip desain dan laporan pemasaran
Fitur: F-101, F-102
Tujuan: Pesanan ulang lebih cepat dan Bunga tahu kanal mana yang berhasil.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices
Berkas/area: `server/src/modul/desain/arsip`, `server/src/modul/laporan/pemasaran`
Langkah:
1. Arsip desain per pelanggan dan tombol pesan ulang dari arsip.
2. Laporan sumber pelanggan per kanal dan alasan penawaran kalah.
Kriteria selesai:
- [ ] Pesan ulang dari arsip membuat inquiry baru dengan file final terlampir
- [ ] KB-S, KB-L, KB-G
Bergantung pada: TASK-084

### TASK-102: Layar gaji dan stok Android dan web
Fitur: F-090 sampai F-099
Tujuan: Layar G5 dibuat lebih dulu dengan data contoh (tahap frontend), lalu disambungkan oleh task backend G5.
Skill: Kerja Bertahap, Material 3, Android Skills, Vercel React Best Practices
Berkas/area: `android/fitur/gaji/`, `android/fitur/stok/`, `server/src/app/(kelola)/`
Langkah:
1. Pecah menjadi TASK-102a (gaji), TASK-102b (stok dan pembelian), TASK-102c (pengeluaran) sebelum mulai.
2. Tulis kontrak API G5 dan data contohnya; bangun layar dengan data contoh.
Kriteria selesai:
- [ ] Ditetapkan di task pecahan
- [ ] KB-A, KB-S, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-084

### TASK-109: Testing gelombang G5
Fitur: semua fitur G5
Tujuan: Membuktikan seluruh fitur G5 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur gaji, stok, pembelian, HPP, pengeluaran (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U17, U20, U23 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v1.1.0`.
Kriteria selesai:
- [ ] Semua tes ujung ke ujung dan regresi lulus
- [ ] Hasil uji manual HP dan tablet tercatat
- [ ] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy")
- [ ] KB-G
Bergantung pada: TASK-099, TASK-101

---

## G6 Pelanggan dan pertumbuhan

### TASK-110: API katalog publik dan kalkulator situs
Fitur: F-110
Tujuan: Angka di desainajadulu.com sama dengan sistem.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/api/v1/publik/`
Langkah:
1. Endpoint baca katalog aktif dan kalkulator tanpa login, dengan rate limit dan cache.
2. Panduan untuk menyambungkan situs yang sudah ada (repositori situs di luar repositori ini).
Kriteria selesai:
- [ ] Hanya produk `AKTIF` dengan harga disetujui yang keluar
- [ ] KB-S, KB-G
Bergantung pada: TASK-084

### TASK-111: Kanal digital
Fitur: F-111
Tujuan: Google Maps dan semua media sosial muncul di semua tempat yang ditetapkan.
Skill: Kerja Bertahap, Vercel React Best Practices, Material 3
Berkas/area: `server/src/modul/kanal`
Langkah:
1. Daftar kanal di pengaturan; kode sumber dari tautan WhatsApp; QR Google Maps di dokumen; permintaan ulasan saat selesai.
Kriteria selesai:
- [ ] Semua tempat di `kanal-digital.md` bagian 2 menampilkan kanal dari pengaturan
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-084

### TASK-112: Aplikasi member [menunggu keputusan D5]
Fitur: F-112
Tujuan: Pelanggan memantau pesanan dari aplikasi.
Skill: Kerja Bertahap, Material 3, Android Skills, Security Audit (sebelum rilis)
Berkas/area: `android/app-member`
Langkah:
1. Pecah menjadi task kecil setelah D5 diputuskan (cara masuk, daftar pesanan, detail, riwayat, pesan ulang).
Kriteria selesai:
- [ ] Ditetapkan di task pecahan
Bergantung pada: TASK-111, keputusan D5

### TASK-113: Fitur lanjutan
Fitur: F-113 sampai F-125
Tujuan: Fitur `LNJ` di PRD 4.29.
Skill: PRD Profesional (untuk merinci), lalu skill sesuai jenis task
Langkah:
1. Untuk setiap fitur, rinci dulu kebutuhan dan task dengan skill PRD Profesional, minta persetujuan Owner, lalu tambahkan task baru di berkas ini.
Bergantung pada: TASK-084 dan keputusan terkait

---

## G7 Toko online

Rincian, asumsi, dan blocker: `docs/toko-online.md`; keputusan: `docs/keputusan-terbuka.md` bagian T. Urutan relatif terhadap Jalur cepat POS menunggu T1.

### TASK-130: Toko online pelanggan (data contoh DEMO)
Fitur: Toko online (permintaan Owner 10 Desember 2026)
Tujuan: Pelanggan bisa menelusuri katalog, meminta penawaran, mengisi keranjang, checkout transfer/QRIS, dan melihat status bayar, dengan data contoh berlabel DEMO.
Skill: Kerja Bertahap, Keputusan Mandiri, Vercel React Best Practices, Unslop Anything
Berkas/area: `server/src/kontrak/toko/`, `server/src/modul/toko/`, `server/src/app/(toko)/toko/`
Langkah:
1. Kontrak `toko`: beranda, katalog, detail, checkout, status pesanan, unggah bukti, permintaan penawaran; data contoh lolos skema.
2. Logika murni: syarat siap beli, keranjang terpisah (siap beli vs penawaran), syarat checkout, perpindahan status bayar (unggah bukti → `MENUNGGU_VERIFIKASI`, tidak pernah lunas), validasi berkas referensi.
3. Layar mobile-first: beranda, katalog dan pencarian dengan filter, detail, form minta penawaran, keranjang, checkout, status pesanan; keadaan memuat, kosong, galat, sukses, luring.
Kriteria selesai:
- [ ] Nilai yang belum diatur tampil "Belum diatur"; tidak ada rekening, QRIS, harga, atau testimoni karangan
- [ ] Unggah bukti tidak pernah menghasilkan status lunas (tes)
- [ ] KB-F, KB-L, KB-G

### TASK-131: Persetujuan penawaran, akun member, poin, Bantuan (data contoh)
Langkah: layar penawaran (rincian, DP, sisa, masa berlaku, revisi), setujui/tolak; akun (profil, persetujuan komunikasi terpisah, riwayat, poin, tier, voucher, aturan); Bantuan/FAQ dari teks pengaturan.
Kriteria selesai: KB-F, KB-L, KB-G
Bergantung pada: TASK-130

### TASK-132: Panel staf toko (web)
Langkah: daftar pesanan online dan permintaan penawaran; verifikasi dengan empat hasil (T10) dan konfirmasi; kasus kurang/lebih/ganda/batal/refund; catatan internal; riwayat status; nota; rekonsiliasi harian dan ekspor CSV; checklist konfigurasi sebelum produksi.
Kriteria selesai: KB-F, KB-L, KB-G
Bergantung pada: TASK-130

### TASK-133: Panel member dan CRM (web)
Langkah: wizard aturan program; profil pelanggan terpadu; segmen dengan dasar yang terlihat; pusat persetujuan; draf kampanye (AI hanya menyarankan, manusia menyetujui); funnel terukur vs estimasi.
Kriteria selesai: KB-F, KB-L, KB-G

### TASK-134: Katalog dan pengaturan toko (server)
Langkah: kolom jenis jual, aturan bayar per produk, opsi wajib, foto; endpoint publik katalog (hanya `AKTIF`); pengaturan toko dengan riwayat.
Kriteria selesai: KB-S, KB-D, KB-K, KB-G
Bergantung pada: TASK-020, TASK-021, TASK-015, TASK-130

Catatan pelaksanaan (13 Desember 2026, tahap frontend):
- Belum ada layar admin untuk pengaturan toko, jadi sesuai alur Frontend → Backend task ini dimulai dengan layar data contoh: kontrak `toko-pengaturan` (`/api/v1/staf/toko/pengaturan`, `/api/v1/staf/toko/produk`), logika murni `src/modul/toko/pengaturan-toko.ts`, layar `/toko-online/pengaturan`, `/toko-online/produk`, dan `/toko-online/produk/{kode}`.
- Hak mengikuti keputusan N31: pembayaran, checkout, cara jual, aturan bayar, dan harga tambahan opsi hanya Owner; identitas, kontak, pengambilan, unggahan, dan isi produk Owner dan Manager. Setiap perubahan wajib beralasan dan tercatat di riwayat.
- Semua nilai yang belum diberikan Owner bernilai `null` dan tampil "Belum diatur". Checkout mode produksi ditolak sampai rekening atau QRIS, WhatsApp, alamat, batas bayar, dan teks kebijakan (T6) terisi. DP tidak boleh di bawah `dp_persen`.
- Tahap backend (tabel, migrasi, endpoint, endpoint publik katalog hanya `AKTIF`, unggah foto dan QRIS) dikerjakan setelah Owner menyetujui tampilan.

Tampilan frontend disetujui Owner 13 Desember 2026 ("all task acc").

Catatan pelaksanaan (13 Desember 2026, tahap backend bagian 1: pengaturan dan produk toko untuk staf):
- Migrasi 0020 (semula 0018, dinomori ulang karena 0018 dan 0019 sudah dipakai TASK-024 dan TASK-070). `pengaturan_toko` menyimpan satu baris per bagian, berisi JSONB yang diperiksa skema kontrak; bagian CHECKOUT juga dijaga `CHECK` basis data. `riwayat_pengaturan_toko` append-only: menolak UPDATE, DELETE, dan TRUNCATE, dengan id `RPT-n` dari kolom identitas. `produk_toko` satu banding satu dengan `produk` (`RESTRICT`); aturan bayar DP disimpan dalam basis poin dengan `CHECK` kelengkapan. Foto, opsi, dan pilihan opsi diganti utuh setiap disimpan; harga tambahan disimpan sebagai `BIGINT` rupiah, `NULL` berarti belum diatur.
- Bagian pengaturan atau produk yang belum pernah disimpan tidak punya baris dan tampil dengan keadaan awal "Belum diatur". Tidak ada data awal yang ditanam lewat migrasi.
- Layanan `src/modul/toko/layanan-pengaturan-toko.ts` memakai aturan murni yang sama dengan layar data contoh. Setiap perubahan berjalan dalam satu transaksi, memakai kunci idempotensi, menulis riwayat (khusus pengaturan), dan mencatat jejak audit (`PENGATURAN_TOKO_DIUBAH`, `PRODUK_TOKO_ISI_DIUBAH`, `PRODUK_TOKO_PENJUALAN_DIUBAH`). Perubahan pengaturan diserialkan dengan kunci advisory transaksi.
- DP minimal dibaca dari pengaturan sistem `dp_persen`, bukan ditulis mati. Teks kebijakan (T6) belum ada di sistem (`KEBIJAKAN_TOKO_TERSEDIA = false`), jadi checkout produksi tetap tertutup sampai Owner mengisinya.
- Endpoint `GET`/`PUT /api/v1/staf/toko/pengaturan`, `GET /api/v1/staf/toko/produk`, dan `PUT /api/v1/staf/toko/produk/{kode}` hanya untuk Owner dan Manager. Bagian khusus Owner (N31) diperiksa di layanan.
- Layar `/toko-online/pengaturan` dan `/toko-online/produk` tersambung ke server pada sumber `api` (`repositori-pengaturan-toko-server.ts`).
- Diuji dengan tes integrasi `tes/integrasi/pengaturan-toko.test.ts` (10 tes): keadaan awal, hak N31, idempotensi, checkout produksi ditolak, riwayat tidak bisa diubah, harga tambahan bertahan saat isi diubah, produk belum aktif tidak bisa tampil, dan batasan basis data. Alur layar juga diuji manual pada sumber `api` dengan akun Owner dan Manager uji.
- Belum: endpoint publik katalog toko dari basis data (hanya `AKTIF`) di bagian 2. Unggah berkas foto dan gambar QRIS menunggu penyimpanan berkas (TASK-050); sampai itu tersedia, foto dan QRIS berupa alamat berkas.

Catatan pelaksanaan (14 Desember 2026, tahap backend bagian 2: katalog toko untuk pelanggan):
- Endpoint publik `GET /api/v1/toko/profil`, `GET /api/v1/toko/katalog`, dan `GET /api/v1/toko/katalog/{kode}` membaca basis data. Aturan murni ada di `src/modul/toko/katalog-publik.ts`, kueri di `layanan-katalog-publik.ts`.
- Produk tampil hanya bila `AKTIF` di katalog, ditandai tampil oleh staf, dan ringkasan serta deskripsinya terisi. Produk lain dijawab "tidak ditemukan", sama seperti kode yang tidak ada. Catatan izin foto dan data internal tidak ikut keluar.
- Harga hanya dari daftar harga yang disetujui dan berlaku hari ini. Keputusan mandiri: checkout memakai satu harga satuan, jadi harga hanya ditampilkan bila daftar harga berisi tepat satu tingkat untuk semua jumlah mulai 1. Harga bertingkat tidak diringkas menjadi satu angka. Produk dengan jumlah minimal pesanan (MOQ) di atas 1 belum bisa dibeli langsung karena kontrak checkout belum membawa jumlah minimal; pelanggan diarahkan ke penawaran. Dibuka kembali di TASK-135 bila checkout mendukung MOQ.
- Alasan "belum bisa dibeli" memakai bahasa pelanggan: harga belum diatur, harga bertingkat, jumlah minimal, aturan bayar belum diatur, harga pilihan belum diatur, dan pemesanan online ditutup.
- Halaman `/toko` memakai sumber `api` lewat `connection()` di dalam `Suspense`, sehingga build tidak butuh basis data. Bagian "Proyek custom" kini punya keadaan kosong seperti bagian "Siap dibeli".
- Diuji dengan tes integrasi `tes/integrasi/katalog-toko-publik.test.ts` (4 tes) dan tes unit `katalog-publik.test.ts`. Halaman `/toko`, detail produk, dan produk tersembunyi juga diperiksa manual pada sumber `api` dengan data uji.
- Belum: unggah berkas foto dan QRIS menunggu TASK-050. Keranjang, checkout, dan pesanan pelanggan masih data contoh sampai TASK-135.

### TASK-135: Checkout, bukti, verifikasi (server)
Langkah: checkout idempotent membuat pesanan + invoice; unggah bukti ke penyimpanan berkas; verifikasi dua orang; kasus khusus lewat pembalik dan nota kredit; jejak audit.
Kriteria selesai: KB-S, KB-D, KB-K, KB-G
Bergantung pada: TASK-034 sampai TASK-038, TASK-050, TASK-132

### TASK-136: Akun pelanggan dan persetujuan (server) [menunggu keputusan D5]
### TASK-137: Buku poin dan tier (server) [menunggu keputusan T13]
### TASK-138: CRM dan adapter kanal (server) [menunggu keputusan T7, T9]
### TASK-139: Antrean kasir dan adapter POS eksternal (server) [menunggu keputusan T8]
Rincian langkah keempat task ini dipecah setelah keputusannya keluar.

### TASK-140: Testing toko online
Langkah: Playwright dan tes integrasi untuk 10 kriteria penerimaan di `docs/toko-online.md` bagian 8.
Bergantung pada: TASK-134 sampai TASK-139

### TASK-141: Deploy toko [menunggu keputusan D2, T2, G1]
Langkah: staging dengan data DEMO; produksi hanya dengan persetujuan Owner setelah Security Audit.
Bergantung pada: TASK-140

### TASK-142: Bukti bayar lewat WhatsApp dan pencatatan oleh staf
Fitur: permintaan Owner 11 Desember 2026
Tujuan: Pelanggan cukup menekan satu tombol untuk mengirim bukti ke WhatsApp resmi DAD (0812-3491-5936) dengan pesan yang sudah berisi rincian pesanan; staf mencatat bukti itu agar tetap lewat verifikasi.
Berkas/area: `server/src/modul/komunikasi/whatsapp.ts`, halaman `/toko/pesanan/[nomor]`, panel `/toko-online/[nomor]`, kontrak `toko-staf` (`POST /api/v1/staf/toko/pesanan/{nomor}/bukti-whatsapp`, kolom `saluran`)
Langkah:
1. Pesan bukti dan pesan tanya terisi otomatis: nomor pesanan, nama, rincian barang, total, nominal yang ditagih, metode, isian jam bayar dan nama pengirim, tautan status. Nomor WhatsApp pelanggan tidak ditulis. Pesanan DEMO diberi tanda uji coba di baris pertama.
2. Staf (Owner, Manager, Admin) mencatat bukti dari WhatsApp; hasilnya "Menunggu verifikasi" atas nama pencatat. Pencatat tidak bisa memverifikasinya sendiri; tidak pernah langsung lunas.
Kriteria selesai:
- [x] Tes unit pesan dan pencatatan; tes e2e pelanggan dan staf
- [x] Tinjauan Owner atas isi pesan (copywriting) dan layar (11 Desember 2026)
- [ ] Backend: endpoint dipenuhi server (bersama TASK-135) dan foto bukti tersimpan (TASK-050)
Bergantung pada: TASK-130, TASK-132

### TASK-143: Halaman masuk web manajemen
Fitur: F-010, F-011
Tujuan: Tim masuk ke web manajemen dengan akun sendiri, sehingga layar yang sudah tersambung ke server (mulai `/katalog`, TASK-021) bisa dipakai dengan data sungguhan.
Skill: Kerja Bertahap, UI UX Pro Max (hasil di `docs/desain/`), Unslop Anything, Vercel React Best Practices, Security Audit
Berkas/area: `server/src/app/(masuk)/`, `server/src/app/(kelola)/_umum/pelaku.ts`
Langkah:
1. Frontend: halaman masuk (nomor HP dan kata sandi), langkah verifikasi dua langkah, pesan galat dari kontrak akses; tangkapan layar untuk tinjauan Owner.
2. Backend: memakai `POST /api/v1/akses/masuk` dan cookie `httpOnly` yang sudah ada; tombol keluar; bilah samping dan `JagaAkses` membaca peran dari sesi saat sumber `api`, cookie peran contoh hanya untuk sumber `contoh`.
3. Tanpa sesi sah, semua halaman `(kelola)` mengarah ke halaman masuk.
Kriteria selesai:
- [x] Peran dan menu mengikuti sesi; tidak ada jalan membaca peran dari cookie contoh di sumber `api`
- [x] KB-F lalu KB-K, KB-S, KB-G
Bergantung pada: TASK-011, TASK-021
Catatan: task ini ditambahkan 13 Desember 2026 saat TASK-021, karena daftar task belum memuat halaman masuk web, padahal syarat KB-K (layar beralih ke API) membutuhkannya.

Catatan pelaksanaan (13 Desember 2026, tahap frontend):
- Halaman `/masuk` di grup rute `(masuk)`: nomor HP dan kata sandi, verifikasi dua langkah, dan pendaftaran aplikasi autentikator. Data contoh dari kontrak `akses`: Admin DEMO langsung masuk, Owner DEMO memakai kode 246810, Manager DEMO memperlihatkan langkah pendaftaran.
- Token sesi tidak pernah dikirim ke browser; aksi server yang memasang cookie. Di tahap frontend yang dipasang hanya cookie peran contoh; tahap backend memakai cookie sesi `httpOnly`.
- Parameter `lanjut` hanya menerima jalur di aplikasi ini (`tujuanSetelahMasuk`), agar halaman masuk tidak bisa dipakai mengalihkan ke situs lain. Nama perangkat untuk daftar sesi dibaca dari User-Agent (`namaPerangkatWeb`).
- Keputusan mandiri: pendaftaran autentikator di web memakai kunci penyiapan yang diketik dan tautan `otpauth://`, tanpa kode QR, agar tidak menambah dependensi. Kode QR bisa ditambahkan di tahap backend bila Owner menginginkannya.

Tampilan frontend disetujui Owner 13 Desember 2026 ("all task acc").

Catatan pelaksanaan (13 Desember 2026, tahap backend):
- Sumber `api`: halaman masuk memanggil layanan akses yang sama dengan `POST /api/v1/akses/*` (`repositori-masuk-server.ts`), jadi kunci 5 kali gagal, dua langkah Owner/Manager, dan jejak audit berlaku sama untuk web dan Android. Aksi server memasang cookie `dad_sesi` (`httpOnly`, `SameSite=Strict`, `Secure` di produksi, berlaku sampai sesi kedaluwarsa).
- Peran hanya dari sesi: `wajibPelaku()` dan `bacaPeran()` di `(kelola)/_umum/pelaku.ts` dipakai bilah samping, `JagaAkses`, Beranda, dan semua layar/aksi. Cookie peran contoh hanya dibaca pada sumber `contoh`; di sumber `api` cookie itu diabaikan (diuji: cookie `dad-peran-contoh=OWNER` tanpa sesi sah tetap dialihkan ke halaman masuk).
- Penjaga dua lapis: `src/proxy.ts` langsung mengalihkan halaman web manajemen tanpa cookie sesi ke `/masuk?lanjut=<asal>`; `wajibPelaku()` mengalihkan bila cookie ada tetapi sesi sudah kedaluwarsa, dicabut, atau palsu. Toko online, tautan status `/s/`, API, dan berkas statis tidak dijaga (`perluSesiWeb`).
- Tombol Keluar di header (nama dan peran pengguna di sebelahnya): mengakhiri sesi di server (tercatat `KELUAR` di jejak audit) lalu menghapus cookie, walau server gagal. Pada data contoh, pemilih peran contoh tetap ada di header.
- Diuji: tes integrasi `tes/integrasi/repositori-masuk-server.test.ts` (Admin langsung masuk, galat jadi pesan layar, Owner mendaftar dan memverifikasi TOTP), unit `perluSesiWeb`/`alamatMasuk`, e2e tombol keluar, dan uji manual sumber `api` dengan basis data tes (salah sandi, masuk, halaman tujuan, header, keluar, cookie palsu).
- Keputusan mandiri: `SameSite=Strict` disamakan dengan cookie API (TASK-011). Akibatnya, tautan ke web manajemen yang dibuka dari aplikasi lain (misalnya WhatsApp) meminta masuk lagi pada buka pertama; dipilih karena lebih aman terhadap CSRF (pemalsuan permintaan lintas situs).
- Catatan untuk rilis produksi: layar pengguna, pengaturan, persetujuan, member/CRM, panel toko, dan pengaturan toko masih memakai repositori contoh walau sumbernya `api`, sampai tahap backend masing-masing (mulai TASK-134). Rilis produksi baru diusulkan setelah layar-layar itu tersambung.
