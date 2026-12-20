# DAD Office · Katalog dan harga · Operasional

Ruang kerja Owner dengan kepadatan 7/10. Gunakan navigasi kiri dan header Office yang ada, latar #f7f6fb dan panel putih dengan garis tipis #e1dce9, radius 16px, jarak 16px. Tipografi sans Office, judul 20 px, isi 14 px, angka tabular. Tinta #282635, ungu #6736a5 untuk pilihan aktif dan aksi utama, teal #006c68 untuk status positif, oranye tua #963c08 untuk nilai negatif. Tombol setinggi 44px, hover halus 150ms, fokus jelas. Hindari gradasi, bayangan tebal, animasi berulang dan grafik dekoratif. Tata letak dua kolom di desktop, satu kolom dengan daftar berlabel di HP.

Tiga tab dalam panel operasional. Gudang dan rak berisi formulir penempatan bahan dengan pilihan gudang, rak, catatan dan simpan, tabel lokasi bahan, jumlah stok dan riwayat perpindahan. Laporan menampilkan rentang tanggal, kas masuk dan keluar, selisih kas, laba rugi dari pesanan selesai, biaya operasional, catatan pengeluaran. WhatsApp menampilkan antrean pesan otomatis dari status pesanan, pencarian, nomor pesanan, status, pratinjau pesan dan tombol Buka WhatsApp. Semua data contoh berlabel DEMO.

## [Google Stitch · Gemini 3.8 Flash](https://stitch.withgoogle.com/projects/2763138906092674862)

- 0 projects/2763138906092674862/screens/ff343bb20d014c79ab9fca776d04998a DAD Office · Katalog dan harga · Operasional — Gudang dan rak
- 1 projects/2763138906092674862/screens/bb2a31a408744b7bb96cbea2e3d49a0e DAD Office · Katalog dan harga · Operasional — Laporan
- 2 projects/2763138906092674862/screens/170d89f7de664e7faebaeb92bc9e1e50 DAD Office · Katalog dan harga · Operasional — WhatsApp

## Verifikasi di Office

Owner membuka Katalog dan harga → Kendali. Tab ditambahkan ke navigasi yang sudah ada. Bukti Playwright memakai basis data DEMO terisolasi. Semua ukuran diuji tanpa luapan horizontal halaman.

| Fitur | Stitch dan Office | Desktop | Tablet | HP |
|---|---|---|---|---|
| Gudang dan rak | [Bandingkan](banding-lokasi.jpg) | [1440](qa/lokasi.png) | [820](qa/lokasi-tablet.png) | [390](qa/lokasi-hp.png) |
| Laporan | [Bandingkan](banding-laporan.jpg) | [1440](qa/laporan.png) | [820](qa/laporan-tablet.png) | [390](qa/laporan-hp.png) |
| WhatsApp | [Bandingkan](banding-wa.jpg) | [1440](qa/wa.png) | [820](qa/wa-tablet.png) | [390](qa/wa-hp.png) |

- Satu lokasi utama per bahan, dengan riwayat perpindahan. Perpindahan seluruh saldo tidak mengubah jumlah. Stok satu bahan yang dibagi ke beberapa rak belum didukung.
- Arus kas mengikuti tanggal WIB verifikasi, pembalikan, refund ditransfer, pembayaran pemasok dan beban tunai tercatat. Nilai HPP sendiri tidak membuktikan arus kas. Catat beban di luar HPP saja.
- Laba rugi operasional dihitung dari penerimaan bersih terkini untuk pesanan yang selesai dalam periode, dikurangi HPP dan beban periode. Ini laporan manajemen yang bisa berubah saat pembayaran atau biaya diperbarui. Total ditahan bila ada HPP belum lengkap. Tidak menggantikan laporan akuntansi akrual.
- Penyerahan semua pekerjaan juga dihitung sebagai penyelesaian untuk laporan serta pesan, tanpa mengubah status administratif. Pengujian mencakup penolakan saat DP saja, verifikasi pelunasan dan penyerahan setelah QC.
- Pesan WhatsApp dibuat otomatis berdasarkan status saat halaman dimuat. Periksa pratinjau dan penerima sebelum mengirim. Sesuai T7, staf tetap mengirim lewat aplikasi. Playwright hanya memeriksa URL dan isi, tanpa menghubungi penerima.
- Jalankan migrasi 0048 setelah pencadangan. Migrasi turun menghapus riwayat lokasi dan beban. Lihat [prosedur pemulihan dan hasil U20](../../../operasional/cadangan.md).
