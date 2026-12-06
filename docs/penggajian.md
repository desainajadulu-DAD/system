# Penggajian dan Absensi: Riset Aturan dan Rancangan Fitur

**Versi:** 1.0 (draf, menunggu keputusan Owner)
**Tanggal riset:** 6 Desember 2026
**Penting:** dokumen ini bukan nasihat hukum atau pajak. Angka dan aturan wajib dikonfirmasi ke Disnaker Kota Tebing Tinggi, BPJS, dan konsultan pajak sebelum penggajian pertama dijalankan.

---

## 1. Keputusan Owner (6 Desember 2026)

| Hal | Keputusan |
|---|---|
| Cara hitung | Semua karyawan dibayar harian sesuai jumlah hadir |
| Status karyawan | Training dan tetap |
| Komponen | Upah harian, lembur, potongan telat atau tidak hadir |
| BPJS dan PPh 21 | Tidak dipilih |
| Hari dan jam kerja | Senin–Sabtu, 08.00–18.00; Minggu libur |
| Toleransi terlambat | Tidak ada |
| Fitur | Karyawan melihat gajinya sendiri dan mengekspor slip PDF |

---

## 2. Aturan yang berlaku (ringkas)

### 2.1 Undang-undang baru

UU No. 27 Tahun 2026 tentang Pelindungan Ketenagakerjaan berlaku sejak 28 Oktober 2026 dan mencabut UU 13/2003 serta klaster ketenagakerjaan UU Cipta Kerja. Peraturan pelaksana lama (antara lain PP 35/2021 dan PP 36/2021) tetap berlaku sepanjang tidak bertentangan. Aturan pelaksana baru harus terbit paling lambat 28 Oktober 2027.

**Akibat untuk aplikasi:** tarif, rumus, dan batas **tidak boleh ditulis mati di kode**. Semuanya menjadi pengaturan yang bisa diubah Owner bila aturan berubah.

### 2.2 Tabel aturan

| Hal | Aturan | Sumber |
|---|---|---|
| Upah minimum Kota Tebing Tinggi 2026 | Rp3.229.957,70 per bulan | Keputusan Gubernur Sumut (dilaporkan detikSumut, 26 Des 2025) |
| Upah harian | Untuk 6 hari kerja: upah sebulan dibagi 25. Pada UMK = sekitar Rp129.198 per hari | PP 36/2021 |
| Larangan di bawah minimum | Pengusaha dilarang membayar di bawah upah minimum | UU 27/2026 Pasal 140 |
| Usaha mikro dan kecil | Boleh menyepakati upah paling sedikit 50% upah minimum | UU 27/2026 Pasal 144 (menurut ringkasan firma hukum; perlu dicek teks resmi dan syaratnya) |
| Waktu kerja normal | 7 jam sehari dan 40 jam seminggu untuk 6 hari kerja | PP 35/2021; batas 40 jam tetap di UU 27/2026 |
| Lembur | Maksimal 4 jam sehari dan 18 jam seminggu, dengan persetujuan pekerja | PP 35/2021 Pasal 26; UU 27/2026 |
| Upah lembur hari kerja | Upah sejam = 1/173 upah sebulan; jam pertama 1,5×, jam berikutnya 2× | PP 35/2021 Pasal 31 |
| Pekerja harian | Hanya untuk bekerja kurang dari 21 hari sebulan; bila 21 hari atau lebih selama 3 bulan berturut-turut, demi hukum menjadi karyawan tetap (PKWTT) | PP 35/2021 Pasal 10 |
| Masa percobaan (training) | Hanya untuk karyawan tetap (PKWTT), paling lama 3 bulan, dicantumkan di perjanjian kerja, upah tidak boleh di bawah minimum | UU 27/2026 Pasal 92 ayat (1); UU 13/2003 Pasal 60 (lama) |
| Potongan telat | Boleh sebagai denda bila diatur tegas di perjanjian kerja atau peraturan perusahaan; total semua potongan paling banyak 50% dari setiap pembayaran upah | PP 36/2021 Pasal 59, 63, 65 |
| BPJS usaha kecil | Pekerja usaha mikro dan kecil diikutkan sekurang-kurangnya jaminan kesehatan, JKK, JHT, dan JKM | Permenaker (BN 2021 No. 300) |
| PPh 21 pegawai harian | Penghasilan sampai Rp450.000 per hari: tarif 0%; di atas itu sampai Rp2.500.000: 0,5% | PP 58/2023, PMK 168/2023 |
| Data gaji, swafoto, lokasi | Data pribadi; wajib pemberitahuan dan pengamanan | UU 27/2022 (PDP) |

