# Workflow Tim Desain Aja Dulu

**Versi:** 1.0 (draf, menunggu persetujuan Owner)
**Dasar:** `docs/bisnis/03-sop-operasional.md`, disesuaikan dengan tim yang ada.
**Tanggal:** 6 Desember 2026

Setiap pesanan punya **satu status** di aplikasi, dan setiap status punya **satu penanggung jawab**. Pertanyaan "pesanan ini sudah sampai mana" dijawab aplikasi, bukan chat.

Bagian yang ditandai **(usulan)** belum diputuskan Owner. Daftarnya ada di bagian 9.

---

## 1. Prinsip kerja

1. **Tidak ada pesanan tanpa catatan.** Pesanan lisan atau lewat chat wajib dicatat di aplikasi sebelum dikerjakan.
2. **Tidak ada produksi tanpa DP 50% terverifikasi.** Bukti transfer dicocokkan dengan mutasi rekening, bukan tangkapan layar.
3. **Uang diterima dan diverifikasi oleh dua orang berbeda.** Ayura menerima dan mencatat, Ananda memverifikasi.
4. **Perubahan setelah disetujui lewat perubahan order resmi**, karena bisa mengubah harga dan jadwal.
5. **Setiap tahap penting punya bukti**: file desain final, foto QC, foto serah terima.
6. **Satu akun untuk satu orang.** Akun bersama tidak diizinkan.

---

## 2. Peran dan tanggung jawab

| Orang | Peran | Tanggung jawab di sistem | Tidak boleh |
|---|---|---|---|
| Surya | Owner, CEO | Menyetujui harga, diskon di atas batas, pembatalan, refund, void; memantau laporan | — (semua tindakan tetap tercatat) |
| Ananda Syafira | Manager | Memverifikasi DP dan pelunasan, mencatat pengeluaran, memantau kinerja tim, menutup pesanan | Mengubah harga katalog tanpa persetujuan Owner |
| Ayura | Admin | Layanan pelanggan, kasir, penawaran, SPK, QC, menjadwalkan serah terima, tindak lanjut pelanggan | Memverifikasi pembayaran yang ia terima sendiri; mengubah harga katalog |
| Bima | Desainer | Desain, revisi, file siap cetak, proses cetak | Mengubah harga atau data pembayaran |
| Bunga | Periklanan | Konten promosi, media sosial, SEO; memantau sumber pelanggan | Mengubah pesanan atau pembayaran |
| Heru | Kepala produksi workshop | Mengatur dan mengerjakan SPK workshop, memperbarui status, foto progres, **QC dan serah terima pesanan workshop**, instalasi | Mengubah harga atau pembayaran |
| Tim workshop | Produksi workshop | Mengerjakan SPK, memperbarui status, mengunggah foto progres, instalasi | Mengubah harga atau pembayaran |

Matriks ini menjadi dasar hak akses aplikasi.

---

## 3. Alur pesanan utama

```mermaid
flowchart TD
    A[1. Inquiry dan brief<br/>Ayura] --> B[2. Penawaran<br/>Ayura]
    B -->|Diskon di atas batas| B2[Persetujuan<br/>Surya]
    B2 --> C
    B --> C[3. Tindak lanjut<br/>Ayura]
    C -->|Pelanggan setuju| D[4. DP 50%<br/>Ayura catat, Ananda verifikasi]
    C -->|Ditolak atau kedaluwarsa| X[Penawaran ditutup]
    D --> E[5. Desain dan revisi<br/>Bima]
    E -->|Pelanggan setuju desain| F[6. SPK dan produksi<br/>Bima atau tim workshop]
    F --> G[7. QC<br/>Ayura]
    G -->|Gagal| F
    G -->|Lulus| H[8. Pelunasan<br/>Ayura tagih, Ananda verifikasi]
    H --> I[9. Serah terima<br/>Ayura atau tim workshop]
    I --> J[10. Tutup pesanan<br/>Ananda]
```

