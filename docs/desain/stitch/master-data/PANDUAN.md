# Mengelola produk DAD

Buka **Katalog dan harga** di Office dengan akun Owner atau Manager. Gunakan sumber data server setelah migrasi 0038. Mode contoh tidak menulis ke basis data.

1. Buka **Kategori & referensi**. Pilih Printshop untuk jalur Cetak dan Workshop untuk jalur Proyek. Untuk membuat subkategori, pilih kategori induk. Tambahkan bahan dengan kode unik dan satuan pakai. Daftar mesin, pemasok, finishing, area, gudang, dan rak adalah referensi bersama. Perubahan daftar ini tidak mengubah saldo stok.
2. Pilih **Produk baru** untuk membuat draf kosong atau menyalin produk di divisi yang sama. Salinan memiliki kode baru, varian, satuan, estimasi, deskripsi dan versi HPP terakhir yang disetujui untuk tiap varian. HPP kembali menjadi draf. Foto berizin, harga, status tayang dan persetujuan tidak diwariskan. Sistem memakai kode P01–P99 dan W01–W99.
3. Untuk menambah banyak produk sekaligus, unduh templat di **Impor**. Isi Divisi, Nama, Kategori dan Subkategori. Gunakan CSV atau lembar pertama XLSX hingga 99 baris dan 2 MB. Periksa pratinjau sebelum membuat draf. Jika satu baris gagal, seluruh impor dibatalkan. Ekspor CSV berisi empat kolom ini.
4. Lengkapi spesifikasi bahan, MOQ, satuan, estimasi dan varian melalui **Ubah data produk**. Isi foto dan deskripsi melalui pengaturan toko. Hanya gunakan foto yang memiliki izin publikasi.
5. Owner dapat memilih varian pada **HPP & BOM**, mencatat jumlah, satuan dan tarif untuk setiap komponen, lalu menentukan jumlah hasil baik. HPP adalah total biaya dibagi hasil baik. Saran harga memakai HPP sebelum pembulatan dibagi satu dikurangi margin. Hasil rupiah dibulatkan ke bilangan bulat terdekat. Simpan versi lalu setujui setelah pemeriksaan. Harga jual tetap melalui persetujuan harga terpisah.
6. [Lembar kerja Owner](Isian-Owner.xlsx) mencakup 22 varian awal dari PRD untuk pengumpulan data. Hanya templat di langkah 3 yang diterima formulir impor. Jangan menganggap sel kosong bernilai nol.
7. Admin, Manager atau Owner dapat meninjau pesan **WhatsApp** dan memilih nomor tujuan. Nomor kosong membuka pemilih kontak WhatsApp. Untuk 18 produk awal, tautan menuju galeri konsep statis. Produk lain memakai tautan toko setelah dipublikasikan. Periksa pesan sebelum mengirim. Berbagi berkas memakai menu perangkat dan memerlukan dukungan Web Share melalui HTTPS. Kontak tetap harus dipilih di aplikasi tujuan. Jika tidak tersedia, unduh foto konsep dan lampirkan secara manual.
8. Setelah rilis, periksa domain www.desainajadulu.com dan uji berbagi pada tablet kasir sebelum menggunakan tautan kepada pelanggan. Galeri konsep tidak mengambil data dari draf atau dokumen biaya.

## Bukti visual di Chromium

[Katalog](qa/katalog.png) · [Kategori](qa/kategori.png) · [Impor](qa/impor.png) · [Detail dan pesan](qa/produk.png) · [HPP](qa/biaya.png) · [Tablet](qa/tablet.png) · [Ponsel](qa/ponsel.png) · [Galeri](qa/galeri.png) · [Galeri ponsel](qa/galeri-ponsel.png)
