# Harga jual, HPP dan saldo bahan DAD

## Sebelum mulai

Gunakan [lembar kerja Excel](Templat-Master-DAD.xlsx) sebagai salinan privat untuk pemeriksaan Owner. Jangan masukkan berkas yang sudah diisi ke GitHub. Data awal bersumber dari [master satuan](../bisnis/02-master-satuan.md), [katalog Workshop](../bisnis/01-katalog-workshop.md) dan [data awal sistem](../../server/src/modul/master/data-awal.ts). Ada 12 produk Printshop dan 6 produk Workshop dengan total 22 varian. Lengkapi kolom biru berdasarkan bukti. Harga, stok, HPP dan parameter yang belum ditetapkan sengaja kosong.

Lembar Excel membantu perhitungan. Lembar ini tidak menjalankan transaksi, mengesahkan harga atau memutakhirkan stok. Impor draf pada aplikasi tetap memakai format empat kolom untuk produk baru saja. Jangan mengimpor ulang 18 produk awal. Jika sudah ada data di server, gunakan ekspor terbaru sebagai acuan sebelum mengisi.

## Urutan kerja Owner

1. Buka **Office → Katalog dan harga** dengan sumber API. Cocokkan divisi, kode varian, spesifikasi, satuan jual dan produksi, MOQ, kelipatan dan estimasi. Isi data yang sudah terverifikasi.
2. Periksa kode serta satuan bahan. Catat penerimaan lewat Inventori atau gunakan stok opname di Kendali Owner untuk mencocokkan saldo fisik. Hindari input ganda. Saldo nol yang sudah dihitung berbeda dengan saldo yang belum pernah dicatat.
3. Pada detail produk, pilih **HPP & BOM**. Masukkan jumlah hasil baik dan kebutuhan tiap bahan, tenaga, mesin, finishing, subkontrak serta overhead yang relevan. Pilih bahan berkode agar dapat dicocokkan dengan persediaan. Periksa tarif, satuan dan pembulatan. Simpan draf, periksa dengan bukti, lalu setujui versi yang sesuai. Draf baru tidak menggantikan versi disetujui.
4. Pada **Harga**, isi semua tingkat harga varian aktif, tanggal mulai dan dasar harga. Sesuai N30, usulan Manager membutuhkan keputusan Owner. Pengajuan langsung Owner merupakan persetujuan. Persetujuan HPP tidak mengubah harga jual. Jangan memakai saran harga sebagai tarif tanpa memeriksanya.
5. Di halaman Katalog, buka rincian kolom Harga. Periksa harga di bawah HPP, HPP nol, draf baru, komponen tanpa pasangan, satuan berbeda, perubahan tarif terakhir dan kekurangan stok. Pemeriksaan menggunakan saldo tercatat untuk satu kali produksi per varian. Tidak ada pengurangan, reservasi, konversi otomatis atau penghitungan kebutuhan beberapa pesanan sekaligus.
6. Uji penawaran dan transaksi kasir di lingkungan uji sebelum aktivasi operasional. Rekap juga menampilkan varian aktif pada produk draf. Tetap ikuti checklist dan persetujuan produk. Produk khusus tanpa harga berlaku mengikuti alur penawaran.

## Ekspor khusus Owner

- **Harga & HPP (CSV)** mencatat satu baris per tingkat harga dasar yang disetujui dan efektif menurut tanggal WIB. Nilai kosong berarti data belum tersedia. Produk tanpa varian aktif tetap tercantum. Selisih harga per unit dengan HPP tidak sama dengan laba pesanan aktual.
- **Stok bahan (CSV)** memuat bahan aktif, satuan pakai, status saldo dan harga beli terakhir yang belum dibalik. Penilaian persediaan mengikuti keputusan terpisah A6.
- Keduanya memuat seluruh divisi, terlepas dari saringan layar. Tiap unduhan membaca satu snapshot transaksi. Gunakan hanya di lingkungan internal, terpisah dari PDF dan WhatsApp pelanggan.

## Bukti pengujian

[Tampilan Owner](../desain/stitch/master-data/rekap-owner.png) · [Tablet dan HP](../desain/stitch/master-data/rekap-tablet-hp.jpg) · [Acuan lama dan hasil integrasi](../desain/stitch/master-data/rekap-acuan.jpg).

Playwright memakai sesi Owner pada PostgreSQL lokal dengan data awal. Angka pada gambar tidak menggambarkan keadaan produksi. Rancangan dasar tetap menggunakan proyek Google Stitch Master Data DAD. Perubahan fungsional di halaman yang sama menambahkan ringkasan dan unduhan pada komponen Kartu serta rincian pada tabel agar biaya internal tidak tampil di katalog publik. Tidak ada render Stitch baru.