### Rincian tiap tahap

| No | Tahap | Dikerjakan | Diperiksa | Yang dilakukan di aplikasi | Syarat lanjut |
|---|---|---|---|---|---|
| 1 | Inquiry dan brief | Ayura | — | Catat pelanggan, produk, jumlah, ukuran, bahan, finishing, tenggat, alamat, kebutuhan instalasi, file referensi, sumber pelanggan | Brief lengkap, atau daftar pertanyaan terbuka sudah dikirim |
| 2 | Penawaran | Ayura | Surya, bila diskon di atas batas | Buat penawaran dari katalog; harga custom diperiksa produksi; kirim lewat WhatsApp | Penawaran terkirim |
| 3 | Tindak lanjut | Ayura | — | Pengingat otomatis bila belum dijawab; catat hasil komunikasi | Pelanggan setuju, menolak, atau penawaran kedaluwarsa |
| 4 | DP 50% | Ayura mencatat | Ananda memverifikasi | Buat order dari penawaran; unggah bukti; Ananda cocokkan dengan mutasi rekening | DP terverifikasi |
| 5 | Desain dan revisi | Bima | Pelanggan menyetujui lewat tautan status | Unggah draf; catat setiap revisi dan jumlahnya; simpan file final | Pelanggan menyetujui desain final |
| 6 | SPK dan produksi | Ayura membuat SPK; Bima (cetak) atau Heru dan tim workshop (fabrikasi) mengerjakan | Heru (workshop) | Terbitkan SPK dengan spesifikasi final; perbarui status; catat kendala; unggah foto progres | Produksi selesai |
| 7 | QC | Ayura (printshop); Heru (workshop) | — | Isi checklist QC produk; unggah foto; tandai lulus, perbaiki, atau tolak | Lulus QC; hasil "tolak" diputuskan Manager atau Owner |
| 8 | Pelunasan | Ayura menagih | Ananda memverifikasi | Terbitkan invoice; kirim tautan invoice ke pelanggan | Lunas terverifikasi, atau termin lain yang disetujui |
| 9 | Serah terima | Ayura (printshop, ambil di toko); Heru (workshop, kirim dan instalasi) | Pelanggan | Jadwalkan; periksa jumlah dan kondisi; foto sebelum dan sesudah; tanda terima | Bukti serah terima tersimpan |
| 10 | Tutup pesanan | Ananda | — | Jalankan checklist tutup order SOP | Semua dokumen dan saldo lengkap |

### Status pesanan

Satu daftar status untuk menggantikan dua versi yang berbeda di SOP dan blueprint (keputusan A1 dan A2):

| Status | Artinya | Warna indikator |
|---|---|---|
| `INQUIRY` | Brief sedang dikumpulkan | Abu-abu |
| `PENAWARAN_TERKIRIM` | Menunggu jawaban pelanggan | Oranye |
| `MENUNGGU_DP` | Pelanggan setuju, DP belum terverifikasi | Oranye |
| `PROSES_DESAIN` | DP terverifikasi, desain dikerjakan | Teal |
| `MENUNGGU_PERSETUJUAN_DESAIN` | Draf dikirim ke pelanggan | Oranye |
| `PRODUKSI` | SPK aktif, sedang dikerjakan | Teal |
| `QC` | Menunggu pemeriksaan | Teal |
| `PERBAIKAN` | Gagal QC, sedang diperbaiki | Merah |
| `MENUNGGU_PELUNASAN` | Lulus QC, belum lunas | Oranye |
| `SIAP_DISERAHKAN` | Lunas, menunggu diambil atau dikirim | Hijau |
| `SELESAI` | Serah terima selesai, pesanan ditutup | Hijau |
| `DIBATALKAN` | Dibatalkan dengan alasan dan persetujuan | Abu-abu |

Kode warna lengkap: `docs/desain/arah-visual.md` bagian 2.

Pesanan yang melewati tenggat diberi tanda **Terlambat** apa pun statusnya.