---

## 3. Risiko dari keputusan saat ini

| No | Keputusan | Risiko | Saran yang aman |
|---|---|---|---|
| R1 | Jam 08.00–18.00, 6 hari | Dengan istirahat 1 jam, kerja efektif 9 jam sehari, **2 jam di atas jam normal setiap hari**. Itu lembur wajib dibayar dan perlu persetujuan. Pada UMK, kira-kira Rp65.346 per orang per hari, atau sekitar **Rp1,63 juta per orang per bulan** | Pilih salah satu: (a) jam kerja 7 jam efektif, misalnya 08.00–16.00 dengan istirahat 1 jam; (b) sistem shift; atau (c) tetap 08.00–18.00 dan lembur 2 jam dibayar serta disetujui tertulis |
| R2 | Semua karyawan harian | Karyawan yang masuk 6 hari seminggu bekerja sekitar 25 hari sebulan. Setelah 3 bulan, statusnya **otomatis karyawan tetap** menurut hukum, apa pun sebutannya di aplikasi | Karyawan rutin dicatat sebagai karyawan tetap dengan upah bulanan; ketidakhadiran tanpa izin tidak dibayar sesuai perjanjian. Status harian hanya untuk pekerja lepas yang benar-benar kurang dari 21 hari sebulan |
| R3 | Status training | Masa percobaan hanya untuk karyawan tetap, paling lama 3 bulan, dan upah tetap minimal UMK | Aplikasi mengisi tanggal akhir training otomatis paling lama 3 bulan dan memberi peringatan bila upah di bawah batas |
| R4 | Tanpa BPJS | Usaha kecil tetap wajib mendaftarkan pekerja ke jaminan kesehatan, JKK, JHT, dan JKM | Aplikasi menyediakan komponen BPJS; nilainya diisi setelah pendaftaran |
| R5 | Tanpa PPh 21 | Pada upah sekitar UMK, pajak umumnya 0%, tetapi tetap perlu dihitung dan dicatat | Aplikasi menghitung otomatis; hasil Rp0 tetap tercatat; konfirmasi ke konsultan pajak |
| R6 | Potongan telat tanpa toleransi | Sah hanya bila tertulis di perjanjian kerja atau peraturan perusahaan; total potongan maksimal 50% | Owner menyusun peraturan perusahaan tertulis; aplikasi menolak potongan yang melebihi 50% |
| R7 | Upah harian di bawah minimum | Dilarang, kecuali memenuhi pengecualian usaha mikro dan kecil yang disepakati | Aplikasi memberi peringatan bila upah di bawah UMK; pengecualian hanya bila ada kesepakatan tertulis yang diunggah |

---

## 4. Rancangan fitur penggajian

### 4.1 Data karyawan

| Field | Keterangan |
|---|---|
| Nama, peran, kontak | Dari data pengguna |
| Jenis hubungan kerja | Tetap (PKWTT), kontrak (PKWT), harian lepas |
| Status | Training (masa percobaan) atau tetap |
| Tanggal mulai, tanggal akhir training | Akhir training otomatis paling lama 3 bulan |
| Dasar upah | Bulanan atau harian |
| Nilai upah | Bilangan bulat rupiah; peringatan bila di bawah UMK |
| Dokumen | Perjanjian kerja, kesepakatan upah (bila ada) |
| Kepesertaan BPJS | Nomor dan program yang diikuti |

### 4.2 Pengaturan (diubah Owner, tidak ditulis mati)

- UMK berlaku dan tanggal berlakunya
- Hari dan jam kerja, waktu istirahat, toleransi terlambat
- Pembagi upah harian (25 atau 21) dan pembagi upah sejam (173)
- Tarif lembur, batas lembur harian dan mingguan
- Aturan potongan telat dan tidak hadir (dari peraturan perusahaan)
- Batas total potongan (50%)
- Komponen BPJS dan PPh 21

### 4.3 Rumus

