# Operasi DAD Office · Google Stitch · GEMINI_3_8_FLASH

- 0 projects/2763138906092674862/screens/b897d5c28f60471487b1bc8236fc304d Katalog dan Harga — Produksi & Stok (DAD Office)
- 1 projects/2763138906092674862/screens/6641f20df5c84f9b843d74a09dd21061 Katalog dan Harga — Pembelian (DAD Office)
- 2 projects/2763138906092674862/screens/0267d2d79a3542db84029734daa73116 Katalog dan Harga — Laba Aktual (DAD Office)
- 3 projects/2763138906092674862/screens/e38bf759f0b0475ebfb7e1b884fc9cdf Katalog dan Harga — Segmen POS (DAD Office)

Empat tab dengan formulir ringkas, tabel adaptif, tombol ungu dan indikator stok. Navigasi Office dipertahankan. Persetujuan memakai alur yang sudah ada. Biaya dan segmen dibatasi untuk Owner.

[Proyek Google Stitch](https://stitch.withgoogle.com/projects/2763138906092674862) · [Office](/katalog?panel=alur)

## Panduan pemeriksaan

1. Pilih **Katalog → Operasi → Produksi & stok**. Pemakaian aktual pada SPK berstatus DIKERJAKAN memotong stok satu kali. Periksa biaya per satuan yang disarankan dari pembelian terakhir. Menyelesaikan SPK tidak membuat mutasi tambahan. Owner dapat membalik mutasi melalui Inventori.
2. Atur minimum dan target per bahan. Ketika saldo mencapai minimum, jumlah yang disarankan adalah target dikurangi stok fisik dan sisa PO disetujui, paling sedikit nol. PO yang masih menunggu keputusan belum menjamin pasokan. Periksa daftar PO sebelum memesan kembali.
3. Pilih pemasok, bahan, jumlah, dan harga satuan di **Pembelian**. Satu PO berisi satu bahan. Permintaan Manager di atas batas konfigurasi menunggu persetujuan Owner. Owner atau pembelian dalam batas mengikuti pengecualian sistem. Terima sebagian atau penuh sesuai barang yang datang. Pembalikan penerimaan membuka kembali sisa PO.
4. Di **Laba aktual**, Owner mengonfirmasi total tenaga dan biaya lain termasuk bahan di luar SPK. Jangan masukkan biaya yang sudah dicatat lewat SPK. Setiap konfirmasi menyimpan versi baru. Pembayaran terverifikasi setelah pembalikan dibatasi total pesanan dan dikurangi refund yang ditransfer. Ringkasan seluruh periode hanya mencakup pesanan dengan biaya dikonfirmasi. Hasil ini berbasis pembayaran dan biaya produksi, bukan laporan laba bersih akuntansi.
5. Di **Segmen POS**, Owner menentukan segmen pelanggan. Kasir Android memilih pelanggan dan mengubah jumlah. Tingkat tertinggi yang memenuhi minimum per varian berlaku, dengan harga Retail bila belum ada tarif yang sesuai. Server memeriksa ulang harga. Jika berbeda, muat ulang produk dan pilih ulang pelanggan. Perbarui aplikasi Android sebelum mengaktifkan tarif khusus.

## Rilis

Terapkan perubahan setelah PR #97. Cadangkan basis data sebelum migrasi 0046. Jalankan migrasi, lalu rilis server dan Android. Jangan menurunkan migrasi setelah data operasional tercatat tanpa ekspor, karena tabel baru akan dihapus. Data QA hanya berasal dari basis data lokal DEMO. Tidak ada transaksi produksi.

## Bukti visual

| Modul | Stitch dan implementasi | Desktop | Tablet | HP |
|---|---|---|---|---|
| Produksi dan stok | [Bandingkan](banding-stok.jpg) | [1440](qa/stok.png) | [820](qa/stok-tablet.png) | [390](qa/stok-hp.png) |
| Pembelian | [Bandingkan](banding-po.jpg) | [1440](qa/po.png) | [820](qa/po-tablet.png) | [390](qa/po-hp.png) |
| Laba aktual | [Bandingkan](banding-laba.jpg) | [1440](qa/laba.png) | [820](qa/laba-tablet.png) | [390](qa/laba-hp.png) |
| Segmen POS | [Bandingkan](banding-pos.jpg) | [1440](qa/pos.png) | [820](qa/pos-tablet.png) | [390](qa/pos-hp.png) |

Screenshot Playwright memakai Chromium dan data DEMO terisolasi. Perbandingan menampilkan Stitch di kiri dan Office di kanan. Contoh menampilkan kondisi tanpa SPK aktif. Kasus pemakaian SPK aktif diuji pada tes integrasi terpisah. Pada layar sempit tabel beralih menjadi baris berlabel.
