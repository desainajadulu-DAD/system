# DAD Office · Kendali Owner

Satu halaman kendali operasional untuk pemilik workshop dan printshop. Kepadatan 7/10 dengan angka tabular, tipografi Manrope atau sans Office 14px, subjudul 18px dan angka utama 24px. Navbar Office di kiri. Di bawah judul Katalog dan harga, tab Kendali aktif. Ruang 16px, panel putih #ffffff dengan garis #e1dce9 dan radius 16px di atas latar #f7f6fb. Teks tinta #282635, aksi utama ungu #6736a5, nilai terverifikasi teal #006c68, tunggakan jingga tua #963c08. Tanpa efek kaca, emoji, gradasi atau grafik fiktif. Tombol setinggi 44px, fokus keyboard jelas dan jeda hover 150ms tanpa animasi berulang. Dua kolom 60/40 di desktop, satu kolom di HP.

Bagian atas memuat saldo utang, tagihan lewat tempo, stok minimum dan HPP pesanan terkonfirmasi. Di bawahnya empat pilihan tampilan menggantikan isi panel. Tab Opname menampilkan form bahan, stok tercatat, jumlah fisik, selisih, alasan, tombol Catat opname dan riwayat. Tab Label memuat pilihan bahan atau produk, pratinjau label cetak berisi barcode Code 128 dan QR serta tombol Cetak. Tab HPP aktual menampilkan biaya bahan SPK, tenaga kerja, biaya lain dan total per pesanan. Tab Utang menampilkan daftar pemasok, PO, jatuh tempo, sisa tagihan dan formulir pembayaran dengan referensi bukti. Bahasa Indonesia. Semua angka contoh diberi tanda DEMO.

## [Google Stitch · Gemini 3.8 Flash](https://stitch.withgoogle.com/projects/2763138906092674862)

- 0 projects/2763138906092674862/screens/db84338a5fa248eba2cc91b6e9dbdca1 DAD Office · Kendali Owner — Opname
- 1 projects/2763138906092674862/screens/5c02e536a8ec4ed19e69a16f663ee657 Katalog dan harga — Kendali Owner (Label) | DAD Office
- 2 projects/2763138906092674862/screens/4dc2778a2eaa434a8263566aa672ae70 DAD Office · Kendali Owner — HPP Aktual
- 3 projects/2763138906092674862/screens/12ef1a9771504127bd3dfc9d02e6f40e DAD Office · Kendali Owner — Utang

## Verifikasi Office

Buka Katalog dan harga → Kendali sebagai Owner di lingkungan API. Navigasi dan tipografi mengikuti Office. Ringkasan dihitung untuk seluruh periode. Angka pada tangkapan layar berasal dari basis data DEMO lokal.

| Tampilan | Stitch dan Office | Desktop | Tablet | HP |
| --- | --- | --- | --- | --- |
| Opname | [Perbandingan](banding-opname.jpg) | [1440](qa/opname.png) | [820](qa/opname-tablet.png) | [390](qa/opname-hp.png) |
| Label | [Perbandingan](banding-label.jpg) | [1440](qa/label.png) | [820](qa/label-tablet.png) | [390](qa/label-hp.png) |
| HPP aktual | [Perbandingan](banding-hpp.jpg) | [1440](qa/hpp.png) | [820](qa/hpp-tablet.png) | [390](qa/hpp-hp.png) |
| Utang | [Perbandingan](banding-utang.jpg) | [1440](qa/utang.png) | [820](qa/utang-tablet.png) | [390](qa/utang-hp.png) |

## Aturan pencatatan

1. Opname mencatat selisih dalam satuan pakai hingga tiga desimal. Koreksi dengan opname baru. Sistem menolak penyimpanan bila stok berubah sejak halaman dibuka. Nilai pembelian terakhir tidak berubah.
2. Label memuat kode bahan atau kode varian aktif dalam Code 128 dan QR. Gunakan dialog cetak untuk memilih printer, jumlah salinan atau PDF. Periksa hasil cetak fisik pada perangkat toko sebelum mencetak massal.
3. HPP dihitung per pesanan sesuai mutasi bahan SPK yang belum dibalik, tenaga kerja dan biaya lain yang terakhir dikonfirmasi. Total tidak mencakup pesanan yang belum lengkap. HPP ini tidak menimpa harga jual atau BOM.
4. Saldo pemasok dihitung dari penerimaan valid per PO dikurangi pembayaran bersih. Jatuh tempo mengikuti tanggal WIB. Pembayaran dicatat manual setelah transfer. Balik catatan pembayaran yang keliru melalui riwayat. Jika PO masih memiliki pembayaran, selesaikan koreksi pembayaran terlebih dahulu sebelum membalik penerimaan.
5. Migrasi 0047 menambahkan dua tabel riwayat. Cadangkan basis data sebelum rilis. Migrasi turun menghapus riwayat baru dan pengaruh opname pada stok, sehingga wajib mengekspor dan merekonsiliasi data sebelum menurunkan versi.
