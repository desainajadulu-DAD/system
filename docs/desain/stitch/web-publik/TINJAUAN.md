# Tinjauan pemasaran DAD

Cabang ini untuk pengujian sebelum publikasi. Tampilan baru memakai komponen dan arsip Stitch yang sudah ada. Belum ada render baru dari New Stitch Agent. Rancangan layar tambahan menunggu verifikasi versi.

## Pilihan 1 · Identitas dan dokumentasi

Ganti berkas reproduksi di `public/landing/dad.webp` dengan ekspor logo resmi yang telah disetujui. Gambar gerobak dan paper bag berasal dari aset situs lama. Gambar konsep tidak membuktikan hasil produksi.

Isi daftar `proyek` di `server/src/app/bukti.ts` untuk pasangan foto dari proyek yang sama. Simpan media yang sudah disetujui di `server/public/landing`. Gunakan jalur berawalan `/landing/`. Verifikasi identitas pemberi ulasan dan izin kutipan sebelum menandai ulasan terverifikasi. Hanya dokumentasi dengan izin tayang yang boleh masuk repositori. Video opsional menggunakan takarir WebVTT berbahasa Indonesia. Hindari alamat pribadi, data transaksi, wajah dan nomor kontak yang tidak diizinkan.

## Pilihan 2 · Pemasaran dan SEO

- Cocokkan tautan Google Maps, jam buka, nomor telepon dan akun media sosial dengan informasi pemilik. Pastikan domain utama memakai www sebelum mengirim sitemap.
- Isi GOOGLE_SITE_VERIFICATION untuk verifikasi kepemilikan bila memakai tag HTML. Uji URL utama dan ketiga halaman layanan lewat Google Search Console.
- Isi NEXT_PUBLIC_GA4_ID saat build untuk mengaktifkan pilihan persetujuan di halaman promosi. Daftarkan dimensi peristiwa layanan, posisi dan modul di GA4. Tinjau pengukuran otomatis tautan keluar agar isi pesan konsultasi tidak ikut dikumpulkan.
- Rekap sesi serta jumlah peristiwa pilih_kebutuhan, pilih_demo, buka_toko, klik_peta dan klik_whatsapp. Dashboard Excel terpisah menerima angka mingguan secara manual. Klik WhatsApp belum membuktikan chat atau penjualan. Cocokkan dengan jumlah chat dari situs yang menjadi pesanan tanpa menyimpan identitas pelanggan.

## Pilihan 4 · Aplikasi

Uji POS, Office dan Toko Online di halaman aplikasi. Pastikan pesan WhatsApp menyebut modul terpilih. Gunakan tangkapan layar dengan data demo saja.

## Pilihan 3 · Katalog dan estimasi

Gunakan NEXT_PUBLIC_SUMBER_DATA=api dengan DATABASE_URL lingkungan uji yang sah dan profil toko PRODUKSI. Katalog publik membaca sumber master yang sudah ada. Cek satu produk aktif beserta harga yang disetujui, satu layanan custom, satu produk tersembunyi dan satu produk dengan harga bertingkat. Produk tersembunyi tidak boleh muncul. Harga bertingkat tetap melalui penawaran.

Bandingkan harga produk di POS, detail toko dan keranjang untuk opsi dan jumlah yang sama. Batalkan satu opsi tambahan. Pastikan perubahan terlihat di estimasi. Keranjang campuran memisahkan harga siap beli dari permintaan penawaran. Periksa pesan sebelum dikirim. Jalur ini tidak mencatat transaksi atau mengubah persediaan.

## Pemulihan situs lama dan Paket Bangun Usaha

Ketiga tautan lama dialihkan dengan status 301. Sebelum mengganti situs, periksa ulang alamat berikut melalui domain publik, termasuk parameter kampanye dan posisi gulir setelah pemuatan.

| Jalur lama | Tujuan |
| --- | --- |
| /jasa-percetakan-tebing-tinggi.html | /layanan/printshop |
| /gerobak-custom-tebing-tinggi.html | /layanan/workshop#gerobak |
| /neon-box-signage-tebing-tinggi.html | /layanan/workshop#neon-box |

