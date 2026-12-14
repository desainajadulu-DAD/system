# Keputusan Terbuka

Daftar hal yang harus diputuskan Owner sebelum PRD dan pembangunan sistem. Diperbarui 6 Desember 2026.

## Ringkasan keputusan Owner, 6 Desember 2026

| Hal | Keputusan |
|---|---|
| Pelaksana pembangunan | Surya sendiri, memakai Claude Code di PC |
| Anggaran server dan basis data | Rp500.000 per bulan |
| Target MVP dipakai tim | 1 bulan |
| Metode pembayaran | Transfer bank, e-wallet, tunai di kasir, QRIS |
| Status pajak | Belum diketahui (G4 tetap terbuka) |
| Ruang lingkup | **Semua fitur** masuk PRD dan dibangun dalam target 1 bulan (keputusan Owner, risiko waktu sudah disampaikan) |
| Jam kerja karyawan rutin | 7 jam efektif, misalnya 08.00–16.00 |
| Dasar upah karyawan rutin | Bulanan; tidak hadir tanpa izin dipotong sesuai peraturan perusahaan |
| Hosting | Tetap di Hostinger; paket yang cocok untuk server dan PostgreSQL diperiksa saat tahap teknis |
| Distribusi aplikasi internal | File APK langsung ke HP tim |
| Tim workshop | Heru (kepala produksi) dan anggota lain; nama menyusul |
| Data awal | Owner memilih daftar pelanggan, produk dan harga, pesanan berjalan, sekaligus "mulai dari nol"; perlu dikonfirmasi (M1) |

Keputusan per butir ditandai **Diputuskan** di tabel di bawah.

Aturan: aplikasi hanya boleh memakai satu nilai untuk setiap hal di bawah. Setelah diputuskan, ubah status menjadi **Diputuskan** dan tulis keputusannya.

## A. Ketidakkonsistenan di dokumen internal

| No | Hal | Temuan | Status |
|---|---|---|---|
| A1 | Status produksi | SOP memakai `READY_TO_PRODUCE → IN_PRODUCTION → WAITING_FINISHING → WAITING_QC → REWORK/QC_PASSED`; blueprint memakai `PLANNED → MATERIAL_READY → RELEASED → IN_PROGRESS → WAITING_QC → PASSED`. Pilih satu. | **Diputuskan: 12 status di docs/workflow-tim.md** |
| A2 | Status setelah DP | SOP: status menjadi "proses disain" setelah DP terverifikasi. Blueprint: `PENDING_DEPOSIT → CONFIRMED`. | **Diputuskan: MENUNGGU_DP lalu PROSES_DESAIN** |
| A3 | Satuan yang belum terdaftar | RIM, PACK, BOX, LOT, dan "blok" dipakai di dokumen tetapi tidak ada di Master Satuan. BLOK sudah dipilih untuk nota (A4) dan perlu ditambahkan ke Master Satuan. | Terbuka (sebagian) |
| A4 | Satuan Nota/NCR (P07) | Tabel menulis "blok" (1 blok = 50 lembar); aturan khusus menulis BUKU. | **Diputuskan: BLOK, MOQ 40 blok (1 blok 50 lembar)** |
| A5 | Batas nominal approval | Belum ditentukan untuk PO, diskon, refund, dan penyesuaian stok. | **Diputuskan: di atas Rp30.000 butuh persetujuan Owner** |
| A6 | Metode nilai persediaan | Rata-rata tertimbang (moving average) atau FIFO belum dipilih. | Terbuka |
| A7 | Opsi tambahan container (W03) | Kalimat terpotong: "Instalasi listrik, ". | Terbuka |
| A8 | Katalog Printshop rinci | Belum ada di repositori (nomor dokumen SELESAI_01/02 belum diunggah). | Terbuka |

## B. Selisih situs desainajadulu.com dengan dokumen internal

Data situs diambil 6 Desember 2026. Rincian ada di `docs/data-situs-publik.md`.

| No | Hal | Situs (beranda) | Dokumen internal | Status |
|---|---|---|---|---|
| B1 | Durasi desain 3D (W01) | 3–7 hari kerja | 14 hari kerja | **Diputuskan: 3–7 hari kerja** |
| B2 | Durasi container booth (W03) | 4–6 minggu | 2–3 minggu | **Diputuskan: 2–3 minggu** |
| B3 | Durasi fit-out (W06) | 3–8 minggu | 3–4 minggu | **Diputuskan: 3–4 minggu** |
| B4 | MOQ paperbag (P01) | 50 pcs | 100 pcs | **Diputuskan: 100 pcs** |
| B5 | MOQ tote bag (P02) | 24 pcs | 100 pcs | **Diputuskan: 100 pcs** |
| B6 | MOQ kaos (P04) | 6 pcs DTF / 12 pcs sablon | 2 pcs DTF / 12 pcs | **Diputuskan: DTF 2 pcs, sablon 12 pcs** |
| B7 | MOQ nota (P07) | 10 buku | 40 blok | **Diputuskan: 40 blok** |
| B8 | MOQ undangan (P11) | 50 pcs | 100 pcs | **Diputuskan: 100 pcs** |

## C. Ketidakkonsistenan di dalam situs

| No | Hal | Temuan | Status |
|---|---|---|---|
| C1 | Container booth | Halaman SEO: mulai Rp3,8 juta/m², minimal 6 m², produksi 7 hari. Beranda: 4–6 minggu. | Terbuka |
| C2 | Harga gerobak | Halaman SEO menulis mulai Rp1,8 juta; data produk di halaman yang sama Rp1.345.000. | Terbuka |
| C3 | Nomor telepon di footer | Ada nomor contoh "+621234567890" selain WhatsApp resmi. | Terbuka |
| C4 | Jam operasional | Situs: Senin–Sabtu 09.00–18.00. Direktori pihak ketiga: buka 24 jam. | Terbuka |

## D. Keputusan teknis

| No | Hal | Catatan | Status |
|---|---|---|---|
| D1 | Printer struk | Merek, model, dan sambungan (Bluetooth/USB) belum diketahui. | **Diputuskan: printer struk Bluetooth sudah ada (merek dan model menyusul)** |
| D2 | Hosting PostgreSQL | **VPS sendiri**: satu VPS menjalankan server Next.js dan PostgreSQL (staging dan produksi terpisah). Penyedia, ukuran, dan biaya bulanan menunggu persetujuan Owner sebelum dibeli; cadangan otomatis wajib (dad-postgres). | Diputuskan Owner 11 Desember 2026 (jenis); penyedia dan biaya menunggu |
| D3 | WhatsApp | Tahap awal: tombol buka WhatsApp dengan pesan siap kirim. Pengiriman otomatis (WhatsApp Business Platform) butuh verifikasi dan biaya. | Terbuka |
| D4 | Indikator pintar kasir | Isi indikator belum dirinci. | Terbuka |
| D5 | Aplikasi member pelanggan | Fitur yang diberikan ke pelanggan belum dirinci. | Terbuka |
| D6 | Perlindungan cabang `main` di GitHub | Ditemukan di TASK-001 (7 Desember 2026): GitHub menolak dengan pesan "Upgrade to GitHub Pro or make this repository public". Repositori `desainajadulu-DAD/system` privat di paket gratis. Pilihan: berlangganan GitHub Pro, atau tetap tanpa perlindungan dengan disiplin semua perubahan lewat pull request. Membuat repositori publik tidak disarankan karena berisi data bisnis. Sampai diputuskan, `main` tidak terlindungi. | Terbuka |
| D7 | Sumber data bawaan per build | Ditetapkan sementara di TASK-009 (8 Desember 2026): Android debug dan web pengembangan memakai data contoh; Android rilis dan web produksi memakai API. Bisa diganti lewat `-Pdad.sumberData` (Android) dan `NEXT_PUBLIC_SUMBER_DATA` (web). Mohon konfirmasi Owner. | Terbuka |
| D8 | Alamat API staging dan produksi | Belum ditetapkan, sehingga `dad.alamatApi` dan `NEXT_PUBLIC_ALAMAT_API` masih kosong. Build rilis Android dengan sumber `api` gagal saat repositori pertama dipakai bila alamat kosong; build rilis belum dibuat. Terkait D2 (hosting). | Terbuka |
| D9 | Data contoh ikut di APK | Data contoh kontrak dibundel di semua build Android (sekitar beberapa KB) agar repositori palsu bisa dipakai di HP. Pilihan nanti: hanya di build debug. Data contoh tidak boleh berisi data pelanggan asli. | Terbuka |
| D10 | Letak berkas turunan kontrak | Dokumen OpenAPI ditulis ke `docs/api/openapi.json`; data contoh Android ke `android/core/data/contoh/` dengan indeks `indeks-contoh.json`. Keduanya dibuat `npm run kontrak:ekspor` dan dijaga tes. | Tafsiran TASK-009, mohon konfirmasi |
| D11 | Pustaka baru Android (TASK-017) | `androidx.biometric` 1.4.0 untuk dialog sidik jari dan `androidx.fragment` 1.9.1 karena dialog itu butuh `FragmentActivity`. Biometric ikut menarik `appcompat` sehingga ukuran APK bertambah sedikit. Keduanya lisensi Apache 2.0 dari Google. | Tafsiran TASK-017, mohon konfirmasi |
| D12 | Kekuatan kunci sidik jari (TASK-017) | Sidik jari hanya membuka layar kunci di HP; token sesi sudah terenkripsi kunci Android Keystore, tetapi kunci itu tidak diikat ke sidik jari (tanpa `CryptoObject`). Pilihan yang lebih ketat: kunci Keystore yang hanya bisa dipakai setelah sidik jari, dengan risiko sesi hilang bila sidik jari di HP diubah. | Terbuka |

