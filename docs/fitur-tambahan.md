# Fitur Tambahan: Kepatuhan SOP, Absensi, Penggajian, dan Lainnya

**Versi:** 1.0 (disetujui Owner, 6 Desember 2026)
**Prinsip:** sistem membuat mengikuti SOP menjadi cara kerja termudah, bukan sekadar alat mengawasi.

---

## 1. Pembagian tahap

| Tahap | Fitur |
|---|---|
| **MVP** | Absensi dasar, checklist buka dan tutup toko, cadangan data harian, keamanan akun, kalkulator harga otomatis |
| **Bulan kedua** | Kalender kapasitas produksi, arsip desain pelanggan, stok bahan kritis, pengeluaran dan kas kecil, survei kepuasan, penggajian (setelah aturan diriset) |
| **Lanjutan** | Pencatat waktu per SPK, kinerja karyawan, pustaka SOP dan kuis, pengingat garansi dan perawatan, jadwal servis mesin, laba per pesanan, kesiapan banyak cabang |

---

## 2. Absensi

### MVP

- Absen masuk dan pulang dari aplikasi dengan swafoto dan lokasi; sah hanya di area toko atau workshop.
- Absen di lokasi proyek untuk Heru dan tim saat survei atau instalasi, terhubung ke SPK.
- Pengajuan izin, sakit, dan cuti dari HP; disetujui Ananda.
- Rekap bulanan kehadiran, keterlambatan, dan lembur; bisa diekspor.

### Aturan privasi

- Lokasi hanya diambil saat absen, tidak dilacak terus-menerus.
- Karyawan diberi tahu tertulis data apa yang dicatat dan untuk apa (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi).
- Swafoto dan lokasi hanya bisa dilihat Ananda dan Surya.

Jam kerja, toleransi terlambat, dan lembur menunggu keputusan L2.

---

## 3. Checklist SOP harian (MVP)

| Checklist | Pelaksana | Isi |
|---|---|---|
| Buka toko | Ayura | Hitung modal kasir, cek printer struk, cek pesanan jatuh tempo hari ini |
| Tutup toko | Ayura, diverifikasi Ananda | Tutup kasir, semua pesanan hari ini tercatat, status benar |
| Workshop harian | Heru | Cek alat dan mesin, kebersihan, keselamatan kerja |

Butir checklist bisa wajib foto. Checklist yang belum selesai muncul sebagai pengingat ke pelaksana dan Ananda.

---

## 4. SOP tertanam di aplikasi

Sudah dirancang di dokumen lain dan berlaku sejak MVP:

- Produksi terkunci sebelum DP terverifikasi (`docs/alur-pembayaran.md`).
- QC wajib checklist dan foto (`docs/workflow-tim.md`).
- Serah terima terkunci sebelum lunas.
- Persetujuan Owner untuk diskon, refund, dan perubahan harga di atas Rp30.000.

---

## 5. Pelindung usaha (MVP)

| Fitur | Isi |
|---|---|
| Cadangan data harian | Otomatis, disimpan terpisah dari server, pemulihan diuji berkala |
| Keamanan akun | Login PIN atau sidik jari; akun bisa diblokir jarak jauh; verifikasi dua langkah untuk Surya dan Ananda |
| Kalkulator harga | Harga dihitung dari katalog: luas untuk banner, lembar untuk stiker, jumlah dan MOQ untuk produk lain |

---

## 6. Penggajian (bulan kedua, menunggu riset dan keputusan)

Permintaan Owner:

- Karyawan bisa melihat gajinya sendiri di aplikasi.
- Slip gaji bisa diekspor ke PDF.
- Gaji dihitung sesuai absensi.
- Status karyawan bisa diisi: **training** atau **tetap**.

Aturan awal:

- Karyawan hanya bisa melihat slip miliknya sendiri; Ananda dan Surya melihat semua.
- Data gaji termasuk data pribadi yang dilindungi; akses dicatat di jejak audit.
- Slip yang sudah diterbitkan tidak diedit; koreksi lewat slip koreksi.

Sebelum dirancang rinci, perlu riset aturan ketenagakerjaan dan pajak yang berlaku (upah minimum Kota Tebing Tinggi, ketentuan masa percobaan, BPJS, PPh 21) dan keputusan L1–L3.

---

## 7. Saran lain

| Fitur | Manfaat | Tahap |
|---|---|---|
| Kalender kapasitas produksi | Tanggal janji ke pelanggan realistis | Bulan kedua |
| Arsip desain pelanggan | Pesanan ulang tanpa desain dari awal | Bulan kedua |
| Stok bahan kritis | Peringatan bahan utama hampir habis | Bulan kedua |
| Pengeluaran dan kas kecil | Dasar laporan laba rugi sederhana | Bulan kedua |
| Survei kepuasan pelanggan | Tahu apa yang perlu diperbaiki | Bulan kedua |
| Pencatat waktu per SPK | Jam kerja per produk, dasar HPP | Lanjutan |
| Kinerja karyawan | Penilaian adil dari data kerja | Lanjutan |
| Pustaka SOP dan kuis | Pelatihan dan karyawan baru | Lanjutan |
| Pengingat garansi dan perawatan | Pesanan berulang dari pelanggan lama | Lanjutan |
| Jadwal servis mesin dan alat | Mesin tidak rusak saat ramai | Lanjutan |
| Laba per pesanan | Tahu produk paling menguntungkan | Lanjutan |
| Kesiapan banyak cabang | Cabang baru tanpa bangun ulang | Lanjutan |