Daftar di `server/src/app/layanan/pilihan.ts` merangkum 6 layanan Workshop dan 12 layanan Printshop dari situs sebelumnya. Periksa setiap acuan waktu dan minimum dengan pemilik. Angka tersebut tidak dipakai dalam perhitungan harga. Tambahan tiga layanan digital bersumber dari demo aplikasi yang sudah tersedia.

Paket contoh hanya mengisi daftar konsultasi. Pilihan tidak tersimpan setelah memuat ulang halaman. Uji pilihan dari tiga divisi, penghapusan, pengosongan, dan teks WhatsApp sebelum dikirim. Di halaman paket, DADI disembunyikan sementara agar tombol kontak umum tidak menutup ringkasan. Untuk status pesanan, gunakan tautan WhatsApp sampai sumber status produksi tersedia.

Referensi produk dan demo aplikasi dipisahkan dari bukti proyek pelanggan. Belum ada foto sebelum dan sesudah, takarir video, ataupun testimoni dengan persetujuan terkonfirmasi. Google Maps mengarah ke tautan bisnis lama. Belum ada sinkronisasi ulasan Google. Profil dua halaman berada di `server/public/profil-dad.pdf`; perbarui juga dokumen tersebut saat logo, jam layanan atau domain berubah.

## Pemeriksaan enam prioritas sebelum tayang

- Identitas dan portofolio. Berkas yang sama dengan logo transparan di percakapan belum ditemukan. Website memakai reproduksi sementara. Foto konsep, referensi dan studi kasus aplikasi internal tidak boleh diklaim sebagai testimoni. Isi data di `src/app/bukti.ts` hanya setelah pemeriksaan izin foto, video, takarir dan ulasan.
- Konversi. Detail paket bersifat opsional. Tahap usaha, target dan catatan ikut diteruskan saat membuka WhatsApp. Mengosongkan semua pilihan menghapus detail. Pengujian mencegat tautan tanpa mengirim pesan. Kartu terkait mengambil paling banyak empat produk lain pada kategori dan mode data yang sama.
- Teknologi. Tinjau studi kasus internal dan tiga demo dari beranda. Pilihan modul menentukan isi konsultasi. Contoh antarmuka menggunakan data demo tersendiri.
- Pemasaran lokal. Pastikan nomor, jam, email dan tautan Google Maps sesuai dengan profil bisnis yang dikelola pemilik. Atur GOOGLE_SITE_VERIFICATION dan NEXT_PUBLIC_GA4_ID sebelum build untuk domain yang disetujui. Verifikasi kepemilikan, kirim sitemap.xml, dan periksa pratinjau berbagi setelah rilis. Simulasi lokal memakai ID tes dan memblokir koneksi keluar. Data analitik hanya dicatat dengan izin. Peristiwa pilih_paket, unduh_profil dan klik_whatsapp mengukur interaksi, bukan penjualan. Pastikan konfigurasi pengukuran otomatis akun tidak mengumpulkan URL WhatsApp dan catatan.
- Katalog. Mode produksi memakai API dan profil PRODUKSI. Jangan arahkan tes ke basis data pelanggan. Uji transaksi akhir pada lingkungan staging, gunakan hanya produk yang diizinkan tampil, cek pembulatan harga dan status pembayaran. Tanpa profil produksi, jalur WhatsApp tetap tersedia. Empat estimasi Workshop yang bertentangan masih memerlukan keputusan pemilik.
- Teknis. Pengujian dilakukan di Chromium dengan sembilan lebar layar dan simulasi jaringan lambat 350 ms, unduh 95.000 byte per detik. Belum diuji pada perangkat fisik. npm audit melaporkan enam temuan tingkat rendah terkait KaTeX tanpa perbaikan langsung dari npm. Periksa pembaruan OpenUI dan KaTeX sebelum rilis. Tidak ada perubahan pada dependensi, API, atau skema produksi.