## E. Workflow tim

Rincian di `docs/workflow-tim.md`. Daftar status pesanan usulan di sana juga menjadi jawaban yang diajukan untuk A1 dan A2.

| No | Hal | Catatan | Status |
|---|---|---|---|
| E1 | Tim workshop | Jumlah, nama, dan siapa kepala produksi; tiap orang perlu akun sendiri. | **Diputuskan: kepala produksi workshop Heru (anggota lain perlu dikonfirmasi)** |
| E2 | Beban Ayura | Ayura memegang kasir, layanan pelanggan, SPK, QC, dan serah terima. Perlu dipertimbangkan QC atau serah terima workshop dipegang kepala produksi. | **Diputuskan: QC dan serah terima workshop dipegang kepala produksi** |
| E3 | Pesanan langsung di kasir | Produk cepat (stempel, ID card instan, sticker) dibayar lunas di depan, tanpa alur DP 50%. | **Diputuskan: pesanan cepat di kasir lunas di depan** |
| E4 | Batas revisi desain | Per jenis produk. Katalog workshop menyebut 2 kali revisi gratis untuk desain 3D. | **Diputuskan: printshop 3 kali revisi gratis; desain 3D tetap 2 kali sesuai katalog** |
| E5 | Batas waktu tindak lanjut | Berapa lama penawaran tanpa jawaban sebelum pengingat muncul. | **Diputuskan: pengingat follow up setelah 1 hari** |

## F. Workflow pelanggan

Rincian di `docs/workflow-pelanggan.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| F1 | Persetujuan lewat tautan | Pelanggan boleh menyetujui penawaran dan desain lewat tautan status. | **Diputuskan** 6 Desember 2026: boleh |
| F2 | Termin proyek workshop besar | Container, fit-out, dan proyek berminggu-minggu: apakah tetap DP 50/50 atau termin sesuai progres. | **Diputuskan: termin bertahap sesuai progres; persentase per proyek di penawaran** |
| F3 | Layanan korporat | Penawaran berkop, PO pelanggan, faktur pajak, pembayaran tempo. | Terbuka |
| F4 | Payment gateway | QRIS atau virtual account otomatis, dan siapa menanggung biayanya. | Terbuka |
| F5 | Paket buka usaha | Isi paket dan harga gabungan workshop + printshop. | Terbuka |
| F6 | Program rujukan | Bentuk hadiah untuk pelanggan yang membawa pelanggan baru. | Terbuka |
| F7 | WhatsApp Business Platform (API) | Kapan pindah dari kirim satu ketuk ke notifikasi otomatis berbayar. | Terbuka |
| F8 | Riset pesaing | Pesaing workshop dan printshop di Tebing Tinggi belum diriset. | Terbuka |

## G. Alur pembayaran

Rincian di `docs/alur-pembayaran.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| G1 | Rekening dan e-wallet resmi | Metode diputuskan: transfer bank, e-wallet, tunai, QRIS. Nama bank, e-wallet, dan pemilik akun masih perlu diisi. | Terbuka (sebagian) |
| G2 | Ketentuan pembatalan | Bagian DP yang dikembalikan menurut tahap pekerjaan. | **Diputuskan: DP tidak dikembalikan bila pelanggan membatalkan** |
| G3 | Barang belum dilunasi atau belum diambil | Batas waktu dan tindakan setelahnya. | Terbuka |
| G4 | Status perpajakan | PKP atau bukan; perlakuan pajak di invoice. | Terbuka |
| G5 | Tempo korporat | Batas kredit dan lama tempo (terkait F3). | Terbuka |
| G6 | Pengeluaran kecil dari kas | Boleh atau tidak, dan batasnya. | Terbuka |
| G7 | Setor tunai | Jadwal setor kas ke rekening. | Terbuka |
| G8 | Lunas di depan untuk pesanan kasir | Sama dengan E3. | **Diputuskan: sama dengan E3** |

## H. Identitas merek

Rincian di `docs/brand/identitas-merek.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| H1 | Berkas logo asli dan kode warna resmi | Warna saat ini diambil dari gambar PNG. | Terbuka |
| H2 | Varian logo | Latar transparan, satu warna, ikon aplikasi. | Terbuka |
| H3 | Font resmi | Jenis huruf wordmark. | Terbuka |

## I. Arah visual

Rincian di `docs/desain/arah-visual.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| I1 | Template codexrui | Dibeli untuk web manajemen, atau hanya inspirasi gaya. | Terbuka |
| I2 | Tampilan cerah, font Plus Jakarta Sans, dan daftar animasi | Disetujui Owner secara lisan. | **Diputuskan** 6 Desember 2026 |
| I3 | Warna chip status di mode gelap | `arah-visual.md` hanya memberi warna status untuk latar terang. Sistem desain (TASK-005) memakai nilai yang sama di mode gelap karena chip membawa latarnya sendiri dan lulus kontras. Perlu dipastikan Owner, atau dibuat versi gelap tersendiri. | Terbuka |
| I4 | Berkas font Plus Jakarta Sans | Owner mengizinkan pengunduhan dari https://github.com/tokotype/PlusJakartaSans (SIL OFL 1.1). Ketebalan 400, 500, 600 dipasang di Android (TTF) dan web (WOFF2) beserta lisensinya. | **Diputuskan** 8 Desember 2026 |
| I5 | Ungu tua di `identitas-merek.md` | `docs/brand/identitas-merek.md` menyebut Ungu tua `#583A83`, sedangkan palet `arah-visual.md` memakai Ungu 700 `#54377A`. Sistem desain mengikuti palet `arah-visual.md` dan tidak memakai `#583A83`. | Terbuka |
| I6 | Urutan TASK-005 sebelum TASK-009 | TASK-005 tertulis bergantung pada TASK-009 (kontrak API), tetapi dikerjakan lebih dulu atas permintaan Owner untuk fokus UI/UX (8 Desember 2026). Isi TASK-005 tidak memakai kontrak API. Cabangnya bertumpu pada cabang TASK-004, jadi di-merge setelah TASK-002 sampai TASK-004. | Dicatat |
| I7 | "Chip status dengan 12 warna" di TASK-006 | `docs/TASKS.md` menyebut 12 warna, sedangkan PRD 5.2 dan `sistem-desain.md` 1.3 memetakan **12 status ke 5 kelompok warna** (abu-abu, oranye, teal, merah, hijau). Komponen mengikuti PRD: 12 chip, 5 kelompok warna. Tidak ada warna baru yang dikarang. | Dicatat |
| I8 | Nama tampilan status pesanan | Chip memakai nama status PRD 5.2 dalam huruf kalimat: "Inquiry", "Penawaran terkirim", "Menunggu DP", "Proses desain", "Menunggu persetujuan desain", "Produksi", "QC", "Perbaikan", "Menunggu pelunasan", "Siap diserahkan", "Selesai", "Dibatalkan". "Inquiry" masih istilah Inggris (permintaan atau brief awal); perlu dipastikan Owner apakah diganti, misalnya "Brief masuk". Teks ada di `android/core/desain/src/main/res/values/strings.xml`. | Terbuka |
| I9 | Centang Berhasil di mode gelap | `sistem-desain.md` bagian 6 memakai `status.selesai.teks` (`#27500A`) untuk centang. Di kolom isian mode gelap warnanya kurang kontras dengan latar arang. Ikut diputuskan bersama I3. Di tombol dan snackbar, centang memakai warna isi komponen agar selalu terbaca. | Terbuka |
| I10 | Validasi nomor WhatsApp | Tombol WhatsApp hanya menerima nomor HP Indonesia (`08…`, `+62 8…`, `628…`) tanpa batas panjang, karena aturan panjang nomor belum ditetapkan. Kolom nomor WhatsApp lengkap dikerjakan bersama layar pelanggan. | Terbuka |
| I11 | Latar dan tulisan layar | Owner menilai latar berwarna dan judul ungu rata tengah tidak profesional. Diganti: latar putih netral (tablet: kartu putih di atas Arang 50), judul Arang 500 rata kiri, teks sekunder Arang 400 `#5F6367` (nada baru, 6,1:1 di putih), ungu hanya untuk tombol utama dan elemen aktif. Menggantikan aturan latar gradasi ungu 50–teal 50 di `arah-visual.md` bagian 4. Logo belum dipasang di layar karena versi latar transparan belum ada (H2); sementara memakai nama usaha sebagai teks. Kode semula I9 (bentrok dengan I9 centang Berhasil); di commit dan PR #14 masih tertulis I9. | **Diputuskan** 8 Desember 2026 |

