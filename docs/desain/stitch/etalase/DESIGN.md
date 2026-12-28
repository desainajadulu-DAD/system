# Sistem desain Toko Desain Aja Dulu
## 1. Suasana
Etalase studio cetak dan workshop Indonesia. Hangat, terang, editorial dengan foto produk berukuran besar. Kepadatan 5/10, asimetri 6/10, gerak 4/10.
## 2. Warna
Kanvas putih, arang #202226 untuk teks, abu #5F6367 untuk penjelasan, ungu merek untuk aksi, lavender #F4F1F9 untuk bidang utama, teal #165E61 untuk status. Kontras AA.
## 3. Tipografi
Gunakan font resmi situs DAD. Judul tebal rapat clamp(2rem,4vw,3.6rem), isi 16px dengan jarak baris 1.55, lebar maksimal 65ch. Angka harga sejajar tabular. Hindari Inter dan teks mungil.
## 4. Komponen
Logo asli. Tombol utama ungu datar, sekunder garis, tinggi minimal 44px. Kartu foto sudut 16px dengan garis halus. Label di atas isian, ring fokus jelas, pesan gagal di dekat isian. Gunakan kerangka saat memuat. Saat kosong arahkan ke konsultasi.
## 5. Tata letak
Konten 1200px, jarak dasar 8px. Navigasi ringkas, bidang utama terbagi teks kiri dan foto kanan, pencarian, kategori, produk, inspirasi, bukti kerja, bantuan. Pada lebar di bawah 768px satu kolom dengan navigasi bawah. Tanpa luapan horizontal.
## 6. Gerak
Transisi transformasi 180ms dengan perlambatan, umpan balik tekan 1px. Robot pendamping DAD bergerak halus. Hormati pengurangan gerak.
## 7. Larangan
Tanpa teks gradasi, cahaya neon, ikon emoji, diskon, rating, testimoni atau angka rekaan. Hindari panel bertumpuk dan jargon teknis.

## Hasil Stitch

