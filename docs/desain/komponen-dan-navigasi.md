# Komponen UI dan Aturan Navigasi DAD

**Versi:** 1.0 (permintaan Owner, 6 Desember 2026)
**Berlaku untuk:** aplikasi Android, web manajemen, portal pelanggan.
**Pasangan dokumen:** `docs/desain/arah-visual.md` (warna, font, animasi).

Dua aturan wajib:

1. **Komponen lengkap.** Setiap komponen di daftar ini dibuat beserta semua keadaannya sebelum dipakai di layar.
2. **Kembali ke menu sebelumnya.** Tombol kembali selalu membawa pengguna ke layar yang dibuka tepat sebelumnya, dengan keadaan yang sama seperti saat ditinggalkan.

---

## 1. Keadaan wajib setiap komponen

Tidak ada komponen yang dianggap selesai sebelum semua keadaan yang relevan dibuat dan diuji.

| Keadaan | Contoh |
|---|---|
| Normal | Tombol siap ditekan |
| Ditekan | Mengecil sedikit (lihat animasi) |
| Fokus | Garis tepi terlihat saat dipilih dengan keyboard atau pembaca layar |
| Nonaktif | Pudar, tidak bisa ditekan, ada alasan bila relevan |
| Memuat | Kerangka (skeleton) atau indikator di dalam tombol |
| Galat | Pesan jelas di dekat komponen, dalam bahasa Indonesia |
| Kosong | Penjelasan dan ajakan bertindak, bukan layar kosong |
| Berhasil | Tanda centang atau snackbar |

Aturan umum:

- Area sentuh minimal 48 × 48 dp di Android.
- Setiap ikon tanpa teks punya label untuk pembaca layar.
- Semua teks komponen berbahasa Indonesia.
- Semua warna mengikuti `docs/desain/arah-visual.md`.

---

## 2. Katalog komponen

### 2.1 Dasar

| Komponen | Keterangan |
|---|---|
| Tombol utama | Ungu, tulisan putih |
| Tombol kedua | Garis tepi atau latar teal dengan tulisan arang |
| Tombol teks | Untuk aksi ringan |
| Tombol ikon | Dengan label pembaca layar |
| Tombol aksi mengambang (FAB) | Aksi utama layar, misalnya "Pesanan baru" |
| Tombol WhatsApp satu ketuk | Membuka WhatsApp dengan pesan siap kirim |
| Kolom teks | Label di atas, petunjuk, pesan galat |
| Kolom rupiah | Pemisah ribuan otomatis, hanya bilangan bulat |
| Kolom nomor WhatsApp | Format Indonesia, validasi |
| Kolom ukuran | Panjang × lebar × tinggi dengan satuan |
| Pemilih tanggal dan jam | Format Indonesia |
| Pilihan tunggal dan ganda | Dropdown, radio, kotak centang |
| Sakelar | Hidup atau mati |
| Penambah jumlah | Tombol kurang dan tambah, mematuhi MOQ dan kelipatan |
| Unggah file dan foto | Dari galeri atau kamera, dengan pratinjau dan progres |
| Tanda tangan | Untuk serah terima |
| Kolom pencarian | Di setiap daftar dan pencarian global |

### 2.2 Tampilan data

| Komponen | Keterangan |
|---|---|
| Kartu ringkasan (KPI) | Angka odometer, ikon, label |
| Kartu pesanan | Nomor, pelanggan, produk, chip status, tenggat |
| Chip status | Warna sesuai tabel status |
| Lencana | Jumlah notifikasi, tanda Terlambat |
| Daftar | Dengan tarik untuk segarkan dan muat berikutnya |
| Tabel (web) | Urut, saring, kolom tetap, ekspor |
| Garis waktu pesanan | Tahap selesai, tahap sekarang, tahap berikutnya |
| Bilah progres | Produksi dan termin |
| Galeri foto | Foto QC, progres, serah terima, perbesar |
| Pratinjau dokumen | Penawaran, invoice, kuitansi, SPK |
| Grafik | Omzet, pesanan, sumber pelanggan |
| Avatar | Inisial dan warna per anggota tim |

### 2.3 Navigasi

| Komponen | Android | Web |
|---|---|---|
| Menu utama | Menu bawah | Sidebar bergaya dock |
| Bilah atas | Judul dan tombol kembali | Judul dan jejak lokasi (breadcrumb) |
| Tab | Ya | Ya |
| Pencarian global | Ikon cari | Pintasan ⌘K atau Ctrl+K |
| Menu tambahan | Ikon titik tiga | Ikon titik tiga |

### 2.4 Umpan balik dan lapisan