## J. Kanal digital

Rincian di `docs/kanal-digital.md`. Owner memutuskan Google Maps dan seluruh media sosial wajib ada di sistem (6 Desember 2026).

| No | Hal | Catatan | Status |
|---|---|---|---|
| J1 | Daftar kanal resmi | Konfirmasi kanal dari situs, tambah yang belum ada. | Terbuka |
| J2 | Profil Bisnis Google | Siapa pemilik dan pengelola akses. | Terbuka |
| J3 | Google Maps Platform berbayar | Peta tertanam dan pencarian alamat di tahap lanjutan. | Terbuka |
| J4 | Posting otomatis media sosial | Tahap lanjutan; syarat tiap kanal diperiksa dulu. | Terbuka |

## L. Absensi dan penggajian

Rincian di `docs/fitur-tambahan.md`. Owner menyetujui pembagian tahap fitur tambahan (6 Desember 2026).

| No | Hal | Catatan | Status |
|---|---|---|---|
| L1 | Cara hitung gaji | Bulanan, harian, atau campuran menurut status training dan tetap. | Terbuka |
| L2 | Jam kerja | Hari dan jam kerja, toleransi terlambat, shift, lembur. | Terbuka |
| L3 | Komponen gaji | Tunjangan, lembur, potongan, BPJS, PPh 21. | Terbuka |
| L4 | Riset aturan | Upah minimum Kota Tebing Tinggi, masa percobaan, BPJS, PPh 21. | **Selesai** 6 Desember 2026, lihat `docs/penggajian.md` |

Jawaban Owner 6 Desember 2026: gaji harian sesuai hadir; komponen lembur dan potongan telat atau tidak hadir; Senin–Sabtu 08.00–18.00; tanpa toleransi terlambat. Riset menemukan risiko hukum (R1–R7 di `docs/penggajian.md`), sehingga L1–L3 menunggu keputusan lanjutan L1a, L2a, L3a, L5, L6.

Catatan: situs menulis jam operasional 09.00–18.00, sedangkan jam kerja karyawan 08.00–18.00. Keduanya bisa berbeda (jam layanan dan jam kerja), tetapi perlu dikonfirmasi.

## M. Persiapan PRD

| No | Hal | Catatan | Status |
|---|---|---|---|
| M1 | Data awal | Jawaban saling bertentangan: memindahkan data lama sekaligus mulai dari nol. Perlu dipastikan data mana yang dipindahkan. | Terbuka |
| M2 | Target 1 bulan untuk semua fitur | Risiko tinggi tidak tercapai oleh satu pelaksana; PRD menyusun urutan bangun agar fitur terpenting siap lebih dulu. | Diputuskan Owner, dipantau |

## K. Model dua jalur