[Proyek Toko dan Studio Produk](https://stitch.withgoogle.com/projects/16695917836921298392). Rancangan dibuat melalui MCP Google Stitch dengan GEMINI_3_8_FLASH, model tertinggi pada daftar saat perancangan. Sistem visual diunggah sebelum pembuatan layar. Tangkapan asli disimpan sebelum menerapkan tampilan.

- [Beranda desktop](0.png) f10a620eb715469e8ed4e471b8271312
- [Detail desktop](1.png) fec35be201714d0b90e369fadd6bc3b6
- [Detail ponsel](2.png) 71f3ea3fbb5c476d9eae1d1d7a132a90
- [Beranda ponsel](3.png) 318c423d1fc14c4fb7212c9b8b360328

Pertahankan logo resmi, foto berizin dan profil terbitan toko. Gunakan Sora dan DM Sans lokal. Semua harga, jumlah, varian dan waktu pada render hanya contoh visual. Jangan jadikan data toko. Gambar Stitch hanya ilustrasi konsep. Navigasi dan pelacakan memakai halaman DAD yang sudah ada.

[Lembar ilustrasi produk](4.png) · 7074fa29fc6f4225a1a95e908964016b. Render tambahan Gemini 3.8 Flash memakai motif ungu tanpa tulisan karena beberapa gambar pertama menyebut merek atau kota lain. Foto utama, gerobak, detail tas dan gelas diambil dari layar ini.

## Cakupan toko dan verifikasi

Acuan DAD TASK-130, TASK-131, TASK-134 dan TASK-058. Mode API membaca profil produksi dan produk yang sudah diaktifkan dan diizinkan tampil. Uji visual menggunakan basis data lokal terpisah dengan 15 produk dari master, satuan jual tersedia dan panduan lama DAD sebagai deskripsi. Pengaturan produksi sebenarnya tidak diubah.

| No. | Alur | Pemeriksaan dan batas |
|---|---|---|
| 1 | Beranda | Beranda berisi ilustrasi, pencarian, tombol katalog dan konsultasi. Kategori dan navigasi lama tetap dapat diakses. |
| 2 | Varian | Ganti opsi sablon. Minimum, kelipatan dan rincian berubah sesuai varian aktif. |
| 3 | Galeri | Pilih gambar kecil dan perbesar. Foto terbitan toko didahulukan. Ilustrasi berlabel konsep dipakai bila belum ada foto. |
| 4 | Harga | Harga bertingkat memakai daftar berlaku yang disetujui untuk produk siap beli. Biaya tambahan tak diketahui atau harga kosong tetap melalui penawaran. Estimasi belum termasuk ongkir. |
| 5 | Kepercayaan | Kontak, jam layanan, peta, portofolio dan kanal resmi. Komponen bukti proyek hanya menampilkan dokumentasi dengan izin dan ulasan terverifikasi. Belum ada entri berizin dalam daftar proyek. |
| 6 | Inspirasi | Pilih jenis usaha. Kategori yang tidak memiliki setidaknya dua produk relevan disembunyikan. |
| 7 | Perbandingan | Bandingkan dua produk terbitan atau pilihan varian produk yang sama. Panduan bahan mengambil teks konsultasi DAD. |
| 8 | WhatsApp | Periksa pesan terisi, termasuk jumlah, pilihan, catatan dan tautan detail. Dua pilihan berbeda tidak digabung. Membuka pesan belum berarti membuat transaksi. |
| 9 | Paket | Centang kebutuhan dan periksa isi pesan. Tidak ada diskon atau total rekaan. |
| 10 | Berkas | Pilih satu JPG, PNG, WebP atau PDF sesuai batas profil. Pemilih lokal dan menu berbagi perangkat. Jika berbagi tidak tersedia, lampirkan manual di WhatsApp. Tidak menyimpan berkas pada keranjang atau server. |
| 11 | Pelacakan | Menu Lacak dan tautan status membuka pemeriksaan server. Nomor pesanan serta empat angka terakhir WhatsApp diperiksa oleh layanan yang sudah ada dengan pembatasan laju. Rute demo lain tetap tertutup. |
| 12 | Pratinjau | Logo ditempel pada model tas dan kotak. Gambar produk lain dapat ditinjau sebagai referensi. PDF hanya lampiran. |
| 13 | Rotasi | Putar model kemasan generik dengan geser atau penggeser 0–360°. Ini simulasi bentuk, bukan foto 360° barang aktual. |
| 14 | Rekomendasi | Pemeringkatan TF-IDF dan kemiripan kosinus pada katalog aktif serta kata kebutuhan usaha. Kueri tetap di peramban. Tidak ada model generatif yang menjawab harga. |
| 15 | Pelanggan kembali | Pesan ulang dari rincian status menggunakan harga terbaru yang dikonfirmasi admin. Pengajuan member lewat WhatsApp. Login member, poin dan imbalan otomatis menunggu keputusan D5/F6/T13. |

## Perbedaan dari rancangan

- Logo resmi, DADI dan navigasi lima tujuan tetap ada. Pada layar sempit DADI berada di header agar kontrol produk tidak tertutup. Pada tangkapan halaman panjang, menu tetap terlihat di posisi bawah layar pertama.
- Foto hero memakai render lanjutan. Galeri dan tombol produk mengikuti ketersediaan foto dan jenis jual. Tidak menyalin kertas, ukuran atau nominal contoh dari rancangan.
- Daftar paket dapat disunting. Ditambahkan pencocokan kebutuhan, pembanding dan kategori layanan untuk produk aktual. Checkout produksi tetap sesuai pengaturan toko.
- Halaman status tidak dimasukkan ke galeri bukti untuk menjaga kerahasiaan tautan pelanggan.

## Bukti Playwright

[Beranda desktop](qa/beranda1440.webp) · [tablet](qa/beranda820.webp) · [ponsel](qa/beranda390.webp)
[Detail desktop](qa/detail1440.webp) · [tablet](qa/detail820.webp) · [ponsel](qa/detail390.webp) · [model](qa/model390.webp)
[Katalog](qa/katalog390.webp) · [Keranjang](qa/keranjang390.webp) · [Pelacakan](qa/lacak390.webp)

Perbandingan kiri Stitch dan kanan penerapan tersedia untuk [beranda](banding-beranda.webp), [detail](banding-detail.webp), [beranda ponsel](banding-beranda-hp.webp) dan [detail ponsel](banding-detail-hp.webp).