---

## 4. Alur khusus

### 4.1 Pesanan langsung di kasir

Untuk produk siap cepat yang bisa dipesan satuan (stempel, ID card instan, sticker per lembar):

1. Ayura mencatat pesanan di kasir.
2. Pelanggan membayar **lunas** di depan.
3. Bima mencetak; Ayura memeriksa hasil.
4. Serah terima langsung; struk dicetak.

Pengecualian dari aturan DP 50% ini sudah disetujui Owner (keputusan E3, 6 Desember 2026).

### 4.2 Revisi desain

1. Pelanggan meminta revisi lewat tautan status atau WhatsApp; Ayura mencatatnya di aplikasi.
2. Aplikasi menghitung jumlah revisi terhadap batas di penawaran.
3. Revisi di atas batas: Ayura membuat biaya tambahan dan meminta persetujuan pelanggan sebelum Bima mengerjakan.

### 4.3 Perubahan order setelah disetujui

1. Ayura mencatat permintaan perubahan.
2. Bima atau tim workshop menilai dampaknya pada bahan, biaya, jadwal, dan pekerjaan yang sudah jalan.
3. Ayura membuat penawaran revisi.
4. Pelanggan menyetujui revisi, lalu Surya menyetujui **setiap** perubahan order (N67).
5. Selama belum disetujui dan diterapkan, produksi tetap memakai spesifikasi lama; setelah diterapkan, produksi melanjutkan dengan spesifikasi baru dan kekurangan DP ditagih lewat invoice selisih.

### 4.4 Komplain dan garansi

1. Ayura mencatat keluhan, nomor pesanan, foto bukti, dan dampaknya.
2. Ayura mengelompokkan penyebab: desain, bahan, produksi, pengiriman, instalasi, atau pemakaian.
3. Ananda menetapkan tindakan; Surya bila perlu biaya atau refund.
4. Perbaikan dikerjakan seperti SPK biasa dan melewati QC.
5. Komplain ditutup dengan bukti penyelesaian.

Garansi hanya sesuai ketentuan tertulis di penawaran atau invoice.

### 4.5 Pembatalan dan refund

1. Ayura mencatat permintaan dan alasan.
2. Aplikasi menampilkan pekerjaan dan biaya yang sudah keluar.
3. Surya memutuskan besar refund.
4. Ananda memproses dan mencatat refund yang merujuk ke pembayaran asal.
5. Data tidak dihapus; pesanan berstatus `DIBATALKAN`.

---

## 5. Rutinitas harian per orang

### Surya (Owner)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Ringkasan: omzet kemarin, pesanan baru, pesanan terlambat, piutang |
| Kapan saja | Notifikasi persetujuan: diskon, perubahan harga, pembatalan, refund |
| Mingguan | Laporan penjualan per kategori, penawaran menang dan kalah, keterlambatan |

### Ananda (Manager)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Cocokkan DP dan pelunasan yang menunggu verifikasi dengan mutasi rekening |
| Siang | Pantau beban kerja Bima dan tim workshop; tindak lanjuti kendala produksi |
| Sore | Catat pengeluaran hari ini; tutup pesanan yang sudah lengkap |
| Mingguan | Rekonsiliasi kas dan rekening; laporan ke Owner |

### Ayura (Admin)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Buka toko | Daftar tindak lanjut hari ini; pesanan jatuh tempo; siap diambil |
| Sepanjang hari | Layani pelanggan dan kasir; buat penawaran; catat DP; terbitkan SPK |
| Saat produksi selesai | QC dengan checklist dan foto; kirim tagihan pelunasan |
| Sebelum tutup | Pastikan semua pesanan hari ini tercatat dan statusnya benar |

### Bima (Desainer)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Antrean desain diurutkan tenggat; revisi yang masuk |
| Sepanjang hari | Unggah draf, tandai siap ditinjau pelanggan, kerjakan revisi |
| Setelah desain disetujui | Siapkan file siap cetak; perbarui status produksi cetak |