Rincian di `docs/model-dua-jalur.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| K1 | Model satu inti, dua jalur | Jalur Cetak dan Jalur Proyek dengan inti bersama, termasuk pesanan gabungan. | **Diputuskan: disetujui, termasuk pesanan gabungan** |

## N. Pertanyaan baru dari penyusunan PRD (6 Desember 2026)

Ditemukan saat menyusun `docs/PRD.md`. Sistem dibangun dengan pengaturan yang bisa diisi kemudian; nilai di bawah tidak dikarang.

| No | Hal | Catatan | Status |
|---|---|---|---|
| N1 | Termin proyek belum dibayar | Bila termin Jalur Proyek di tengah produksi belum dibayar: produksi dihentikan, atau hanya diberi peringatan. Sampai diputuskan, sistem hanya memperingatkan. | Terbuka |
| N2 | Masa berlaku penawaran standar | SOP mewajibkan masa berlaku di penawaran, tetapi lamanya belum ditetapkan. Sampai diputuskan, diisi manual per penawaran. | Terbuka |
| N3 | Titik lokasi dan radius absensi | Koordinat toko dan workshop (satu tempat atau terpisah) dan radius absen yang dianggap sah. | Terbuka |
| N4 | Kebijakan pembulatan | Pembulatan harga (misalnya banner per m²), nominal DP, dan perhitungan gaji: ke rupiah terdekat, ke atas, atau ke ratusan rupiah. Master Satuan bagian 8 butir 7 meminta kebijakan tersendiri. Sampai diputuskan, sistem memakai nilai sementara "ke rupiah terdekat" yang ditandai jelas. Kalkulator harga (TASK-021) memakai nilai sementara ini lewat konstanta `PEMBULATAN_HARGA_SEMENTARA` (setengah rupiah dibulatkan ke atas), dipindah ke pengaturan sistem setelah N4 diputuskan. | Terbuka |
| N5 | Lokasi cadangan data | Cadangan wajib di luar server (misalnya penyimpanan awan terpisah). Lokasi dan biayanya perlu dipilih dalam anggaran Rp500.000 per bulan. | Terbuka |
| N6 | Jam kerja Sabtu | Senin–Sabtu masing-masing 7 jam efektif = 42 jam seminggu, di atas batas 40 jam untuk 6 hari kerja (PP 35/2021, tetap di UU 27/2026). Pilihan umum: Sabtu 5 jam efektif, atau 2 jam per minggu dibayar sebagai lembur dengan persetujuan. | Terbuka |
| N7 | Menu web per peran (TASK-008) | Bilah samping mengikuti kolom "Hak utama" PRD bagian 2. Dua tafsiran yang belum tertulis tegas: (1) **semua karyawan** melihat menu Absensi karena tiap orang mencatat kehadirannya sendiri, padahal PRD hanya menyebutnya untuk Produksi dan Manager; (2) **Admin** melihat Katalog dan harga karena penawaran butuh kalkulator harga (hanya baca; mengubah harga tetap terlarang). Hanya mengatur menu yang tampil; hak akses di server dibuat di TASK-013. | Menunggu konfirmasi Owner |
| N8 | Menu bawah Android per peran (TASK-007) | Menu bawah HP (Beranda, Pesanan, Kasir, Produksi, Lainnya) mengikuti kolom "Hak utama" PRD bagian 2, sejalan dengan bilah samping web (N7 di TASK-008). Tafsiran yang perlu dikonfirmasi: Manager tanpa menu Produksi; Desainer, Kepala produksi, dan Produksi hanya Beranda, Produksi, Lainnya; Periklanan hanya Beranda dan Lainnya (kanal digital dan laporan sumber pelanggan nanti di Lainnya). Menu hanya mengatur tampilan; hak akses tetap diperiksa server (TASK-013). | Menunggu konfirmasi Owner |
| N9 | Batas salah PIN (TASK-017) | PIN 6 angka diperiksa di HP dan tidak pernah dikirim ke server. Setelah **5 kali salah berturut-turut**, sesi di HP dihapus dan pengguna wajib masuk lagi dengan nomor HP dan kata sandi. Angka 5 meniru batas gagal masuk AKS-06 karena PRD tidak menyebut batas PIN. | Menunggu konfirmasi Owner |
| N10 | Kapan aplikasi terkunci (TASK-017) | Saat ini PIN atau sidik jari diminta setiap aplikasi dibuka dari keadaan mati (proses baru). Kunci otomatis setelah sekian menit di latar belakang belum dibuat karena lamanya belum ditentukan. | Terbuka |
| N11 | PIN yang mudah ditebak (TASK-017) | PIN seperti 123456 atau 111111 belum ditolak. Pilihan: tolak daftar PIN lemah, atau biarkan. | Terbuka |
| N12 | Masa berlaku sesi (TASK-017) | PRD belum menyebut berapa lama sesi login berlaku sebelum wajib masuk lagi. Data contoh kontrak memakai 30 hari hanya sebagai contoh; nilai sebenarnya ditetapkan server (TASK-011). **Diputuskan Owner 10 Desember 2026: 30 hari**, dipakai di TASK-011 dan dipindah ke pengaturan sistem di TASK-015. Owner juga memutuskan TASK-012 (verifikasi dua langkah) dikerjakan tepat setelah TASK-011. | Diputuskan |
| N13 | Buka kunci tanpa internet (TASK-017) | Bila server tidak terjangkau saat buka kunci, aplikasi tetap terbuka dengan PIN atau sidik jari agar kerja di toko tidak berhenti. Sesi yang dicabut Owner baru terdeteksi saat permintaan berikutnya ke server ditolak, lalu pengguna dibawa ke layar masuk dengan pesan. | Menunggu konfirmasi Owner |
| N14 | Perubahan peran di HP (TASK-017) | Menu bawah memakai peran dari login terakhir. Bila Owner mengubah peran seseorang, menu di HP baru berubah setelah orang itu masuk lagi; hak akses sesungguhnya tetap diperiksa server per permintaan (TASK-013). Peran baru yang belum dikenal aplikasi hanya mendapat Beranda dan Lainnya. | Menunggu konfirmasi Owner |
| N15 | Akun contoh untuk tinjauan (TASK-017) | Data contoh kontrak `akses` memakai akun rekaan: Owner `081200000001` (perlu kode verifikasi `246810`) dan Admin `081200000003`, dengan kata sandi contoh di `server/src/kontrak/akses/contoh/`. Bukan akun nyata dan tidak berlaku di server sungguhan. | Informasi |
| N16 | Siapa membuka antrean persetujuan (TASK-018) | `docs/TASKS.md` TASK-018 menulis "peran selain Owner tidak bisa membuka layar ini" untuk ketiga layar, sedangkan `docs/FITUR.md` F-016 memberi antrean persetujuan ke Owner, Manager, dan Admin. Diputuskan mengikuti `FITUR.md`: layar Pengguna (F-012) dan Pengaturan (F-015) hanya Owner; antrean persetujuan (F-016) Owner, Manager, dan Admin. Siapa boleh menyetujui permintaan apa tetap mengikuti batas di pengaturan (A5) dan aturan pencatat tidak boleh memverifikasi pembayarannya sendiri. | **Diputuskan** 8 Desember 2026 |
| N17 | Owner memutuskan langkah Manager di antrean persetujuan (TASK-018) | Permintaan bertahap (Manager memeriksa, lalu Owner menyetujui) boleh diputuskan Owner di langkah mana pun, termasuk meneruskan langkah pemeriksaan Manager saat Manager berhalangan; Owner tetap menyetujui di langkahnya sendiri. Manager hanya memutuskan langkah Manager, Admin tidak memutuskan, dan pemohon tidak pernah memutuskan permintaannya sendiri (APV-02). Aturan ada di fungsi `bolehMemutuskan` (`server/src/app/(kelola)/persetujuan/_data/repositori-persetujuan.ts`) dan wajib diikuti backend TASK-016. | **Diputuskan** 8 Desember 2026 |
| N18 | Matriks hak akses awal dan peran Pelanggan (TASK-010) | TASK-010 meminta "8 peran dari PRD bagian 2", sedangkan kontrak `akses` hanya memuat 7 peran akun internal. Ditempuh tanpa mengubah kontrak: tabel `peran` memuat 8 baris, `PELANGGAN` ditandai bukan akun internal dan ditolak basis data bila dipasang ke akun karyawan. Matriks hak akses awal per modul (`LIHAT`, `KELOLA`, `SETUJUI`) disusun dari PRD bagian 2 dan 4, `docs/workflow-tim.md` bagian 2, serta N16 dan N17, dengan sumber tiap baris di `server/src/db/migrasi/0005_data_awal_peran_hak_akses.ts`. Yang perlu dikonfirmasi Owner: (a) Manager hanya melihat katalog (tidak mengelola), (b) Admin hanya melihat modul notifikasi karena templat diubah Manager (NTF-02), (c) Produksi boleh mencatat instalasi di serah terima, (d) Manager tidak mendapat akses stok, BOM/HPP, dan kanal digital karena PRD tidak menyebutnya. Hak atas data milik sendiri (absen, izin, slip gaji) berlaku untuk semua karyawan dan diperiksa di modulnya. Pemeriksaan per endpoint dibangun di TASK-013. Owner menyetujui matriks dan keempat butir (a)–(d) apa adanya saat menyetujui PR #16. | **Diputuskan** 8 Desember 2026 |
| N19 | Jalur cepat POS: aplikasi Android dan kasir didahulukan | Semula kasir ada di G4 (urutan 57–59). Owner memutuskan aplikasi Android dan kasir (POS) didahulukan: urutan 13–32 di `docs/TASKS.md` kini memuat layar kasir, katalog, struk, layar harga web, login dan hak akses server, jejak audit, katalog dan harga server, kasir server, testing, lalu deploy. Pesanan cepat dan pembayaran lunas kasir memakai tabel yang nanti dipakai ulang TASK-034/035/036. Masih menahan kasir dipakai sungguhan: A8 (katalog printshop rinci), D2/D8 (hosting dan alamat API), G6, G7, D4, merek printer Bluetooth, dan perilaku kasir saat internet putus. | **Diputuskan** 10 Desember 2026 |
| N20 | Tampilan kasir bergaya aplikasi kasir modern dengan merek DAD | Atas permintaan Owner (gambar acuan dasbor kasir): bilah samping ungu dengan logo dan nama "Desain Aja Dulu · Workshop & Printshop" di tablet (versi ringkas ikon di 600–839 dp), sapaan kasir, spanduk ungu berisi keadaan kasir nyata (bukan promo karangan), ubin kategori berikon, kartu produk bergambar kategori, panel keranjang dengan kartu saldo laci. Logo memakai turunan sementara `dad_logo_tanda.png`: tanda DA dipotong dari `docs/brand/logo-dad.png` dan latar abunya dibuang. Diganti bila Owner menyerahkan logo transparan resmi (H1, H2). Ikon kategori dari Material Icons (Apache-2.0), sama dengan ikon aplikasi lainnya. | **Diputuskan Claude** 10 Desember 2026 |
| N21 | Batal (void) transaksi kasir | Siapa yang menyetujui void (usulan: Manager/Ananda; void oleh Ananda disetujui Surya), dan sampai kapan void boleh dilakukan (usulan: hanya sebelum tutup kasir di sesi yang sama). Dibutuhkan TASK-117. **Owner memutuskan 14 Desember 2026:** void oleh kasir disetujui Manager; void yang diajukan Manager disetujui Owner; Owner boleh menyetujui void siapa pun; pengaju tidak boleh menyetujui void-nya sendiri. Void hanya di sesi kasir yang sama sebelum tutup kasir, uang tunai dikembalikan dari laci; setelah tutup kasir koreksi lewat alur refund (`docs/alur-pembayaran.md` bagian 7). Diterapkan di TASK-117 (rincian teknis N43). | **Diputuskan Owner** 14 Desember 2026 |
| N22 | Skill OpenUI tanpa lisensi MIT | Repositori `thesysdev/skills` tidak menyertakan lisensi, padahal aturan CLAUDE.md bagian 4 mewajibkan MIT. Owner memilih memasangnya ke proyek sebagai pengecualian, untuk asisten AI di web manajemen (tanya-jawab, dasbor kasir, demo obrolan). Isi skill hanya teks, sudah diperiksa. Penerapan (keputusan Claude): menu "Asisten AI" di web manajemen hanya untuk Owner; rute `/api/v1/asisten` mati sampai `ASISTEN_AI_AKTIF=1`, `THESYS_API_KEY`, dan `ASISTEN_AI_MODEL` diisi, dan **tidak boleh diaktifkan di server publik sebelum TASK-011** karena belum memeriksa pengguna; asisten hanya membaca data contoh dan tidak bisa mengubah data; riwayat obrolan hanya di browser. Perluasan "seluruh kemampuan" (permintaan Owner 10 Desember 2026): asisten mengambil data per pertanyaan lewat 4 alat baca-saja di server (`ringkasan_kasir`, `ringkasan_pesanan`, `cari_pesanan`, `cari_web`), menampilkan dasbor, grafik, tabel, tombol lanjutan, dan formulir; aturan bawaan OpenUI yang menyuruh model mengarang data realistis dibuang karena bertentangan dengan aturan "jangan mengarang angka bisnis"; pencarian web memakai Search API Gateway (kuota gratis 200 per bulan, lewat itu memakai kredit). Aplikasi Android: modul `fitur:asisten` (OpenUI Compose 1.3.0) dengan 15 komponen DAD sendiri (kartu, metrik, grafik batang dan garis, tabel, tombol lanjutan, formulir, tautan sumber); layar "Asisten AI" di menu Lainnya hanya untuk Owner; data contoh dulu (repositori palsu menyusun jawaban dari data contoh kasir), lalu server lewat `klien: "android"`. Server memakai spesifikasi pustaka Android (`openui-android.spec.json`, dibuat ulang dengan `./gradlew :fitur:asisten:openuiExportSpec`) dan prompt lengkap, bukan mode cloud, sesuai panduan OpenUI Android. Masih terbuka untuk Owner: model Gateway yang dipakai (biaya) dan apakah Manager atau peran lain boleh membuka asisten. | **Diputuskan Owner** 10 Desember 2026 |
| N23 | Jalur terbit aplikasi tim di Play Store | Aplikasi pelanggan (`app-member`) dirancang untuk Play Store umum (MBR-05). Untuk aplikasi tim (Owner, kasir, karyawan) Claude menyarankan jalur pengujian tertutup atau privat di Play Console, bukan publik, karena isinya data internal toko. Menunggu keputusan Owner: privat/tertutup atau publik. | Menunggu Owner |
| N24 | Rincian verifikasi dua langkah (TASK-012) | Pendaftaran aplikasi autentikator dilakukan sendiri oleh Owner/Manager saat pertama kali masuk (kata sandi benar → kode QR → kode pertama mengaktifkan). 10 kode cadangan sekali pakai. Kode salah ikut hitungan kunci 5 kali gagal (AKS-06). Rahasia TOTP disimpan terenkripsi dengan kunci server `KUNCI_RAHASIA_TOTP` yang dibuat Owner saat pemasangan server. Owner yang kehilangan HP autentikator dan semua kode cadangannya belum punya jalur pemulihan; Manager dipulihkan Owner lewat fitur reset yang belum dibuat. | Diputuskan Claude 10 Desember 2026; jalur pemulihan Owner terbuka |
| N27 | Aturan jadwal dan nilai awal pengaturan (TASK-015) | PGT-02 tidak merinci beberapa hal; yang ditempuh: (a) nilai berlaku dihitung dari waktu transaksi, bukan hanya tanggalnya, sehingga perubahan pukul 14.00 yang berlaku hari itu tidak mengubah transaksi pukul 09.00 hari yang sama (`ambilPengaturan(db, kunci, waktu)` di `server/src/modul/pengaturan/baca.ts`); (b) tanggal berlaku lampau ditolak karena akan mengubah transaksi yang sudah terjadi; (c) bila ada jadwal yang belum berlaku, jadwal baru **menggantikannya** (jadwal lama tidak dihapus, hanya ditandai digantikan di `riwayat_pengaturan.membatalkan_id`), sedangkan perubahan yang langsung berlaku tidak menghapus jadwal, sama dengan perilaku layar contoh TASK-018; (d) nilai awal (DP 50% dari SOP, batas Rp30.000 A5, tindak lanjut 1 hari E5, revisi 3 dan 2 E4) berlaku sejak **6 Desember 2026** (tanggal keputusan) dan disimpan di tabel `pengaturan`, bukan di riwayat, karena saat migrasi belum ada akun Owner; jadi riwayat baru berisi perubahan sesudahnya (data contoh kontrak menampilkan nilai awal sebagai riwayat atas nama Surya). Rekening resmi (G1), lokasi dan radius absensi (N3), serta jam kerja (N6) tetap kosong sampai diisi Owner. | Menunggu konfirmasi Owner |
| N28 | Layar pengaturan web belum memakai API dan pengaturan penggajian (TASK-015) | TASK-015 membuat API pengaturan sesuai kontrak (`GET /api/v1/pengaturan`, `PUT /api/v1/pengaturan/{kunci}`, `GET /api/v1/pengaturan/riwayat`), tetapi layar web `/pengaturan` masih memakai repositori contoh karena web manajemen belum punya login berbasis sesi (pelaku masih dari cookie peran contoh); menyambungkannya sekarang berarti melewati pemeriksaan sesi. Penyambungan dijadwalkan di KB-K TASK-016 ("layar TASK-017, TASK-018 tersambung ke API") setelah login web tersedia. Selain itu, PGT-01 menyebut pengaturan penggajian (GAJ-02), tetapi kontrak `pengaturan` belum memuat kuncinya; ditambahkan bersama task penggajian. | Menunggu konfirmasi Owner |
| N29 | Bukti lewat WhatsApp dan lacak pesanan (TASK-142, TASK-058) | Permintaan Owner 11 Desember 2026: pelanggan bisa mengirim bukti ke WhatsApp 0812-3491-5936 dan mengecek status semua pesanan. Yang ditempuh Claude: (a) nomor itu dipakai sebagai kontak WhatsApp resmi di profil toko (sumber: Owner dan `docs/kanal-digital.md`); (b) bukti lewat WhatsApp dicatat staf di panel dan tetap "Menunggu verifikasi"; pencatat tidak boleh memverifikasi; (c) status semua pesanan (cetak, proyek, gabungan, toko online) dibuka lewat tautan berkode acak `/s/{kode}`, atau dengan **nomor pesanan + 4 angka terakhir WhatsApp pemesan**, maksimal 5 percobaan gagal per 15 menit per alamat IP; (d) halaman status tidak menampilkan nomor WhatsApp, alamat, atau data sensitif pelanggan, dan hanya menghitung dana yang sudah terverifikasi. Owner menyetujui isi pesan WhatsApp, cara lacak (c), dan tautan Google Maps toko `goo.gl/maps/xfe6G7URBT4vQNRB8` (11 Desember 2026). | **Diputuskan Owner** 11 Desember 2026 |
| N30 | Hak akses katalog dan harga (TASK-023) | TASK-023 menulis "Owner dan Manager mengelola produk, varian, harga, dan aktivasi", sedangkan matriks hak akses migrasi 0005 memberi Manager hanya LIHAT untuk modul MST dengan catatan "tidak mengubah harga katalog tanpa persetujuan Owner". Selain itu MST-05 mewajibkan persetujuan Owner untuk harga, padahal APV-02 melarang pemohon memutuskan permintaannya sendiri. Yang ditempuh sementara di tahap frontend (DEMO): (a) Katalog dibuka Owner, Manager, Admin, dan Periklanan; Admin dan Periklanan hanya melihat. (b) Manager boleh mengubah data produk berstatus Draf atau Perlu verifikasi dan mengajukan harga; produk Aktif hanya diubah Owner. (c) Usulan harga dari Manager tidak berlaku sebelum Owner menyetujui. (d) Harga yang diisi Owner sendiri langsung tercatat "disetujui Owner", karena tidak ada orang lain yang berwenang menyetujuinya. (e) Status produk (aktivasi) dan konfirmasi butir checklist yang diperiksa tangan (konversi, BOM, HPP, uji dokumen) hanya Owner. (f) Produk Workshop yang dijual per penawaran tetap butuh harga disetujui untuk aktif, karena checklist bagian 9 mewajibkannya; produk tanpa harga tetap bisa ditawarkan lewat penawaran. Owner menyetujui butir (a) sampai (f) pada 13 Desember 2026. Backend TASK-019 sampai TASK-021 mengubah hak MST Manager menjadi LIHAT dan KELOLA lewat migrasi baru. | **Diputuskan Owner** 13 Desember 2026 |
| N31 | Hak akses pengaturan toko online (TASK-134) | Siapa yang mengubah rekening dan QRIS resmi, membuka checkout, aturan bayar, dan isi produk toko. Owner memilih: rekening, QRIS, buka/tutup checkout, aturan bayar (DP atau penuh), dan harga tambahan opsi **hanya Owner**; deskripsi, foto berizin, opsi tanpa harga, dan kebutuhan berkas **Owner dan Manager**. Semua perubahan tercatat di riwayat dan jejak audit. | **Diputuskan Owner** 13 Desember 2026 |
| N32 | Rincian layar dan kontrak pelanggan (TASK-025a) | (a) Sumber pelanggan memakai kanal di `docs/kanal-digital.md`: Datang langsung, WhatsApp, Google Maps, Instagram, TikTok, Facebook, YouTube, Situs, Tokopedia, Rekomendasi, Lainnya. (b) Titik lokasi dibaca dari tautan Google Maps panjang (pin `!3d!4d`, `@lintang,bujur`, atau parameter `q`/`query`/`ll`); tautan pendek `maps.app.goo.gl` tetap disimpan tanpa titik karena membukanya butuh permintaan ke Google, titiknya diisi saat backend (TASK-024). Tautan bukan Google Maps ditolak. (c) Maksimal 5 alamat per pelanggan, label Kirim atau Pasang. (d) Nomor WhatsApp disimpan dalam bentuk 62…; nomor yang sudah dipakai pelanggan lain ditolak (409 `NOMOR_WA_SUDAH_TERDAFTAR`) dan layar menampilkan tautan ke data lama. (e) Izin promosi WhatsApp dan izin portofolio terpisah; setiap perubahan izin mencatat waktu dan sumber. (f) Pelanggan tidak dihapus dari layar ini. | **Diputuskan Claude** 13 Desember 2026 |
| N33 | Hak akses pelanggan untuk Manager (TASK-025a) | TASK-025 menulis "Ayura dan Ananda mengelola pelanggan", sedangkan matriks migrasi 0005 memberi Manager hanya LIHAT untuk modul PLG dan menu web (N7) belum menampilkan Pelanggan untuk Manager. Owner memutuskan Manager cukup melihat: menu web Manager kini memuat Pelanggan dalam mode hanya-lihat (tanpa tambah dan ubah); Owner dan Admin mengelola. Matriks migrasi 0005 tidak berubah. Tampilan layar TASK-025a disetujui Owner pada tanggal yang sama. | **Diputuskan Owner** 13 Desember 2026 |
| N34 | Anonimisasi dan data pelanggan di server (TASK-024) | (a) Anonimisasi atas permintaan pelanggan (PLG-05) boleh dilakukan Owner dan Manager (keputusan Owner 13 Desember 2026), dengan alasan wajib minimal 10 huruf, karena tindakan ini menghapus data pribadi dan tidak bisa dibatalkan. Nama diganti "Pelanggan dihapus", nama usaha dan nomor dikosongkan, alamat dihapus, izin dicabut; baris pelanggan, saldo, dan transaksi tetap. Tombolnya belum ada di layar (perlu tinjauan tampilan); saat ini lewat API `POST /api/v1/pelanggan/{id}/anonimkan`. (b) Diputuskan Claude: jejak audit dan kunci idempotensi pelanggan tidak menyimpan nama, nomor, atau alamat, hanya kolom yang berubah, jenis, sumber, dan izin, agar anonimisasi benar-benar menghapus data pribadi. (c) Diputuskan Claude: riwayat, jumlah pesanan, dan transaksi terakhir kosong sampai modul penawaran, pesanan, dan pembayaran dibuat; saldo dibaca dari `saldo_pelanggan`. (d) Diputuskan Claude: alamat disimpan ulang saat diubah, jadi pesanan nanti wajib menyalin (snapshot) alamatnya sendiri. | (a) **Diputuskan Owner** 13 Desember 2026; (b)–(d) **Diputuskan Claude** 13 Desember 2026 |
| N35 | Layar pelanggan Android (TASK-025b) | Diputuskan Claude: (a) Pelanggan dibuka dari menu Lainnya, bagian "Data", untuk Owner, Manager, dan Admin; menu bawah tetap lima. Manager hanya melihat (N33): tombol tambah dan ubah tidak tampil, dan rute formulir menolak peran lain walau pintunya tersembunyi. (b) `BilahAtas` dan dialog "Buang perubahan?" dipindah dari aplikasi ke `core:desain` agar modul fitur memakainya; teks dan perilakunya sama. (c) Aturan titik Google Maps dan nomor WhatsApp disalin ke `core:umum` dengan kasus uji yang sama dengan server, untuk pratinjau di HP; titik yang disimpan tetap dihitung server. (d) Repositori palsu pelanggan menyimpan perubahan di memori selama aplikasi hidup agar alur tambah, detail, dan ubah bisa ditinjau tanpa server. (e) Formulir tidak punya draf (pilihan dialog hanya Buang dan Batal), sama dengan web. | **Diputuskan Claude** 13 Desember 2026 |
| N36 | Layar katalog dan kalkulator Android (TASK-022) | Diputuskan Claude: (a) Cabang lama `task/TASK-022-katalog-kalkulator*` dibuat sebelum kontrak katalog TASK-023 masuk `main` dan memakai nomor keputusan yang bentrok, jadi layar dibuat ulang di atas kontrak `server/src/kontrak/master`; cabang lama tidak dipakai. (b) Katalog dibuka dari menu Lainnya, bagian "Data", untuk Owner, Manager, Admin, dan Periklanan, sama dengan peran yang boleh membaca master produk di server; layar hanya membaca, perubahan produk dan harga tetap di web manajemen. (c) Server tidak punya endpoint kalkulator, jadi rumus `kalkulator.ts` disalin ke Kotlin (`core:data`, bilangan bulat dan BigInteger) dengan tabel contoh TASK-021 yang sama; bila rumus server berubah, salinan ini ikut diubah. (d) Repositori palsu memakai usulan contoh yang sudah disetujui dari kontrak (`keputusan-berhasil.json`, Rp1.000 per lembar untuk P10, bertanda "CONTOH BENTUK API, bukan harga asli DAD") agar kalkulator bisa ditinjau; tidak ada harga baru yang dikarang. Catatan harga tampil di layar. (e) Saringan jalur, kategori, dan pencarian dikerjakan di HP karena katalog hanya puluhan produk. | **Diputuskan Claude** 13 Desember 2026 |
| N37 | Cetak struk Bluetooth (TASK-072) | Diputuskan Claude: (a) Printer dipasangkan (pairing) dari pengaturan Bluetooth HP; aplikasi hanya memilih dari printer yang sudah dipasangkan, sehingga cukup izin "Perangkat di sekitar" (sambung) tanpa izin pemindaian atau lokasi. (b) Sambungan profil port serial (SPP) dibuka per cetak lalu ditutup, batas waktu 15 detik. (c) Teks struk diubah ke ASCII (misalnya × menjadi x) agar tidak muncul huruf acak di printer berkode halaman berbeda; kertas 58 mm = 32 kolom, 80 mm = 48 kolom; pilihan printer dan lebar disimpan per HP. (d) Server belum punya halaman struk, jadi cadangan WhatsApp mengirim isi struk sebagai teks (bukan tautan); tautan struk menyusul bersama tautan status (TASK-058). (e) Identitas toko di kepala struk (nama, alamat, WhatsApp, Google Maps) disalin dari `docs/kanal-digital.md` dan `docs/data-situs-publik.md` sampai pengaturan kanal ada di server. (f) Struk QRIS dan transfer berstatus "MENUNGGU VERIFIKASI", bukan lunas, sesuai alur verifikasi mutasi. Merek dan model printer (D1) masih ditunggu untuk uji cetak sungguhan. | **Diputuskan Claude** 14 Desember 2026 |
| N38 | Kasir di server (TASK-070) | Diputuskan Claude: (a) Kode barang kasir = kode varian; hanya varian dengan satu tingkat harga berlaku tanpa batas (jumlah minimum 1, tanpa maksimum) dan satuan jual bukan m² yang dijual di kasir, sehingga harga di layar selalu sama dengan harga server; produk lain lewat pesanan biasa. Endpoint baru `GET /api/v1/kasir/produk`. (b) Satu laci, satu sesi: hanya satu sesi kasir boleh berstatus DIBUKA (indeks unik di basis data). (c) Penomoran `KSR-TTTT-NNNN` untuk sesi dan `PSN-TTTT-NNNNN` untuk pesanan, tahun menurut tanggal WIB, dari `penghitung_dokumen` tanpa SEQUENCE. (d) Pesanan cepat tunai langsung berstatus SELESAI, non-tunai MENUNGGU_PELUNASAN (N39); pembayaran tercatat MENUNGGU_VERIFIKASI dan pembayaran tunai menjadi TERVERIFIKASI saat tutup kasir diverifikasi orang lain (bukan kasir atau penutup). (e) Bila HP tersambung server, kasir wajib daring: transaksi baru dianggap berhasil setelah server mencatatnya; kirim ulang memakai kunci idempotensi yang sama sehingga tidak tercatat dua kali. Dengan data contoh, semua tetap di HP. (f) Kelipatan pembelian belum disimpan di draf Room; draf lama dipulihkan tanpa kelipatan dan server tetap memeriksanya. (g) `setoran_kas` (menunggu G7) dan pengeluaran dari laci (menunggu G6) belum dibuat; selama itu laci tidak bisa mengeluarkan uang. | **Diputuskan Claude** 14 Desember 2026 |
| N39 | Penyerahan barang kasir yang dibayar QRIS atau transfer (TASK-070) | **Owner memilih: barang ditahan sampai Admin memverifikasi mutasi.** Pesanan kasir non-tunai dicatat `MENUNGGU_PELUNASAN`; verifikasi mutasi (TASK-037) memindahkannya ke `SIAP_DISERAHKAN`, dan serah terima (TASK-116) ke `SELESAI`. Pesanan tunai tetap langsung `SELESAI`. Layar kasir dan layar selesai menulis "barang ditahan". | **Diputuskan Owner** 14 Desember 2026 |
| N40 | Pelanggan di kasir (TASK-114) | Diputuskan Claude: (a) Pesanan kasir menyimpan rujukan `pelanggan_id` dan salinan nama serta nomor WhatsApp saat transaksi; kosong berarti "Pelanggan umum". Rujukan tidak bisa dipindah, dan salinan hanya bisa diubah oleh anonimisasi (trigger `jaga_pesanan`). (b) Nomor WhatsApp dikirim utuh ke kasir karena semua peran yang membuka kasir (Owner, Manager, Admin) berhak melihat pelanggan (PLG LIHAT). (c) Pelanggan baru dari kasir dibuat sebagai Perorangan, sumber Datang langsung, tanpa alamat dan tanpa izin promosi atau portofolio; data lengkap diisi lewat layar Pelanggan. (d) Pilihan pelanggan tidak disimpan di draf Room; draf yang dipulihkan kembali ke Pelanggan umum. (e) Anonimisasi pelanggan (N34) ikut mengganti salinan di pesanan menjadi "Pelanggan dihapus" tanpa nomor. (f) Riwayat, jumlah pesanan, dan transaksi terakhir pelanggan kini dibaca dari pesanan (melengkapi N34 butir c). (g) Struk lewat WhatsApp langsung membuka chat nomor pelanggan bila ada. | **Diputuskan Claude** 14 Desember 2026 |
| N41 | Catatan pesanan kasir (TASK-115) | Diputuskan Claude: (a) Catatan berupa satu teks bebas per baris keranjang, maksimal 500 huruf (teks stempel, ukuran huruf, warna tinta, nama di ID card), bukan kolom terpisah, agar cocok untuk semua produk kasir. (b) Produk yang wajib catatan ditandai di master produk (`wajibCatatanKasir`, centang di formulir produk web, diatur yang boleh mengubah produk sesuai N30); HP memblokir bayar dan server menolak transaksi tanpa catatan. (c) Catatan bagian dari salinan transaksi di `item_pesanan` yang append-only: tidak bisa diubah setelah tercatat; koreksi lewat batal transaksi (TASK-117). (d) Isi catatan tidak disalin ke jejak audit, hanya penanda `adaCatatan`, karena bisa berisi data pribadi. (e) Catatan disimpan di draf Room (versi 2, migrasi otomatis) agar tidak hilang saat aplikasi tertutup. (f) Foto dari kamera dan lampiran file asli dipindah ke TASK-115b karena penyimpanan berkas (TASK-050) belum ada. (g) Anonimisasi pelanggan (N34) tidak menghapus catatan baris; bila catatan berisi data pribadi pelanggan, ini perlu keputusan Owner. | **Diputuskan Claude** 14 Desember 2026; (g) menunggu Owner |
| N42 | Antrean pesanan kasir (TASK-116) | **Owner memutuskan 14 Desember 2026:** (a) Pesanan kasir masuk antrean (dikerjakan → diperiksa → siap diambil → diserahkan) hanya bila berisi produk yang ditandai "perlu dikerjakan" di master produk; barang siap jual tetap langsung diserahkan. (b) Semua staf toko (Owner, Manager, Admin, Desainer, Produksi) boleh menandai tahap mana pun, tanpa larangan orang yang sama mengerjakan dan memeriksa. (c) Pesanan QRIS atau transfer yang perlu dikerjakan baru boleh mulai dikerjakan setelah mutasinya terverifikasi; sebelum itu tampil "Menunggu verifikasi" dengan tombol Mulai terkunci. **Dijalankan Claude (TASK-116, keputusan teknis):** nomor ambil = bagian angka nomor pesanan; tahap diturunkan dari status PRD 5.2 (`PRODUKSI` tanpa/dengan pengerja = antre/dikerjakan, `QC` = diperiksa, `SIAP_DISERAHKAN` = siap diambil, `SELESAI` = diserahkan), lulus periksa selalu ke siap diambil karena pesanan baru dikerjakan setelah lunas; penguncian optimis dan kunci idempotensi; nomor WhatsApp pelanggan di antrean hanya untuk peran yang boleh melihat pelanggan (Owner, Manager, Admin); cari berupa angka = nomor ambil persis. **Owner menambahkan 14 Desember 2026:** Kepala Produksi ikut mendapat antrean (melihat dan menandai tahap); Periklanan tidak. | **Diputuskan Owner** 14 Desember 2026 |
| N43 | Void transaksi kasir (TASK-117) | Diputuskan Claude: (a) Pengajuan void disimpan di tabel khusus `pengajuan_void_kasir` (satu pengajuan menunggu dan satu yang disetujui per pesanan; pengaju bukan penyetuju dijaga CHECK basis data); modul persetujuan umum (TASK-016) belum dibangun, nanti disatukan. (b) Void yang diajukan Owner disetujui Manager, mengikuti aturan pengaju tidak menyetujui sendiri. (c) Void yang disetujui membuat pembayaran pembalik `DIBALIK` (metode dan sesi sama, dicatat atas nama kasir sesi) dan pesanan menjadi `DIBATALKAN`; transaksi asal tetap tampil dengan tanda dibatalkan. Pembalik dicatat atas nama kasir sesi agar Manager yang menyetujui tetap boleh memverifikasi tutup kasir. (d) Pengajuan yang masih menunggu saat tutup kasir menjadi `KEDALUWARSA`; koreksi sesudahnya lewat refund. (e) Void QRIS dan transfer diizinkan: pembalik non-tunai tidak mengurangi laci, pengembalian dana lewat transfer sesuai alur refund. (f) Manager membuka persetujuan void dari tombol "Persetujuan void" di layar kasir tertutup; Owner, Manager, dan Admin punya rute `kasir/void`. | Diputuskan Claude 14 Desember 2026 |

## T. Toko online (10 Desember 2026)

Dari permintaan Owner membangun toko online, panel verifikasi, member, dan CRM. Rincian: `docs/toko-online.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| T1 | Prioritas toko online | Owner meminta toko online dilanjutkan sampai siap operasional: backend toko dan task inti yang dibutuhkannya (pengaturan, katalog, pesanan, pembayaran, berkas) didahulukan. Urutan di `docs/toko-online.md` bagian 9. | Diputuskan Owner 11 Desember 2026 |
| T2 | Alamat publik toko | **desainajadulu.com/toko**: jalur di situs yang sudah ada. Situs publik meneruskan (rewrite/proxy) jalur `/toko` ke server sistem di VPS; rinciannya di TASK-141. | Diputuskan Owner 11 Desember 2026 |
| T3 | Produk siap beli | Belum ada produk dengan harga di dokumen (A8, katalog Workshop tanpa harga). Semua item tampil "Minta Penawaran" sampai Owner mengisi harga, opsi wajib, foto berizin, dan aturan bayar per produk. | Terbuka |
| T4 | Batas waktu pembayaran, masa berlaku penawaran, ketentuan revisi online | Dibuat kolom pengaturan; kosong = tidak ditampilkan. | Terbuka |
| T5 | Pengiriman | Area dan biaya kirim belum ada. Sementara checkout hanya menawarkan "Ambil di tempat"; pilihan kirim muncul setelah diatur. | Terbuka |
| T6 | Teks kebijakan | Pembatalan, refund, privasi, retensi data. Halaman Bantuan memakai teks yang diedit admin; sebelum diisi tampil "Belum diatur" dan checkout publik tertutup. Aturan G2 (DP tidak dikembalikan) sudah diputuskan dan ikut ditampilkan. | Terbuka |
| T7 | Kanal notifikasi dan kampanye | WhatsApp Business API (berbayar) atau email resmi. Sampai diputuskan, notifikasi hanya tampil di akun/tautan status dan WhatsApp satu ketuk oleh staf; kampanye tersimpan sebagai draf. | Terbuka |
| T8 | POS eksternal | Claude menganggap POS DAD = kasir di sistem ini (TASK-070). Bila ada aplikasi POS lain, Owner menyebut nama dan akses API-nya; adapter berlabel "Integrasi POS eksternal belum dikonfigurasi" sampai diuji. | Menunggu konfirmasi Owner |
| T9 | Peran CRM marketer dan petugas verifikasi | Petugas verifikasi = Manager (alur yang ada). Panel member dan CRM dibuka **Owner dan Manager**; peran CRM marketer baru tidak dibuat dulu. Dirinci Claude (least privilege): aturan program member (angka bisnis) dan persetujuan kampanye hanya Owner; Manager melihat pelanggan, segmen, persetujuan, funnel, dan menyusun draf kampanye. Admin dan peran lain tidak membuka CRM. | Diputuskan Owner 11 Desember 2026 |
| T10 | Hasil verifikasi "Perlu Pemeriksaan" | Diputuskan Claude: bukan status baru; pembayaran tetap `MENUNGGU_VERIFIKASI` dengan tanda perlu pemeriksaan dan catatan. "Nominal Tidak Cocok" dan "Belum Masuk" = `DITOLAK` dengan kode alasan. Status pembayaran yang ada tidak berubah. | Diputuskan Claude 10 Desember 2026 |
| T11 | Aturan DP per produk | Permintaan Owner: DP diatur per produk/jenis pekerjaan, tidak ditanam di kode. Aturan yang ada: DP 50% untuk pesanan proyek (A2, SOP). Diputuskan Claude: kolom pengaturan per produk/jenis dengan nilai awal Jalur Proyek 50% dari keputusan yang ada; produk siap beli kosong sampai diisi. Pembulatan nominal DP tetap menunggu N4. | Diputuskan Claude; angka produk siap beli menunggu Owner |
| T12 | Metode bayar toko online | Diputuskan dari permintaan Owner: checkout online hanya transfer bank dan QRIS statis resmi; e-wallet dan tunai tetap di kasir toko fisik. | Diputuskan Owner 10 Desember 2026 |
| T13 | Program member | Permintaan Owner menjawab sebagian D5/F6: ada poin, tier, voucher, dan aturan bisa diubah admin. Angka (poin per rupiah, nilai tukar, tier, masa berlaku) dan cara masuk akun (D5) belum diputuskan; program nonaktif sampai wizard diisi Owner. | Sebagian diputuskan |
| T14 | Batas teknis unggahan toko | Diputuskan Claude: batas keras 20 MB per berkas di sisi server bila Owner belum mengatur batas (DSN-01 menyerahkan batas ke pengaturan); pengaturan hanya boleh menurunkannya. Jenis berkas: JPG, PNG, WEBP, PDF, dengan ekstensi harus cocok dengan jenisnya. Jumlah per unggahan dari pengaturan. | Diputuskan Claude 10 Desember 2026 |
| T15 | Checkout langsung untuk produk ber-DP | Diputuskan Claude: checkout langsung hanya untuk produk beraturan bayar penuh. Produk ber-DP dipesan lewat penawaran sampai aturan pembulatan nominal DP (N4) diputuskan. Produk dengan aturan bayar berbeda dipesan terpisah. | Diputuskan Claude 10 Desember 2026 |
| T16 | Nominal DP di penawaran | Diputuskan Claude: nominal DP ditulis staf di setiap penawaran (bukan dihitung otomatis), sehingga tidak bergantung pada aturan pembulatan N4. Kontrak memastikan DP + sisa = total. Penawaran punya nomor versi; persetujuan pelanggan atas versi lama ditolak (`PENAWARAN_BERUBAH`). Masa berlaku kosong berarti tidak kedaluwarsa otomatis. | Diputuskan Claude 10 Desember 2026 |
| T17 | Tolak penawaran dan persetujuan promosi | Diputuskan Claude: alasan menolak penawaran opsional bagi pelanggan. Persetujuan promosi dicatat per kanal (WhatsApp, email) beserta waktu dan sumbernya; promosi email tidak bisa aktif tanpa alamat email. Pemberitahuan pesanan bukan promosi dan tidak bisa dimatikan pelanggan. | Diputuskan Claude 10 Desember 2026 |
| T18 | Hak akses panel toko online | Owner, Manager, dan Admin membuka panel toko online; Admin melihat pesanan, menambah catatan, dan membuka kasus, tetapi tidak memverifikasi pembayaran. Verifikasi oleh Manager atau Owner, dan tidak boleh oleh orang yang mencatat pembayaran itu. Kasus diselesaikan Manager atau Owner (bukan pembukanya, kecuali Owner); refund hanya disetujui Owner. Rekonsiliasi harian dan checklist produksi hanya Owner dan Manager. | Disetujui Owner 11 Desember 2026 |
