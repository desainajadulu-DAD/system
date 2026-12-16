# Inventori, simulasi dan katalog

[Google Stitch](https://stitch.withgoogle.com/projects/2763138906092674862) · Gemini 3.8 Flash melalui MCP.
- 0 projects/2763138906092674862/screens/6d3afc6fc0ff40f1b7068a6cbc6d39e5 Inventori Bahan — DAD Office
- 1 projects/2763138906092674862/screens/d290ee22e40e4c76bceb10166b203ed0 Katalog & Harga — Harga & Laba (DAD Office)
- 2 projects/2763138906092674862/screens/f4d6716a663e4868ab6b4bae38174466 Katalog PDF Produk — Paperbag Custom (A4)

Pakai navigasi Office yang sudah terhubung dengan hak pengguna. Pertahankan kartu putih, aksen ungu dan hijau, susunan input horizontal dan tabel dari layar 0. Layar 1 menempatkan harga di kiri dan simulasi di kanan. Layar 2 memakai dua foto, spesifikasi, harga, minimum pesanan dan tautan. Foto memakai ilustrasi produk Stitch yang tersedia. Identitas dan angka dari sesi serta basis data. Menu palsu, angka contoh dan kontrol tanpa fungsi dihilangkan. Pada layar sempit panel ditumpuk. Harga retail tetap disetujui lewat usulan harga. Hanya Owner yang menetapkan harga khusus untuk penawaran.

## Cara memakai

1. Di **Katalog dan harga → Produk → Kategori & referensi**, daftarkan bahan dan satuan pakai. Buka **Inventori**, masukkan nama pemasok dan kontak. Menyimpan nama yang sama memperbarui kontak dan mengaktifkan pemasok tersebut.
2. Owner atau Manager mencatat pembelian dalam satuan pakai bahan. Masukkan harga rupiah per satuan, jumlah sampai tiga angka desimal dan nomor nota. Catat pemakaian dengan referensi pekerjaan. Saldo adalah jumlah mutasi fisik seluruh lokasi. Stok minus ditolak. Untuk mengoreksi, Owner dapat membalik mutasi satu kali dengan alasan. Sistem menghitung ulang harga pembelian terakhir yang belum dibalik.
3. Di **Produk → HPP & BOM**, Owner memilih bahan lewat kode dan nama. Harga terisi dari pembelian terakhir. Untuk versi lama, muat harga terbaru hanya ketika satuan cocok. Tinjau kembali nilai bahan, tenaga kerja, mesin, finishing, subkontrak dan overhead. Simpan dan setujui versi yang benar. Perubahan biaya tidak mengganti harga jual.
4. Di **Harga & laba**, Owner mengatur harga khusus per varian dan minimum pembelian. Harga retail memakai usulan yang sudah disetujui dan berlaku hari ini. Harga segmen berlaku dari minimum sampai sebelum minimum berikutnya. Tarif khusus hanya untuk penawaran di Office dan dokumen pelanggan. POS serta checkout publik tetap mengikuti aturan retail. Tidak ada peralihan otomatis ke tarif segmen lain.
5. Pilih segmen di simulasi. Tambah beberapa produk bila perlu. Jumlah varian sama digabung untuk pemilihan tarif. Estimasi laba adalah omzet dikurangi HPP satuan yang disetujui dikali jumlah dan biaya tambahan. Nilai ini tidak membukukan laba aktual atau mengurangi persediaan.
6. Di **Katalog PDF**, pilih produk, segmen dan sumber gambar. Periksa ringkasan pelanggan. Buat PDF kemudian unduh atau bagikan berkas melalui menu perangkat. Tombol WhatsApp membuka teks. Jika aplikasi menolak akses foto toko dari domain lain, pilih ilustrasi konsep bila tersedia atau PDF tanpa foto.

## Batas cakupan

Saldo fisik belum memisahkan reservasi, karantina atau gudang. Mutasi manual tidak menerbitkan PO atau jurnal. Harga beli adalah acuan terakhir, bukan penilaian akuntansi. Tidak ada pengiriman otomatis. Seluruh contoh dalam folder qa memakai basis data uji.

## Bukti visual dengan data DEMO

| Layar | Stitch dan hasil | Desktop | Tablet | HP |
| --- | --- | --- | --- | --- |
| Inventori | [Bandingkan](banding-inventori.jpg) | [1440](qa/inventori.png) | [820](qa/inventori-tablet.png) | [390](qa/inventori-hp.png) |
| Harga & laba | [Bandingkan](banding-laba.jpg) | [1440](qa/laba.png) | [820](qa/laba-tablet.png) | [390](qa/laba-hp.png) |
| PDF | [Bandingkan](banding-lembar.jpg) | [1440](qa/pdf.png) | [820](qa/pdf-tablet.png) | [390](qa/pdf-hp.png) |

[Lembar PDF uji](qa/katalog-demo.pdf) menggunakan harga simulasi. Jangan gunakan sebagai penawaran pelanggan.