| Komponen | Keterangan |
|---|---|
| Snackbar dengan undo | Setelah aksi yang bisa dibatalkan |
| Dialog konfirmasi | Untuk aksi penting |
| Dialog berbahaya | Void, refund, pembatalan; wajib isi alasan |
| Bottom sheet (Android) dan side sheet (web) | Detail cepat dan formulir pendek |
| Kerangka memuat | Pengganti ikon berputar |
| Layar kosong | Penjelasan dan tombol aksi |
| Layar galat | Penjelasan dan tombol Coba lagi |
| Spanduk koneksi terputus | Muncul saat internet putus; data yang belum terkirim ditandai |
| Tanda berhasil | Centang dan getar ringan |
| Pusat notifikasi | Daftar notifikasi dan tanda sudah dibaca |

### 2.5 Komponen khusus bisnis DAD

| Komponen | Keterangan |
|---|---|
| Pemilih produk | Dari katalog P01–P12 dan W01–W06; varian, satuan, MOQ, kelipatan divalidasi |
| Penyusun penawaran | Baris produk, biaya tambahan, total, masa berlaku, termin |
| Kasir | Keranjang, papan angka, metode bayar, kembalian, cetak struk |
| Verifikasi pembayaran | Bukti transfer dan data mutasi berdampingan; tombol Terima atau Tolak dengan alasan |
| Kartu persetujuan | Untuk Surya: apa yang diminta, nilai, pemohon, Setujui atau Tolak |
| Checklist QC | Butir pemeriksaan, foto per butir, hasil Lulus, Perbaiki, Tolak |
| Papan produksi | Kolom per status, kartu bisa digeser (web dan tablet) |
| Antrean desain | Untuk Bima: urut tenggat, jumlah revisi |
| Tutup kasir | Saldo seharusnya, hasil hitung, selisih dan alasan |
| Tautan status pelanggan | Garis waktu, desain, pembayaran, bantuan |

---

## 3. Aturan navigasi: kembali ke menu sebelumnya

### 3.1 Aturan utama

1. **Tombol kembali di bilah atas, gerakan kembali Android, dan tombol kembali browser** selalu membawa ke layar yang dibuka tepat sebelumnya. Tidak pernah melompat ke Beranda atau menutup aplikasi tanpa alasan.
2. **Keadaan layar sebelumnya dipulihkan:** posisi gulir, tab yang aktif, saringan, kata pencarian, dan urutan daftar.
3. **Setelah menyimpan formulir**, pengguna kembali ke layar yang membuka formulir itu, data sudah diperbarui, dan muncul snackbar.

### 3.2 Kasus khusus

| Situasi | Perilaku tombol kembali |
|---|---|
| Bottom sheet, side sheet, atau dialog sedang terbuka | Menutup lapisan itu dulu, tetap di layar yang sama |
| Pencarian sedang aktif | Menutup pencarian, kembali ke daftar semula |
| Formulir berisi perubahan belum disimpan | Dialog "Buang perubahan?" dengan pilihan Simpan draf, Buang, Batal |
| Transaksi kasir belum selesai | Dialog konfirmasi; keranjang disimpan sebagai draf |
| Pindah antar menu bawah | Setiap menu menyimpan riwayatnya sendiri; kembali ke menu itu membuka layar terakhir di menu tersebut |
| Di layar awal sebuah menu bawah (selain Beranda) | Kembali ke Beranda |
| Di Beranda | Tekan sekali lagi untuk keluar |
| Dibuka dari notifikasi atau tautan | Kembali ke layar induk yang logis (misalnya detail pesanan ke daftar pesanan), bukan keluar aplikasi |
| Aplikasi ditutup sistem saat di latar belakang | Dibuka ulang di layar terakhir dengan keadaan yang sama |
| Web dimuat ulang (refresh) | Tetap di layar yang sama; setiap layar punya alamat (URL) sendiri |

### 3.3 Uji wajib navigasi

Setiap layar baru diuji dengan skenario berikut sebelum dinyatakan selesai:

- [ ] Buka layar dari daftar, gulir dan saring daftar, buka detail, tekan kembali: posisi gulir dan saringan tetap.
- [ ] Buka bottom sheet, tekan kembali: hanya bottom sheet yang tertutup.
- [ ] Isi formulir sebagian, tekan kembali: dialog "Buang perubahan?" muncul.
- [ ] Pindah ke menu bawah lain lalu kembali: layar terakhir di menu awal masih sama.
- [ ] Buka dari notifikasi, tekan kembali: masuk ke layar induk, aplikasi tidak tertutup.
- [ ] Putar layar atau pindah ke aplikasi lain lalu kembali: keadaan tidak hilang.
- [ ] Di web, tombol kembali dan muat ulang browser bekerja sesuai aturan.