### Bunga (Periklanan)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Mingguan | Jumlah pelanggan dan pesanan per sumber (Instagram, TikTok, Google, Facebook, datang langsung) |
| Saat membuat konten | Ambil produk, harga publik, dan portofolio terbaru dari katalog |

### Tim workshop

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Daftar SPK hari ini dan urutannya |
| Saat bekerja | Perbarui status, unggah foto progres, catat kendala |
| Saat instalasi | Foto sebelum dan sesudah, tanda terima pelanggan |

---

## 6. Persetujuan (approval)

Batas nominal belum ditentukan (keputusan A5).

| Kegiatan | Pengusul | Pemeriksa | Penyetuju |
|---|---|---|---|
| Diskon di atas batas | Ayura | Ananda | Surya |
| Perubahan harga katalog | Ayura atau Ananda | Ananda | Surya |
| Verifikasi DP dan pelunasan | Ayura | — | Ananda |
| Hasil QC "tolak" | Ayura | Ananda | Surya bila ada biaya |
| Setiap perubahan order (N67) | Ayura | Ananda | Surya |
| Pembatalan dan refund | Ayura | Ananda | Surya |
| Void transaksi | Ayura | Ananda | Surya |

Setiap persetujuan menyimpan pemohon, penyetuju, waktu, keputusan, alasan, dan lampiran.

---

## 7. Notifikasi otomatis

| Kejadian | Dikirim ke |
|---|---|
| Pesanan baru tercatat | Ananda |
| Bukti DP atau pelunasan diunggah | Ananda |
| DP terverifikasi | Ayura, Bima |
| Pelanggan meminta revisi | Bima |
| Pelanggan menyetujui desain | Ayura, tim produksi |
| SPK baru | Bima (cetak) atau Heru dan tim workshop |
| Produksi selesai | Ayura (QC printshop) atau Heru (QC workshop) |
| Gagal QC | Pembuat produk, Ananda |
| Persetujuan dibutuhkan | Surya |
| Penawaran belum dijawab lewat batas waktu | Ayura |
| Pesanan mendekati atau melewati tenggat | Ayura, Ananda |
| Status pesanan berubah | Pelanggan (lewat tautan status atau WhatsApp) |

---

## 8. Yang dilihat pelanggan

| Tahap | Pelanggan melihat |
|---|---|
| Penawaran | Rincian harga, masa berlaku, termin pembayaran |
| Setelah DP | Status pesanan dan perkiraan selesai |
| Desain | Draf desain, tombol setuju atau minta revisi, sisa jatah revisi |
| Produksi sampai siap | Status terkini dan foto progres (untuk workshop) |
| Pelunasan | Invoice online dan sisa tagihan |
| Selesai | Riwayat pesanan, garansi, dan tombol pesan ulang |

---

## 9. Keputusan yang dibutuhkan untuk workflow ini

| No | Hal | Status |
|---|---|---|
| A1, A2 | Menyetujui daftar status pesanan di bagian 3 | **Diputuskan:** disetujui |
| A5 | Batas nominal diskon, refund, dan perubahan order | **Diputuskan:** di atas Rp30.000 |
| E1 | Jumlah dan nama anggota tim workshop; siapa kepala produksi | **Diputuskan:** kepala produksi Heru; anggota lain perlu dikonfirmasi |
| E2 | Pembagian beban Ayura: apakah QC atau serah terima workshop dipegang kepala produksi | **Diputuskan:** dipegang kepala produksi |
| E3 | Pesanan langsung di kasir boleh lunas tanpa alur DP | **Diputuskan:** lunas di depan |
| E4 | Batas jumlah revisi desain per jenis produk | **Diputuskan:** printshop 3 kali; desain 3D 2 kali |
| E5 | Batas waktu tindak lanjut penawaran sebelum pengingat muncul | **Diputuskan:** 1 hari |
