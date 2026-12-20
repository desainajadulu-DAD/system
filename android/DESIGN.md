# DAD Tim · POS Android

## 1. Suasana
Meja kasir untuk workshop dan printshop. Navigasi gelap di tepi, permukaan terang untuk membaca angka. Tampilan mengutamakan pekerjaan kasir, termasuk saat stok foto belum tersedia.

## 2. Warna
SkemaTim di WarnaDad.kt memakai latar #F6F5FC, kartu putih, tinta #1D1830 dan teks sekunder #605B72. Ungu #6224C5 untuk aksi utama dan pilihan aktif, lavender #EDE5FF untuk pengelompokan nominal. Status memakai WarnaStatusDad dan label tertulis. Ikuti SkemaWarnaGelap pada mode malam.

## 3. Tipografi
Gunakan Plus Jakarta Sans dari TipografiDad. Judul layar titleLarge tebal, nama produk titleSmall, satuan labelSmall. Nominal akhir headlineSmall atau headlineMedium. Izinkan harga panjang membungkus.

## 4. Komponen
Kartu berbingkai #E1DEED dengan radius 12 dp, bayangan 1 dp. Navigasi memakai vektor 24 dp dengan isian transparan dan garis 1,8. Gunakan satu target ketuk per kartu produk, dengan tanda tambah dan deskripsi nama serta varian. Thumbnail adalah ilustrasi lokal. Tampilkan harga contoh beserta keterangannya. Nonaktifkan pembayaran sesuai validasi lama dan tampilkan alasannya.

## 5. Tata letak
Gunakan kelipatan 4 dp, sela 8–12 dp dan tepian 12–16 dp. Di bawah 600 dp gunakan navigasi bawah. Rel ringkas mulai 600 dp. Mulai 960 dp pengguna dapat meringkas sidebar. Ukur ruang tersisa sesudah navigasi. Dua panel mulai 708 dp, keranjang selebar 352 dp. Pada layar lebih kecil lanjutkan lewat ringkasan keranjang. Kategori dapat digulir saat tidak muat.

## 6. Interaksi
Area ketuk minimum 48 dp. Gunakan efek tekan 150 ms, sorotan pointer dan garis fokus papan ketik. Pertahankan indikator proses, teks kesalahan, dan konfirmasi tindakan berisiko. Navigasi dan jumlah barang tetap saat lebar berubah.

## 7. Batasan
Jangan meniru angka referensi, menambahkan menu tanpa rute, mengganti foto dengan klaim palsu, atau memakai animasi dekoratif yang menghambat transaksi. Web dan aplikasi member memiliki alur sendiri.

## Implementasi dari Google Stitch

Proyek privat DAD POS 9802788986400340133, layar desktop 97cee960ee104f8db915360fa0ead0bd. Ekspor memakai Plus Jakarta Sans, warna aksi #630ED4, tinta #1A1B22, dan gradasi #7C3AED ke #5B21B6. Warna tersebut menggantikan aksen awal di atas. Area profil sidebar memakai nama dari sesi dan avatar inisial. Logo tetap mengikuti aset aplikasi.

Sebelas gambar di fitur/kasir/src/main/res/drawable-nodpi merupakan mockup generatif Google Stitch untuk kode katalog contoh CTH. Pertahankan pemetaan di GambarProduk agar thumbnail keranjang dan katalog identik. Untuk kode lain gunakan ikon kategori. Ambil nama, satuan, jumlah minimum dan nominal dari aplikasi. Teks otomatis dalam desain Stitch tidak menjadi sumber data transaksi.

## Sidebar dan gerak POS

Rujukan Google Stitch proyek 9802788986400340133, layar 20d529e66e6c47a3920ea0c497125151. Gunakan latar #1E0B36 hingga #160728, sorotan modul aktif #EDE9FE hingga putih, teks aktif #40118B. Panel profil memakai nama sesi dan inisial. Tombol perluas dan ringkas tetap berada di bawah daftar modul. Lebar penuh 240 dp dan ringkas 96 dp.

Perubahan lebar menggunakan standar gerak 300 ms. Pilihan modul dan penekanan angka memakai 150 ms. Jumlah barang tampil langsung, sedangkan perubahan skala bersifat visual. Foto memakai aset lokal dari render Stitch sebelumnya. Tidak ada transaksi yang bergantung pada durasi animasi.

Untuk merekam ulang jalankan DAD_REKAM_POS=1 ./gradlew :app-internal:testDebugUnitTest --tests '*TampilanBilahSampingTest' --rerun-tasks. Pengujian merekam 96 bingkai Compose berjarak 32 ms pada jam virtual. Video peninjauan memutar urutan itu pada setengah kecepatan dengan jeda awal dan akhir.

## Katalog dan pembayaran pada layar kecil

Pada lebar 960–1119 dp, kasir mulai dengan rel ringkas agar katalog dan keranjang tetap berdampingan. Pilihan manual pengguna diutamakan. Kartu produk memiliki lebar minimum 140 dp. Gunakan tinta onPrimaryContainer untuk harga pada kartu terang. Sisakan aksen ungu untuk tindakan dan jumlah barang.

Kolom pencarian menampilkan garis fokus 2 dp dan tombol hapus ketika ada teks. Hapus hanya kata pencarian. Pertahankan kategori dan isi keranjang. Lebar kategori mengikuti skala huruf dan dapat digulir mendatar.

Gunakan satu grup pilihan untuk metode pembayaran. Ikon 24 dp, label tertulis, garis aktif 2 dp dan status terpilih untuk pembaca layar. Susun vertikal bila lebar efektif setelah penyesuaian skala huruf kurang dari 264 dp. Ikon QRIS hanya tanda metode pembayaran.