```text
Upah periode (harian)  = upah harian × hari hadir sah
Upah periode (bulanan) = upah bulanan − (upah harian × hari tidak hadir tanpa izin)
Upah sejam             = upah sebulan ÷ 173
Lembur hari kerja      = upah sejam × (1,5 untuk jam pertama + 2 untuk tiap jam berikutnya)
Potongan telat         = sesuai peraturan perusahaan
Total potongan         ≤ 50% dari upah yang dibayarkan
Gaji bersih            = upah periode + lembur − potongan − iuran BPJS pekerja − PPh 21
```

Lembur hanya dihitung bila ada **persetujuan lembur** di aplikasi sebelum jam lembur dimulai.

### 4.4 Alur penggajian

1. Periode ditutup; absensi dan lembur terkunci.
2. Sistem menghitung draf gaji tiap karyawan.
3. Ananda memeriksa; perbaikan absensi lewat pengajuan koreksi dengan alasan.
4. Surya menyetujui.
5. Slip terbit dan terkunci; karyawan menerima notifikasi.
6. Pembayaran dicatat dengan bukti transfer.

### 4.5 Slip gaji PDF

Isi: identitas usaha dan logo, nama dan status karyawan, periode, hari hadir, izin, sakit, alpa, terlambat, jam lembur, rincian upah, lembur, potongan beserta alasannya, BPJS, PPh 21, gaji bersih, tanggal bayar, nomor slip.

- Karyawan hanya melihat dan mengunduh slip miliknya.
- Slip terbit tidak bisa diedit; koreksi lewat slip koreksi yang merujuk slip asal.
- Setiap akses ke data gaji tercatat di jejak audit.

### 4.6 Peringatan otomatis

- Upah di bawah UMK.
- Training melewati 3 bulan.
- Karyawan harian bekerja 21 hari atau lebih dalam sebulan (dan hitungan bulan berturut-turutnya).
- Lembur melewati 4 jam sehari atau 18 jam seminggu.
- Lembur tanpa persetujuan.
- Total potongan melewati 50%.

---

## 5. Keputusan yang dibutuhkan

| No | Hal | Pilihan |
|---|---|---|
| L1a | Dasar upah karyawan rutin | Tetap harian sesuai keputusan, atau bulanan dengan potongan tidak hadir (disarankan, lihat R2) |
| L2a | Jam kerja | 7 jam efektif, shift, atau 08.00–18.00 dengan lembur 2 jam dibayar (lihat R1) |
| L3a | BPJS | Mendaftarkan karyawan (disarankan, lihat R4) |
| L5 | Peraturan perusahaan tertulis | Disusun untuk dasar potongan telat dan tidak hadir |
| L6 | Konfirmasi | Disnaker Kota Tebing Tinggi, BPJS, dan konsultan pajak |

---

## Sumber

- UMK Sumut 2026: https://www.detik.com/sumut/berita/d-8278149/daftar-umk-tahun-2026-33-kabupaten-kota-di-sumut-segini-besarannya
- UU 27/2026: https://jdih.kemnaker.go.id/peraturan/detail/3126/undang-undang-nomor-27-tahun-2026 dan https://www.fortuneidn.com/business/uu-nomor-27-tahun-2026-resmi-berlaku-d7w02-00-lflgw-3ftg0m/amp
- Ringkasan pasal UU 27/2026: https://siplawfirm.id/id/publikasi/uu-27-2026-perubahan-ketenagakerjaan-perusahaan-pekerja
- Masa percobaan: https://www.hukumonline.com/klinik/a/bolehkah-ada-masa-percobaan-pkwt-lt62a8cadf0ce0d/
- Lembur dan waktu kerja: https://www.hukumonline.com/klinik/a/batas-dan-regulasi-lembur-perusahaan-cl4293/
- Upah harian dan pekerja harian: https://www.hukumonline.com/klinik/a/ini-bedanya-pekerja-harian-lepas-dengan-pekerja-bulanan-cl4436/
- Potongan upah: https://www.hukumonline.com/klinik/a/gaji-dipotong-karena-terlambat-masuk-kerja-lt52fc407948dc9
- BPJS usaha mikro dan kecil: https://peraturan.go.id/files/bn300+-2021.pdf
- PPh 21 pegawai tidak tetap: https://www.online-pajak.com/tentang-pph21/pph-21-pegawai-tidak-tetap
