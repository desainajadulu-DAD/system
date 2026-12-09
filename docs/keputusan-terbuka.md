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
| D2 | Hosting PostgreSQL | Perlu dicek apakah paket Hostinger bisa menjalankan PostgreSQL atau perlu layanan terpisah. | Terbuka |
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
| N4 | Kebijakan pembulatan | Pembulatan harga (misalnya banner per m²), nominal DP, dan perhitungan gaji: ke rupiah terdekat, ke atas, atau ke ratusan rupiah. Master Satuan bagian 8 butir 7 meminta kebijakan tersendiri. Sampai diputuskan, sistem memakai nilai sementara "ke rupiah terdekat" yang ditandai jelas. | Terbuka |
| N5 | Lokasi cadangan data | Cadangan wajib di luar server (misalnya penyimpanan awan terpisah). Lokasi dan biayanya perlu dipilih dalam anggaran Rp500.000 per bulan. | Terbuka |
| N6 | Jam kerja Sabtu | Senin–Sabtu masing-masing 7 jam efektif = 42 jam seminggu, di atas batas 40 jam untuk 6 hari kerja (PP 35/2021, tetap di UU 27/2026). Pilihan umum: Sabtu 5 jam efektif, atau 2 jam per minggu dibayar sebagai lembur dengan persetujuan. | Terbuka |
| N7 | Menu web per peran (TASK-008) | Bilah samping mengikuti kolom "Hak utama" PRD bagian 2. Dua tafsiran yang belum tertulis tegas: (1) **semua karyawan** melihat menu Absensi karena tiap orang mencatat kehadirannya sendiri, padahal PRD hanya menyebutnya untuk Produksi dan Manager; (2) **Admin** melihat Katalog dan harga karena penawaran butuh kalkulator harga (hanya baca; mengubah harga tetap terlarang). Hanya mengatur menu yang tampil; hak akses di server dibuat di TASK-013. | Menunggu konfirmasi Owner |
| N8 | Menu bawah Android per peran (TASK-007) | Menu bawah HP (Beranda, Pesanan, Kasir, Produksi, Lainnya) mengikuti kolom "Hak utama" PRD bagian 2, sejalan dengan bilah samping web (N7 di TASK-008). Tafsiran yang perlu dikonfirmasi: Manager tanpa menu Produksi; Desainer, Kepala produksi, dan Produksi hanya Beranda, Produksi, Lainnya; Periklanan hanya Beranda dan Lainnya (kanal digital dan laporan sumber pelanggan nanti di Lainnya). Menu hanya mengatur tampilan; hak akses tetap diperiksa server (TASK-013). | Menunggu konfirmasi Owner |
| N9 | Batas salah PIN (TASK-017) | PIN 6 angka diperiksa di HP dan tidak pernah dikirim ke server. Setelah **5 kali salah berturut-turut**, sesi di HP dihapus dan pengguna wajib masuk lagi dengan nomor HP dan kata sandi. Angka 5 meniru batas gagal masuk AKS-06 karena PRD tidak menyebut batas PIN. | Menunggu konfirmasi Owner |
| N10 | Kapan aplikasi terkunci (TASK-017) | Saat ini PIN atau sidik jari diminta setiap aplikasi dibuka dari keadaan mati (proses baru). Kunci otomatis setelah sekian menit di latar belakang belum dibuat karena lamanya belum ditentukan. | Terbuka |
| N11 | PIN yang mudah ditebak (TASK-017) | PIN seperti 123456 atau 111111 belum ditolak. Pilihan: tolak daftar PIN lemah, atau biarkan. | Terbuka |
| N12 | Masa berlaku sesi (TASK-017) | PRD belum menyebut berapa lama sesi login berlaku sebelum wajib masuk lagi. Data contoh kontrak memakai 30 hari hanya sebagai contoh; nilai sebenarnya ditetapkan server (TASK-011). **Diputuskan Owner 8 Desember 2026: 30 hari**, bisa disetel lewat `SESI_MASA_BERLAKU_HARI` (1–365) tanpa ubah kode. | Diputuskan |
| N13 | Buka kunci tanpa internet (TASK-017) | Bila server tidak terjangkau saat buka kunci, aplikasi tetap terbuka dengan PIN atau sidik jari agar kerja di toko tidak berhenti. Sesi yang dicabut Owner baru terdeteksi saat permintaan berikutnya ke server ditolak, lalu pengguna dibawa ke layar masuk dengan pesan. | Menunggu konfirmasi Owner |
| N14 | Perubahan peran di HP (TASK-017) | Menu bawah memakai peran dari login terakhir. Bila Owner mengubah peran seseorang, menu di HP baru berubah setelah orang itu masuk lagi; hak akses sesungguhnya tetap diperiksa server per permintaan (TASK-013). Peran baru yang belum dikenal aplikasi hanya mendapat Beranda dan Lainnya. | Menunggu konfirmasi Owner |
| N15 | Akun contoh untuk tinjauan (TASK-017) | Data contoh kontrak `akses` memakai akun rekaan: Owner `081200000001` (perlu kode verifikasi `246810`) dan Admin `081200000003`, dengan kata sandi contoh di `server/src/kontrak/akses/contoh/`. Bukan akun nyata dan tidak berlaku di server sungguhan. | Informasi |
| N16 | Siapa membuka antrean persetujuan (TASK-018) | `docs/TASKS.md` TASK-018 menulis "peran selain Owner tidak bisa membuka layar ini" untuk ketiga layar, sedangkan `docs/FITUR.md` F-016 memberi antrean persetujuan ke Owner, Manager, dan Admin. Diputuskan mengikuti `FITUR.md`: layar Pengguna (F-012) dan Pengaturan (F-015) hanya Owner; antrean persetujuan (F-016) Owner, Manager, dan Admin. Siapa boleh menyetujui permintaan apa tetap mengikuti batas di pengaturan (A5) dan aturan pencatat tidak boleh memverifikasi pembayarannya sendiri. | **Diputuskan** 8 Desember 2026 |
| N17 | Owner memutuskan langkah Manager di antrean persetujuan (TASK-018) | Permintaan bertahap (Manager memeriksa, lalu Owner menyetujui) boleh diputuskan Owner di langkah mana pun, termasuk meneruskan langkah pemeriksaan Manager saat Manager berhalangan; Owner tetap menyetujui di langkahnya sendiri. Manager hanya memutuskan langkah Manager, Admin tidak memutuskan, dan pemohon tidak pernah memutuskan permintaannya sendiri (APV-02). Aturan ada di fungsi `bolehMemutuskan` (`server/src/app/(kelola)/persetujuan/_data/repositori-persetujuan.ts`) dan wajib diikuti backend TASK-016. | **Diputuskan** 8 Desember 2026 |
| N18 | Matriks hak akses awal dan peran Pelanggan (TASK-010) | TASK-010 meminta "8 peran dari PRD bagian 2", sedangkan kontrak `akses` hanya memuat 7 peran akun internal. Ditempuh tanpa mengubah kontrak: tabel `peran` memuat 8 baris, `PELANGGAN` ditandai bukan akun internal dan ditolak basis data bila dipasang ke akun karyawan. Matriks hak akses awal per modul (`LIHAT`, `KELOLA`, `SETUJUI`) disusun dari PRD bagian 2 dan 4, `docs/workflow-tim.md` bagian 2, serta N16 dan N17, dengan sumber tiap baris di `server/src/db/migrasi/0005_data_awal_peran_hak_akses.ts`. Yang perlu dikonfirmasi Owner: (a) Manager hanya melihat katalog (tidak mengelola), (b) Admin hanya melihat modul notifikasi karena templat diubah Manager (NTF-02), (c) Produksi boleh mencatat instalasi di serah terima, (d) Manager tidak mendapat akses stok, BOM/HPP, dan kanal digital karena PRD tidak menyebutnya. Hak atas data milik sendiri (absen, izin, slip gaji) berlaku untuk semua karyawan dan diperiksa di modulnya. Pemeriksaan per endpoint dibangun di TASK-013. Owner menyetujui matriks dan keempat butir (a)–(d) apa adanya saat menyetujui PR #16. | **Diputuskan** 8 Desember 2026 |
| N19 | Login Owner dan Manager sebelum TASK-012 (TASK-011) | Verifikasi dua langkah (AKS-03) baru dibuat di TASK-012. **Diputuskan Owner 8 Desember 2026:** AKS-03 tidak dilonggarkan; kata sandi Owner/Manager yang benar dijawab `verifikasi_dua_langkah` tanpa sesi, sehingga keduanya belum bisa masuk lewat API sampai TASK-012 selesai. | Diputuskan |
| N20 | Hitungan gagal masuk setelah terkunci (TASK-011) | Saat akun terkunci 15 menit (AKS-06), hitungan gagal kembali ke nol, jadi setelah kunci habis tersedia 5 percobaan baru (penebak tetap dibatasi 5 percobaan per 15 menit). Pilihan lain: hitungan dibiarkan sehingga satu kali salah setelah kunci habis langsung mengunci lagi. | Menunggu konfirmasi Owner |
| N21 | Batas salah kode dua langkah (TASK-012) | PRD tidak menyebut batas salah kode TOTP. Tanpa batas, orang yang sudah tahu kata sandi bisa mencoba sejuta kode. Ditempuh tanpa angka baru: salah kode TOTP atau kode cadangan dihitung **bersama** salah kata sandi di hitungan AKS-06 (5 kali berturut-turut → akun terkunci 15 menit dan tantangan dibatalkan). Kata sandi benar untuk Owner/Manager tidak lagi menolkan hitungan; hitungan baru nol setelah kode dua langkah benar, agar salah kode tidak bisa diulang dengan masuk ulang. Kode diterima dalam selisih jam ±30 detik (satu langkah TOTP, saran RFC 6238), dan satu kode tidak bisa dipakai dua kali. | Menunggu konfirmasi Owner |
| N22 | Jumlah dan bentuk kode cadangan (TASK-012) | PRD hanya menyebut "kode cadangan sekali pakai". Nilai sementara: **10 kode** berbentuk `XXXXX-XXXXX` (tanpa 0, 1, I, O), ditampilkan sekali saat pendaftaran dan disimpan sebagai hash; diatur di `JUMLAH_KODE_CADANGAN` (`server/src/modul/akses/rahasia-dua-langkah.ts`). Kode cadangan baru berlaku setelah pendaftaran dikonfirmasi dengan kode TOTP pertama. Membuat kode cadangan baru setelah habis belum ada. | Menunggu konfirmasi Owner |
| N23 | Pendaftaran pertama dan reset dua langkah (TASK-012) | Owner/Manager yang belum memasang aplikasi autentikator mendaftar sendiri setelah kata sandi benar (`perluPendaftaran: true` di respons masuk, lalu `POST /api/v1/akses/dua-langkah/pendaftaran`). Akibatnya, sebelum pendaftaran pertama selesai, siapa pun yang tahu kata sandi akun itu bisa mendaftarkan HP-nya; peristiwanya tercatat di jejak audit (`DUA_LANGKAH_DIDAFTARKAN`). Yang belum dibuat: (a) layar pendaftaran dengan kode QR di Android dan web (perlu task frontend; server sudah memberi isi kode QR `uriOtpauth`), (b) reset dua langkah bila HP hilang dan kode cadangan habis (oleh Owner untuk Manager, lewat skrip server untuk Owner). Server wajib diberi `DUA_LANGKAH_KUNCI` (32 byte acak base64) untuk mengenkripsi rahasia TOTP; kunci yang hilang membuat semua akun harus mendaftar ulang. | Menunggu konfirmasi Owner |
| N24 | Pemetaan endpoint ke hak akses dan aturan data milik sendiri (TASK-013) | Setiap endpoint kini wajib dideklarasikan lewat `denganIzin` (`server/src/modul/akses/izin.ts`); matriks dibaca dari tabel `hak_akses` (data awal N18). Pemetaan yang ditempuh: (a) `masuk`, `dua-langkah`, `dua-langkah/pendaftaran`, `kesehatan`, dan `keluar` **publik** (keluar tetap menjawab berhasil untuk token yang sudah tidak berlaku); (b) `akses/sesi` cukup sesi berlaku dari peran apa pun; (c) blokir dan cabut sesi dipetakan ke **AKS KELOLA**, yang di matriks N18 hanya dipegang Owner (N16). Pemeriksaan Owner di layanan tetap ada sebagai lapis kedua, jadi bila kelak AKS KELOLA diberikan ke peran lain, blokir tetap hanya Owner sampai Owner memutuskan lain. (d) Aturan data milik sendiri: karyawan selalu boleh melihat data pribadinya (absensi, slip gaji); data karyawan lain hanya untuk peran yang memegang **LIHAT** pada modul itu (saat ini Owner, dan Manager untuk ABS dan GAJ). Perlu konfirmasi: apakah Manager juga boleh melihat slip gaji Owner dan Manager lain, dan apakah status `peran.aktif = false` harus mencabut semua hak peran itu (saat ini belum diperiksa). | Menunggu konfirmasi Owner |
| N25 | Hak membuka pencarian jejak audit (TASK-014) | APV-05: hanya Owner dan Manager yang boleh mencari jejak audit. Matriks N18 tidak punya hak khusus untuk itu: **APV LIHAT** juga dipegang Admin (untuk antrean persetujuan, N16), sedangkan **APV SETUJUI** dipegang tepat Owner dan Manager. Ditempuh tanpa mengubah matriks: endpoint `POST /api/v1/jejak-audit/cari` memakai **APV SETUJUI**, sehingga Admin dan peran lain mendapat 403. Akibatnya, siapa pun yang kelak diberi hak menyetujui di modul APV otomatis bisa mencari jejak audit. Pilihan lain: tambah hak terpisah (misalnya modul `AUD` dengan tindakan `LIHAT`) lewat migrasi baru. Pencarian dikirim sebagai isi JSON `POST`, bukan parameter alamat, agar id orang tidak tersimpan di log alamat. Membaca jejak audit sendiri belum dicatat sebagai tindakan audit. | Menunggu konfirmasi Owner |
| N26 | Isi perangkat di jejak audit dan cakupan append-only (TASK-014) | APV-03 meminta jejak audit mencatat perangkat; blueprint menyebut "metadata IP/perangkat sesuai kebijakan privasi". Saat ini yang disimpan hanya **salinan nama perangkat** (nama HP dari login, atau nama perangkat sesi untuk blokir dan cabut sesi); **alamat IP belum disimpan** karena kebijakan privasinya belum diputuskan (UU 27/2022). Jejak audit menolak `UPDATE`, `DELETE`, dan juga `TRUNCATE` untuk semua role, termasuk role migrasi; hanya basis data tes yang mematikan pemicu `TRUNCATE` sementara untuk mengosongkan data uji. Login gagal dan salah kode dua langkah tetap tercatat walau permintaan ditolak, karena transaksinya disimpan (perilaku TASK-011/TASK-012 tidak berubah). Perlu keputusan: simpan alamat IP atau tidak, dan berapa lama jejak audit disimpan (saat ini selamanya). | Menunggu konfirmasi Owner |
| N27 | Aturan jadwal dan nilai awal pengaturan (TASK-015) | PGT-02 tidak merinci beberapa hal; yang ditempuh: (a) nilai berlaku dihitung dari waktu transaksi, bukan hanya tanggalnya, sehingga perubahan pukul 14.00 yang berlaku hari itu tidak mengubah transaksi pukul 09.00 hari yang sama (`ambilPengaturan(db, kunci, waktu)` di `server/src/modul/pengaturan/baca.ts`); (b) tanggal berlaku lampau ditolak karena akan mengubah transaksi yang sudah terjadi; (c) bila ada jadwal yang belum berlaku, jadwal baru **menggantikannya** (jadwal lama tidak dihapus, hanya ditandai digantikan di `riwayat_pengaturan.membatalkan_id`), sedangkan perubahan yang langsung berlaku tidak menghapus jadwal, sama dengan perilaku layar contoh TASK-018; (d) nilai awal (DP 50% dari SOP, batas Rp30.000 A5, tindak lanjut 1 hari E5, revisi 3 dan 2 E4) berlaku sejak **6 Desember 2026** (tanggal keputusan) dan disimpan di tabel `pengaturan`, bukan di riwayat, karena saat migrasi belum ada akun Owner; jadi riwayat baru berisi perubahan sesudahnya (data contoh kontrak menampilkan nilai awal sebagai riwayat atas nama Surya). Rekening resmi (G1), lokasi dan radius absensi (N3), serta jam kerja (N6) tetap kosong sampai diisi Owner. | Menunggu konfirmasi Owner |
| N28 | Layar pengaturan web belum memakai API dan pengaturan penggajian (TASK-015) | TASK-015 membuat API pengaturan sesuai kontrak (`GET /api/v1/pengaturan`, `PUT /api/v1/pengaturan/{kunci}`, `GET /api/v1/pengaturan/riwayat`), tetapi layar web `/pengaturan` masih memakai repositori contoh karena web manajemen belum punya login berbasis sesi (pelaku masih dari cookie peran contoh); menyambungkannya sekarang berarti melewati pemeriksaan sesi. Penyambungan dijadwalkan di KB-K TASK-016 ("layar TASK-017, TASK-018 tersambung ke API") setelah login web tersedia. Selain itu, PGT-01 menyebut pengaturan penggajian (GAJ-02), tetapi kontrak `pengaturan` belum memuat kuncinya; ditambahkan bersama task penggajian. | Menunggu konfirmasi Owner |
| N29 | Aturan antrean persetujuan yang ditempuh (TASK-016) | `docs/workflow-tim.md` bagian 6 dan blueprint bagian 9 tidak merinci semuanya; yang ditempuh di `server/src/modul/persetujuan/aturan.ts` dan `ajukan.ts`: (a) hanya **diskon, perubahan order, dan PO** dibandingkan dengan batas `batas_persetujuan_owner` (A5, "di atas" sehingga tepat Rp30.000 tidak masuk antrean); kegiatan lain (perubahan harga, QC tolak, pembatalan dan refund, void, penyesuaian stok, BOM, perubahan pembayaran, data pemasok, write-off) **selalu** masuk antrean. PO memakai batas yang sama karena "limit PO" belum ditentukan. (b) Rute bawaan semua jenis: Manager memeriksa lalu Owner menyetujui, termasuk jenis dari blueprint yang tidak ada di tabel workflow-tim 6. (c) QC tolak tanpa biaya (nominal kosong atau 0) cukup diputuskan Manager; dengan biaya diteruskan ke Owner ("Surya bila ada biaya"). (d) Permintaan dari Manager langsung ke Owner (Manager tidak memeriksa permintaannya sendiri). (e) **Owner sebagai pemohon tidak masuk antrean**, karena pemohon tidak boleh menyetujui permintaannya sendiri dan tidak ada peran di atas Owner; tindakannya tetap dicatat jejak audit modul pemanggil. (f) Nomor permintaan `APV-TTTT-NNNN`, berurutan per tahun dari tabel `penghitung_dokumen` (R13); data contoh kontrak memakai `APV-0007`. (g) Satu objek hanya boleh punya satu permintaan menunggu per jenis (`PERSETUJUAN_SUDAH_DIAJUKAN`); satu persetujuan hanya bisa dipakai untuk jenis dan objek yang sama (`pastikanDisetujui`), tetapi belum ditandai "sudah dipakai". (h) Kejadian "Persetujuan dibutuhkan" ditulis ke tabel baru `kejadian` (kotak keluar, tidak ada di PRD 6.1) untuk Owner saja, sesuai workflow-tim 7; pengirimannya dibuat di task notifikasi. Perlu konfirmasi Owner untuk (a), (c), dan (e). | Menunggu konfirmasi Owner |
| N30 | Penyambungan layar ke API menunggu login web dan Android (TASK-016 KB-K) | KB-K TASK-016 meminta layar TASK-017 (login Android) dan TASK-018 (pengguna, pengaturan, persetujuan di web) tersambung ke API, dan N28 menjadwalkan layar pengaturan ke sini. API akses, pengguna, pengaturan, dan persetujuan sudah ada, tetapi **web manajemen belum punya login berbasis sesi** (pelaku masih dari cookie peran contoh) dan **aplikasi Android belum punya lapisan jaringan ke server**. Menyambungkan layar tanpa itu berarti melewati pemeriksaan sesi, jadi di TASK-016 layar tetap memakai repositori contoh dan KB-K belum dicentang. Usul: pecah menjadi task baru lewat pull request `docs/TASKS.md` terpisah (aturan TASKS nomor 7), misalnya (1) login web dengan cookie sesi `HttpOnly` dan dua langkah Owner/Manager, lalu sambungkan layar pengguna, pengaturan, dan persetujuan; (2) lapisan jaringan Android dan sambungkan layar login, PIN, dan sidik jari ke `/api/v1/akses`. Fungsi `bolehMemutuskan` di layar contoh sama dengan versi server (`server/src/modul/persetujuan/aturan.ts`) dan bisa diganti saat penyambungan. | Menunggu keputusan Owner |
| N31 | Harga katalog belum ada di dokumen bisnis (TASK-022) | `docs/bisnis/` belum memuat harga jual resmi, dan `docs/data-situs-publik.md` melarang memakai harga situs publik. Agar kalkulator bisa diuji, data contoh kontrak katalog (`server/src/kontrak/katalog/contoh/`) memakai **harga rekaan** hanya pada empat produk yang ditandai AKTIF: Kaos & Hoodie DTF (2–11 PCS Rp85.000, mulai 12 PCS Rp75.000) dan Sablon (mulai 12 PCS Rp70.000), Nota NCR (mulai 40 BLOK Rp15.000), Sticker A3 (mulai 1 LBR Rp10.000), Banner (Rp25.000 per m²). Status AKTIF dan angka ini hanya untuk data contoh, sama seperti N15; produk lain DRAF tanpa harga dan tampil "Harga lewat penawaran" (MST-08). Owner perlu memberi daftar harga resmi dan tingkat harganya sebelum tahap backend. | Menunggu data Owner |
| N32 | MOQ dan kelipatan pesanan yang belum tegas (TASK-022) | (a) **Kelipatan pesanan** (R14) tidak disebut untuk produk mana pun, jadi semua varian `kelipatan = null` dan kalkulator hanya memeriksa MOQ. (b) MOQ Paper Cup (P03, katalog menyebut 500–1.000 PCS), Packaging (P08, 100–500 PCS sesuai tipe), dan Menu/Brosur/Flyer (P09) belum satu angka, jadi `moq = null` dengan catatan varian. (c) MOQ Banner (P12) diisi 1 PCS karena dijual per ukuran custom. (d) Produk Jalur Proyek tidak punya MOQ. Owner perlu menetapkan MOQ dan kelipatan per varian. | Menunggu data Owner |
| N33 | Siapa yang melihat Katalog dan harga di Android (TASK-022) | Izin lihat MST di server (migrasi 0005) dimiliki Owner, Manager, Admin, dan Periklanan, jadi menu Lainnya di Android menampilkan Katalog dan harga untuk keempat peran itu. Bilah samping web (`menu-peran.ts`) belum menampilkan Katalog untuk Manager. Usul: samakan web dengan izin server saat layar katalog web dibuat. Kalkulator juga dibuat tanpa formulir simpan, jadi uji dialog "Buang perubahan?" tidak berlaku; isian tetap dipulihkan setelah layar diputar atau pindah menu. | Menunggu konfirmasi Owner |
| N34 | Siapa mengelola produk dan harga di web (TASK-023) | TASK-023 menulis "Owner dan Manager mengelola produk, varian, harga, dan aktivasi", sedangkan N18(a) memberi Manager hanya izin lihat katalog dan `docs/workflow-tim.md` bagian 6 menjadikan Ayura (Admin) dan Ananda (Manager) **pengusul** perubahan harga. Ditempuh: (a) data produk, varian, checklist aktivasi, dan status hanya diubah **Owner**; (b) Manager dan Admin **mengusulkan harga** lewat antrean Persetujuan dan harga lama tetap berlaku sampai Owner menyetujui (MST-05); (c) perubahan harga oleh Owner langsung berlaku dan tercatat di riwayat tanpa antrean (N29e); (d) riwayat harga dibuka Owner, Manager, dan Admin, sedangkan Periklanan hanya melihat harga yang berlaku; (e) bilah samping web kini menampilkan Katalog untuk Manager, sesuai izin server (menjawab usul N33). Owner perlu mengonfirmasi apakah Manager juga boleh mengubah data produk. | Menunggu konfirmasi Owner |
| N35 | Aktivasi produk tanpa antrean persetujuan (TASK-023) | MST-03 menulis "aktivasi disetujui Owner", tetapi daftar jenis persetujuan (blueprint bagian 9, `workflow-tim.md` bagian 6) tidak memuat aktivasi produk. Karena hanya Owner yang mengubah status (N34a), aktivasi dilakukan Owner langsung dan **dikunci checklist**: tombol "Aktifkan" nonaktif sampai ke-13 butir terpenuhi. Alur status yang ditempuh: Draf → Perlu verifikasi → Aktif ⇄ Nonaktif, Perlu verifikasi boleh kembali ke Draf; menonaktifkan wajib beralasan; hanya draf yang belum dipakai transaksi yang boleh dihapus (MST-09). Bila Owner ingin Manager menyiapkan aktivasi, perlu jenis persetujuan baru. | Menunggu konfirmasi Owner |
| N36 | Cara menilai checklist aktivasi (TASK-023) | `02-master-satuan.md` bagian 9 memuat 13 butir tanpa menyebut cara memeriksanya. Ditempuh: 6 butir **otomatis** dihitung dari data produk (kode unik, satuan jual, satuan produksi, MOQ dan kelipatan, harga, estimasi) dan 7 butir **manual** dicentang Owner (kategori, satuan bahan, konversi, varian, BOM, HPP, contoh dokumen). Yang perlu dikonfirmasi: (a) butir MOQ dianggap terpenuhi bila MOQ terisi, kelipatan boleh kosong (N32a); (b) butir harga mensyaratkan semua varian punya harga resmi dan tidak ada usulan yang menunggu, padahal produk Jalur Proyek dijual lewat penawaran (MST-08); (c) data contoh empat produk AKTIF (N31) belum punya estimasi, subkategori, dan (P07, P10, P12) satuan produksi, sehingga tampil "aktif tetapi checklist belum lengkap"; butir manualnya dianggap sudah diperiksa, `dipakaiTransaksi` dianggap ya, dan "boleh dijual di kasir" tidak. | Menunggu konfirmasi Owner |
| N37 | Data contoh dan aturan rentang harga (TASK-023) | (a) Contoh persetujuan `apv-0005` (perubahan harga "Kartu nama" dengan rujukan katalog P05) bertentangan dengan katalog, karena P05 adalah ID Card & Lanyard; contoh itu dibiarkan dan tidak ditautkan ke varian mana pun. (b) Rentang harga harus bersambung tanpa celah dan rentang terakhir tanpa batas atas, agar setiap jumlah pesanan punya harga; rentang pertama dimulai dari 1 bila MOQ kosong, atau paling besar sama dengan MOQ. (c) Satuan jual dan produksi dibatasi ke Master Satuan resmi; satuan lain menunggu keputusan A3. (d) Satuan jual **terkunci** begitu ada varian berharga atau usulan harga menunggu (`SATUAN_JUAL_SUDAH_BERHARGA`), karena harga dan riwayat harga dibaca per satuan jual dan riwayat belum menyimpan salinan satuan; mengganti satuan berarti menyusun harga baru. Owner perlu mengonfirmasi aturan rentang (b) dan kunci satuan (d). | Menunggu konfirmasi Owner |
