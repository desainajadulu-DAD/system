# PRD Sistem Desain Aja Dulu (DAD System)

**Versi:** 1.0
**Tanggal:** 6 Desember 2026
**Pemilik produk:** Surya (Owner dan CEO)
**Pelaksana:** Surya dengan Claude Code di PC
**Status:** Disetujui untuk dibangun. Bagian yang bergantung pada keputusan terbuka ditandai **[menunggu keputusan]**.

> Cara memakai dokumen ini di Claude Code: baca `CLAUDE.md`, lalu kerjakan `docs/TASKS.md` mulai dari TASK-001, **satu task per sesi**, dengan skill Kerja Bertahap. PRD ini adalah acuan "apa" dan "mengapa"; TASKS adalah acuan "urutan kerja".

---

## 1. Ringkasan

DAD System menyatukan seluruh alur kerja workshop dan printshop Desain Aja Dulu di Kota Tebing Tinggi ke **satu server dan satu basis data**: pelanggan, penawaran, pesanan, pembayaran, desain, produksi, QC, serah terima, absensi, penggajian, dan laporan.

**Masalah yang diselesaikan** (dari Owner):

1. Status pesanan tercecer di chat WhatsApp.
2. DP dan pembayaran sulit dilacak.
3. Produksi dan QC tidak terpantau.
4. Pelanggan harus bertanya untuk tahu status dan tagihannya.
5. Data produk, MOQ, durasi, dan harga berbeda antara situs dan dokumen internal.
6. Kepatuhan karyawan terhadap SOP sulit dipantau.

**Tujuan:**

1. Setiap pesanan punya satu status, satu penanggung jawab, dan satu jejak dari pertanyaan pertama sampai serah terima.
2. Setiap rupiah tercatat, diverifikasi orang kedua, dan terhubung ke invoice.
3. Pelanggan memantau pesanan lewat satu tautan, tanpa bertanya.
4. Satu sumber data untuk aplikasi, web, dan situs publik.
5. SOP tertanam di aplikasi sehingga langkahnya tidak bisa dilompati.

**Patokan keberhasilan utama:** satu pesanan nyata bisa dilacak dari inquiry sampai lunas dan diserahkan, sepenuhnya di aplikasi Android, tanpa catatan di chat.

**Prinsip merek:** "Desain Aja Dulu" berarti pelanggan melihat dan menyetujui desain dulu, baru produksi berjalan. Persetujuan itu tercatat sah di sistem.

---

## 2. Pengguna dan peran

| Orang | Peran sistem | Hak utama | Batasan |
|---|---|---|---|
| Surya | `OWNER` | Semua modul; menyetujui diskon, perubahan harga, refund, void, pembatalan di atas batas; laporan | Semua tindakan tetap tercatat di jejak audit |
| Ananda Syafira | `MANAGER` | Verifikasi DP dan pelunasan, tutup kasir, pengeluaran, persetujuan izin karyawan, penggajian (draf), tutup pesanan, laporan | Tidak mengubah harga katalog tanpa persetujuan Owner; tidak memverifikasi pembayaran yang ia catat sendiri |
| Ayura | `ADMIN` | Pelanggan, penawaran, tindak lanjut, kasir, pencatatan pembayaran, SPK, QC printshop, serah terima printshop | Tidak memverifikasi pembayaran yang ia terima; tidak mengubah harga katalog |
| Bima | `DESAINER` | Antrean desain, revisi, file final, cek file siap cetak, produksi cetak | Tidak melihat atau mengubah data pembayaran |
| Bunga | `PERIKLANAN` | Laporan sumber pelanggan per kanal, katalog dan portofolio untuk konten, pengaturan kanal digital | Tidak mengubah pesanan atau pembayaran |
| Heru | `KEPALA_PRODUKSI` | SPK workshop, status produksi, foto progres, QC workshop, serah terima dan instalasi workshop | Tidak mengubah harga atau pembayaran |
| Anggota tim workshop (nama menyusul) | `PRODUKSI` | Daftar pekerjaan, status, foto progres, absensi | Tidak mengubah harga atau pembayaran |
| Pelanggan | `PELANGGAN` (tanpa akun internal) | Tautan status, persetujuan penawaran dan desain, unggah file, invoice, komplain; aplikasi member | Hanya data pesanannya sendiri |

Aturan:

- Satu akun untuk satu orang; akun bersama dilarang.
- Hak akses mengikuti prinsip akses seminimal mungkin.
- Matriks lengkap per modul ada di bagian 4 (setiap kebutuhan menyebut peran).

---

## 3. Ruang lingkup

### 3.1 Keputusan ruang lingkup

Owner memutuskan **semua fitur** masuk PRD dan target **1 bulan**. Risiko waktu sudah disampaikan: dikerjakan satu orang, kemungkinan besar tidak semuanya selesai dalam 1 bulan. Karena itu PRD ini menetapkan **urutan bangun per gelombang** (bagian 12). Setiap gelombang menghasilkan sistem yang bisa dipakai, sehingga apa pun yang selesai di akhir bulan sudah berguna.

### 3.2 Permukaan produk

| Permukaan | Pengguna | Teknologi |
|---|---|---|
| Aplikasi Android internal "DAD Internal" | Tim DAD | Kotlin + Jetpack Compose; dibagikan sebagai file APK |
| Web manajemen | Tim DAD di komputer | Next.js (satu aplikasi dengan server) |
| Tautan status pelanggan | Pelanggan, tanpa akun | Halaman web publik dengan kode acak |
| Aplikasi Android member "Desain Aja Dulu" | Pelanggan | Kotlin + Jetpack Compose; Play Store |
| Situs publik desainajadulu.com | Calon pelanggan | Next.js yang sudah ada di Hostinger; menarik data dari API katalog publik |

### 3.3 Masuk ruang lingkup (seluruh modul)

Fondasi, akun dan hak akses, master data dan kalkulator harga, pelanggan, penawaran, pesanan dua jalur, desain, produksi, QC, serah terima, pembayaran dan kasir, tautan status, WhatsApp satu ketuk, notifikasi, komplain dan garansi, absensi, checklist SOP, penggajian, kas kecil, gudang dan stok, pembelian, BOM dan HPP, laporan, web manajemen, aplikasi member, API situs, kanal digital, migrasi data, serta fitur lanjutan (kinerja, pencatat waktu SPK, pustaka SOP, servis mesin, survei kepuasan, laba per pesanan).

### 3.4 Masuk ruang lingkup tetapi bergantung keputusan atau biaya

Dirancang di PRD, dibangun setelah keputusan Owner:

| Fitur | Keputusan |
|---|---|
| Payment gateway (QRIS dinamis, virtual account) | F4 |
| WhatsApp Business Platform (pengiriman otomatis berbayar) | F7, D3 |
| Google Maps Platform (peta tertanam, pencarian alamat berbayar) | J3 |
| Posting otomatis media sosial | J4 |
| Layanan korporat (penawaran berkop, PO, faktur pajak, tempo) | F3, G5 |
| Paket Buka Usaha dan program rujukan | F5, F6 |
| Kesiapan banyak cabang | Setelah ada rencana cabang |

### 3.5 Tidak masuk ruang lingkup

- Akuntansi lengkap (buku besar, neraca, SPT). Sistem menyediakan laporan dan ekspor untuk akuntan.
- Pelaporan pajak otomatis ke DJP dan pelaporan BPJS otomatis.
- Mode tanpa internet penuh. Internet di toko dan workshop stabil; aplikasi hanya menyimpan draf lokal (keranjang kasir, formulir) dan mengirim ulang unggahan yang gagal.
- Aplikasi iOS.

---

## 4. Kebutuhan fungsional per modul

Cara membaca:

- Setiap kebutuhan punya kode (misalnya `PSN-03`) yang dipakai di `docs/FITUR.md`, `docs/TASKS.md`, nama tes, dan pesan commit.
- Kata **wajib** berarti diuji otomatis. Kata **ditolak** berarti server mengembalikan galat dan tidak ada data yang berubah.
- Nilai yang bisa berubah (persentase DP, batas persetujuan, UMK, jam kerja, dan sejenisnya) disimpan di **Pengaturan** (modul `PGT`), tidak ditulis mati di kode.
- Label **[menunggu keputusan]** berarti struktur dibangun, tetapi nilai atau perilakunya menunggu butir di bagian 11.

### 4.1 Akun, peran, dan keamanan (`AKS`)

| Kode | Kebutuhan |
|---|---|
| AKS-01 | Setiap pengguna punya akun pribadi (nama, nomor HP, peran). Akun bersama tidak dibuat; satu nomor HP hanya untuk satu akun. |
| AKS-02 | Login pertama dengan nomor HP dan kata sandi, lalu buka cepat dengan PIN 6 angka atau sidik jari di Android. |
| AKS-03 | Verifikasi dua langkah (kode sekali pakai) wajib untuk peran `OWNER` dan `MANAGER`. |
| AKS-04 | Owner bisa memblokir akun dan mengeluarkan semua sesi perangkatnya dari jarak jauh; sesi yang diblokir ditolak pada permintaan berikutnya. |
| AKS-05 | Hak akses diperiksa **di server** untuk setiap endpoint berdasarkan peran (bagian 2). Menyembunyikan tombol di aplikasi tidak dianggap pengamanan. |
| AKS-06 | Lima kali gagal login berturut-turut mengunci akun 15 menit dan tercatat di jejak audit. |
| AKS-07 | Akun yang dinonaktifkan tidak dihapus; riwayat transaksinya tetap utuh. |

### 4.2 Pengaturan sistem (`PGT`)

| Kode | Kebutuhan |
|---|---|
| PGT-01 | Owner mengubah pengaturan dari web manajemen: persentase DP (awal 50%), batas persetujuan Owner (awal Rp30.000, keputusan A5), batas waktu tindak lanjut penawaran (awal 1 hari, E5), jatah revisi gratis per jalur (printshop 3, desain 3D 2, E4), rekening dan e-wallet resmi (G1), lokasi dan radius absensi, jam kerja, serta pengaturan penggajian (`GAJ-02`). |
| PGT-02 | Setiap perubahan pengaturan menyimpan nilai lama, nilai baru, pengubah, waktu, dan tanggal berlaku. Transaksi lama tetap memakai nilai yang berlaku saat dibuat. |
| PGT-03 | Pengaturan yang belum diisi Owner menampilkan peringatan di ringkasan Owner, dan fitur yang membutuhkannya menolak dijalankan dengan pesan yang menyebut pengaturan mana yang kosong. |

### 4.3 Master data dan kalkulator harga (`MST`)

| Kode | Kebutuhan |
|---|---|
| MST-01 | Master satuan memuat semua kode di `docs/bisnis/02-master-satuan.md` bagian 2 ditambah `BLOK` (keputusan A4). Satuan lain (RIM, PACK, BOX, LOT) ditambahkan setelah keputusan A3. |
| MST-02 | Produk punya kode unik (P01–P12, W01–W06, dan turunannya), nama, kategori, subkategori, jalur (`CETAK` atau `PROYEK`), satuan jual, satuan produksi, varian, MOQ, kelipatan order (field terpisah dari MOQ), estimasi pengerjaan, dan status `DRAF`, `PERLU_VERIFIKASI`, `AKTIF`, atau `NONAKTIF`. |
| MST-03 | Produk hanya bisa diaktifkan bila checklist validasi di `02-master-satuan.md` bagian 9 terpenuhi; aktivasi disetujui Owner. |
| MST-04 | Konversi satuan terikat pada bahan atau kemasan tertentu dan disimpan sebagai pecahan bilangan bulat (pembilang dan penyebut), bukan angka desimal. |
| MST-05 | Daftar harga per produk, varian, dan rentang jumlah. Perubahan harga butuh persetujuan Owner; harga lama tersimpan di riwayat. |
| MST-06 | MOQ dan durasi awal mengikuti keputusan Owner: P01 100 pcs, P02 100 pcs, P04 DTF 2 pcs dan sablon 12 pcs, P07 40 blok (1 blok 50 lembar), P11 100 pcs; W01 3–7 hari kerja, W03 2–3 minggu, W06 3–4 minggu (keputusan B1–B8). Produk lain mengikuti tabel `02-master-satuan.md` dan `01-katalog-workshop.md`. |
| MST-07 | Kalkulator harga: banner dihitung dari luas (m²) dikali harga per m², stiker per lembar, produk lain dari jumlah dan daftar harga. Hasil dibulatkan ke rupiah penuh dengan aturan pembulatan dari pengaturan **[menunggu keputusan N4]**. Kalkulator menolak jumlah di bawah MOQ atau di luar kelipatan. |
| MST-08 | Produk yang belum punya harga resmi tidak bisa dijual lewat kalkulator dan ditandai "harga lewat penawaran". |
| MST-09 | Master yang sudah dipakai transaksi hanya bisa dinonaktifkan, tidak dihapus. |
| MST-10 | Data master pendukung: kategori, bahan, pemasok, mesin, area kerja, layanan finishing, gudang, dan lokasi rak, masing-masing dengan kode unik. |

### 4.4 Pelanggan (`PLG`)

| Kode | Kebutuhan |
|---|---|
| PLG-01 | Pelanggan menyimpan nama, nama usaha, nomor WhatsApp (unik), alamat kirim atau pasang, titik lokasi Google Maps, jenis pelanggan, dan sumber pelanggan (kode kanal, `docs/kanal-digital.md`). |
| PLG-02 | Sistem memperingatkan bila nomor WhatsApp yang sama sudah terdaftar dan menawarkan membuka data lama. |
| PLG-03 | Izin terpisah dan tercatat waktunya: menerima promosi, dan memakai foto pesanan sebagai portofolio. |
| PLG-04 | Riwayat pelanggan: semua penawaran, pesanan, pembayaran, komplain, dan saldo pelanggan (kelebihan bayar). |
| PLG-05 | Permintaan hapus data pelanggan: data pribadi dianonimkan, catatan transaksi keuangan tetap disimpan (UU 27/2022). |
| PLG-06 | Hanya peran yang membutuhkan yang melihat nomor HP dan alamat pelanggan (`PRODUKSI` hanya melihat alamat pesanan yang ditugaskan). |

### 4.5 Penawaran (`PNW`)

| Kode | Kebutuhan |
|---|---|
| PNW-01 | Penawaran dibuat dari brief (inquiry) dan berisi semua butir wajib SOP `03-sop-operasional.md` bagian 4: nomor, tanggal, pelanggan, spesifikasi, jumlah, bahan, finishing, harga satuan dan total, biaya tambahan, pajak bila berlaku, estimasi waktu, termin, masa berlaku, pengecualian, jatah revisi, ketentuan pembatalan (DP tidak dikembalikan, G2), dan garansi. |
| PNW-02 | Penawaran bisa berisi item Jalur Cetak dan Jalur Proyek sekaligus (pesanan gabungan, keputusan K1). |
| PNW-03 | Diskon hanya diberikan di penawaran. Diskon atau harga custom di atas batas persetujuan masuk antrean persetujuan Owner sebelum penawaran bisa dikirim. |
| PNW-04 | Penawaran terkirim terkunci. Perubahan membuat versi baru; versi lama tetap bisa dibaca. |
| PNW-05 | Untuk Jalur Proyek, penawaran memuat termin bertahap: setiap termin punya nama tahap, persentase, syarat tahap, dan wajib foto bukti (keputusan F2). Total persentase wajib 100%. |
| PNW-06 | Pelanggan menyetujui atau menolak lewat tautan; persetujuan menyimpan versi, waktu, alamat IP, dan perangkat. Penolakan meminta alasan (harga, waktu, lainnya). |
| PNW-07 | Penawaran yang belum dijawab melewati batas tindak lanjut memunculkan pengingat ke Ayura; penawaran yang melewati masa berlaku otomatis `KEDALUWARSA`. Lama masa berlaku standar **[menunggu keputusan N2]**. |
| PNW-08 | Penawaran dan invoice bisa diunduh sebagai PDF berkop DAD dengan logo, alamat, kode QR Google Maps, nomor WhatsApp, dan nama akun media sosial. |

### 4.6 Pesanan dua jalur (`PSN`)

| Kode | Kebutuhan |
|---|---|
| PSN-01 | Pesanan hanya dibuat dari penawaran yang disetujui, atau dari kasir untuk pesanan cepat (`KSR`). Pesanan menyimpan salinan (snapshot) spesifikasi, harga, dan deskripsi dari versi penawaran yang disetujui. |
| PSN-02 | Pesanan memakai 12 status di bagian 5.2 dan hanya berpindah lewat transisi yang diizinkan. Transisi lain ditolak server. |
| PSN-03 | Pesanan gabungan dipecah otomatis menjadi pekerjaan Jalur Cetak dan Jalur Proyek; setiap pekerjaan punya status sendiri, dan status pesanan dihitung dari status pekerjaannya. |
| PSN-04 | Pesanan tidak bisa masuk `PROSES_DESAIN` atau `PRODUKSI` sebelum DP terverifikasi sebesar persentase DP (atau termin pertama untuk Jalur Proyek). DP kurang dari ketentuan hanya bisa diloloskan dengan persetujuan Owner. |
| PSN-05 | Pesanan yang melewati tenggat diberi tanda **Terlambat** di semua daftar, apa pun statusnya. |
| PSN-06 | Perubahan order setelah disetujui dibuat sebagai permintaan perubahan dengan penilaian dampak (bahan, biaya, jadwal), penawaran revisi, persetujuan pelanggan, dan persetujuan Owner bila kenaikan harga di atas batas. |
| PSN-07 | Pembatalan menyimpan alasan, menampilkan pekerjaan dan biaya yang sudah keluar, butuh persetujuan Owner, dan mengubah status menjadi `DIBATALKAN`. DP tidak dikembalikan (G2). |
| PSN-08 | Checklist tutup pesanan dari SOP bagian 17 wajib lengkap sebelum Ananda menutup pesanan. |
| PSN-09 | Daftar pesanan bisa disaring per status, jalur, penanggung jawab, tenggat, dan tanda terlambat; posisi gulir dan saringan dipulihkan saat kembali dari detail. |
| PSN-10 | Survei lokasi Jalur Proyek: jadwal, petugas, hasil ukur, foto lokasi, dan titik Google Maps tersimpan di pesanan. |

### 4.7 Desain dan file (`DSN`)

| Kode | Kebutuhan |
|---|---|
| DSN-01 | Pelanggan mengunggah file asli lewat tautan unggah (tanpa kompresi WhatsApp). Batas ukuran file per unggahan ditetapkan di pengaturan. |
| DSN-02 | Bima mengunggah draf desain sebagai versi bernomor; pelanggan menekan **Setuju** atau **Minta revisi** di tautan status. |
| DSN-03 | Sistem menghitung revisi terhadap jatah di penawaran. Revisi di atas jatah wajib berupa biaya tambahan yang disetujui pelanggan sebelum dikerjakan. |
| DSN-04 | Persetujuan desain menyimpan versi, waktu, IP, dan perangkat; desain yang disetujui menjadi file final pesanan. |
| DSN-05 | Cek file siap cetak (Jalur Cetak): ukuran, resolusi, mode warna, dan batas potong dicentang sebelum masuk antrean cetak. |
| DSN-06 | Arsip desain per pelanggan untuk pesanan ulang. |

### 4.8 Produksi dan SPK (`SPK`)

| Kode | Kebutuhan |
|---|---|
| SPK-01 | SPK hanya bisa diterbitkan setelah DP terverifikasi dan desain final disetujui (atau pelanggan membawa file final sendiri). |
| SPK-02 | SPK memuat salinan spesifikasi final, file final, tenggat, penanggung jawab (Bima untuk cetak, Heru dan tim untuk proyek), dan daftar tahap kerja. |
| SPK-03 | Antrean cetak diurutkan menurut tenggat; antrean proyek per tahap produksi. |
| SPK-04 | Pelaksana memperbarui status tahap, mencatat kendala, dan mengunggah foto progres. Foto progres Jalur Proyek tampil di tautan status. |
| SPK-05 | Pencatatan bahan aktual, output baik, output gagal, dan sisa bahan per SPK, terhubung ke mutasi stok (`STK`). |
| SPK-06 | Bila spesifikasi tidak sesuai, pelaksana menekan **Hentikan dan minta klarifikasi**; SPK tertahan sampai Ayura atau Heru menjawab. |

### 4.9 QC (`QC`)

| Kode | Kebutuhan |
|---|---|
| QC-01 | Setiap produk punya template checklist QC; butir mengikuti SOP bagian 10 (ukuran, bahan, warna, finishing, konstruksi, fungsi, jumlah, kebersihan dan kemasan) sesuai jenis produk. |
| QC-02 | QC Jalur Cetak dilakukan Ayura; QC Jalur Proyek dilakukan Heru (keputusan E2). |
| QC-03 | Hasil `LULUS`, `PERBAIKAN` (dengan alasan dan penanggung jawab), atau `TOLAK` (wajib keputusan Manager, dan Owner bila ada biaya). |
| QC-04 | Foto bukti wajib untuk Jalur Proyek dan pesanan custom; QC tanpa foto ditolak. |
| QC-05 | QC lulus memicu invoice pelunasan (atau termin terakhir) secara otomatis. |

### 4.10 Serah terima, pengiriman, dan instalasi (`SRT`)

| Kode | Kebutuhan |
|---|---|
| SRT-01 | Tombol serah terima **terkunci** selama saldo pesanan belum nol, kecuali tempo yang disetujui Owner (F3, G5). |
| SRT-02 | Serah terima mencatat cara (ambil di toko, ekspedisi dengan nomor resi, atau instalasi), jumlah, kondisi, foto, dan tanda terima pelanggan (tanda tangan di layar). |
| SRT-03 | Instalasi Jalur Proyek: jadwal, tombol **Buka di Google Maps** ke titik lokasi, foto sebelum dan sesudah, dan persetujuan pelanggan; masa garansi mulai tercatat. |
| SRT-04 | Pesanan gabungan bisa diserahkan bertahap per pekerjaan atau sekaligus. |
| SRT-05 | Penanggung jawab: Ayura untuk Jalur Cetak, Heru untuk Jalur Proyek. |

### 4.11 Invoice dan pembayaran (`BYR`)

| Kode | Kebutuhan |
|---|---|
| BYR-01 | Jenis dokumen: invoice DP, invoice termin, invoice pelunasan, kuitansi atau struk, dan nota kredit (`docs/alur-pembayaran.md` bagian 3). Nomor dokumen berurutan, otomatis, dan tidak bisa dipakai ulang. |
| BYR-02 | Invoice berstatus `DRAF → TERBIT → SEBAGIAN_DIBAYAR → LUNAS`, atau `VOID` dengan persetujuan Owner. Invoice terbit tidak bisa diedit. |
| BYR-03 | Metode: transfer bank, e-wallet, tunai, dan QRIS statis. Invoice dan tautan hanya menampilkan rekening dan akun resmi dari pengaturan. |
| BYR-04 | Ayura mencatat pembayaran dan mengunggah bukti; status `MENUNGGU_VERIFIKASI`. |
| BYR-05 | Ananda memverifikasi dari mutasi rekening atau tutup kasir; hasil `TERVERIFIKASI` atau `DITOLAK` dengan alasan. **Server menolak verifikasi oleh pencatat yang sama.** Pembayaran yang dicatat Ananda diverifikasi Owner. |
| BYR-06 | Satu pembayaran bisa dialokasikan ke beberapa invoice; total alokasi tidak boleh melebihi nominal pembayaran. |
| BYR-07 | Kelebihan bayar menjadi saldo pelanggan atau dikembalikan lewat refund, sesuai pilihan pelanggan. |
| BYR-08 | Uang masuk tanpa pesanan dicatat sebagai **dana belum teridentifikasi** sampai dicocokkan. Tidak ada pembayaran tanpa pesanan. |
| BYR-09 | Pembayaran tidak bisa dihapus atau diedit; koreksi lewat transaksi pembalik (`DIBALIK`) yang merujuk transaksi asal dan menyimpan alasan. |
| BYR-10 | Refund: dicatat Ayura, nominal disetujui Owner, ditransfer Ananda ke rekening atas nama pelanggan dengan bukti; refund tunai dari laci ditolak. |
| BYR-11 | Saldo pesanan = total tagihan terverifikasi dikurangi semua pembayaran terverifikasi, dihitung di server dalam bilangan bulat rupiah. |
| BYR-12 | Ketentuan pembatalan (DP tidak dikembalikan) tercetak di penawaran dan invoice DP. |
| BYR-13 | Perlakuan pajak di invoice **[menunggu keputusan G4]**; sampai diputuskan, invoice tidak menambahkan pajak. |

### 4.12 Kasir (`KSR`)

| Kode | Kebutuhan |
|---|---|
| KSR-01 | Buka kasir dengan saldo awal yang dihitung; tidak ada transaksi tunai sebelum kasir dibuka. |
| KSR-02 | Pesanan cepat di kasir (stempel, ID card instan, stiker per lembar, dan produk lain yang ditandai "boleh kasir") dibayar lunas di depan tanpa alur DP (keputusan E3). |
| KSR-03 | Keranjang dengan pencarian produk, varian, jumlah, validasi MOQ, dan harga dari kalkulator. Keranjang yang belum selesai disimpan sebagai draf lokal bila aplikasi ditutup. |
| KSR-04 | Setiap pembayaran tunai mencetak struk ke printer Bluetooth (keputusan D1); struk juga bisa dikirim sebagai tautan WhatsApp. |
| KSR-05 | Indikator pintar di layar kasir: pesanan siap diambil, pesanan jatuh tempo hari ini, saldo tagihan pelanggan yang sedang dilayani. Isi tambahan **[menunggu keputusan D4]**. |
| KSR-06 | Tutup kasir: Ayura menghitung uang fisik, sistem menampilkan jumlah seharusnya, Ananda memverifikasi; selisih dicatat dengan alasan dan tidak bisa dihapus. |
| KSR-07 | Setoran tunai ke rekening dicatat dan dicocokkan dengan mutasi. Jadwal setor **[menunggu keputusan G7]**. |
| KSR-08 | Pengeluaran dari laci kasir ditolak tanpa catatan pengeluaran dan persetujuan **[menunggu keputusan G6]**. |
| KSR-09 | Layar kasir tidak menampilkan animasi yang membuat kasir menunggu (intro logo tidak muncul). |

### 4.13 Tautan status pelanggan (`TTS`)

| Kode | Kebutuhan |
|---|---|
| TTS-01 | Setiap pesanan punya tautan dengan kode acak minimal 128 bit yang tidak bisa ditebak; tanpa akun. Tautan bisa dicabut dan dibuat ulang oleh Ayura. |
| TTS-02 | Isi: ringkasan, garis waktu status (status per item untuk pesanan gabungan), desain dengan tombol setuju atau revisi dan sisa jatah revisi, foto progres, pembayaran (DP, termin, sisa, unduh invoice dan kuitansi), serah terima (jadwal, resi, bukti instalasi), tombol WhatsApp ke Ayura, dan tombol ajukan komplain. |
| TTS-03 | Tidak menampilkan alamat lengkap pelanggan atau data sensitif lain. |
| TTS-04 | Halaman penawaran (setuju atau tolak) dan halaman unggah file memakai mekanisme tautan yang sama. |
| TTS-05 | Menampilkan lokasi toko (tautan Google Maps), ikon semua kanal media sosial, dan, saat pesanan selesai, tombol ulasan Google, permintaan testimoni, dan izin foto portofolio. |
| TTS-06 | Permintaan ke tautan dibatasi lajunya (rate limit) untuk mencegah tebakan kode. |

### 4.14 WhatsApp satu ketuk dan notifikasi (`NTF`)

| Kode | Kebutuhan |
|---|---|
| NTF-01 | Tombol **Kirim lewat WhatsApp** di setiap momen pelanggan (`docs/workflow-pelanggan.md` bagian 3) membuka WhatsApp dengan nomor pelanggan dan teks terisi (tautan `wa.me`), tanpa biaya API. |
| NTF-02 | Templat pesan per momen bisa diubah Manager; variabel (nama, nomor pesanan, tautan) diisi otomatis. |
| NTF-03 | Setiap pengiriman satu ketuk dicatat di riwayat komunikasi pesanan (siapa, kapan, templat apa). |
| NTF-04 | Notifikasi internal di aplikasi dan push untuk semua kejadian di `docs/workflow-tim.md` bagian 7, dikirim ke peran yang tertera. |
| NTF-05 | Lencana notifikasi dan daftar notifikasi yang bisa ditandai sudah dibaca; membuka notifikasi membawa ke layar terkait dan tombol kembali menuju layar induk yang logis. |
| NTF-06 | Pengiriman otomatis lewat WhatsApp Business Platform **[menunggu keputusan D3, F7]**; antarmuka pengiriman dibuat terpisah agar bisa diganti tanpa mengubah modul lain. |

### 4.15 Komplain dan garansi (`KMP`)

| Kode | Kebutuhan |
|---|---|
| KMP-01 | Komplain masuk dari tautan status atau dicatat Ayura: nomor pesanan, keluhan, foto, dampak. |
| KMP-02 | Klasifikasi penyebab: desain, bahan, produksi, pengiriman, instalasi, atau pemakaian. |
| KMP-03 | Ananda menetapkan tindakan; Owner menyetujui bila ada biaya atau refund. Perbaikan dikerjakan sebagai SPK perbaikan dan melewati QC. |
| KMP-04 | Komplain ditutup dengan bukti penyelesaian. |
| KMP-05 | Garansi tercatat per pesanan sesuai ketentuan tertulis di penawaran atau invoice; sistem tidak membuat ketentuan garansi sendiri. |

### 4.16 Absensi dan izin (`ABS`)

| Kode | Kebutuhan |
|---|---|
| ABS-01 | Absen masuk dan pulang dengan swafoto dan lokasi; hanya sah di dalam radius lokasi toko atau workshop yang ditetapkan di pengaturan **[menunggu keputusan N3: titik dan radius]**. |
| ABS-02 | Absen di lokasi proyek untuk tim workshop, terhubung ke SPK survei atau instalasi. |
| ABS-03 | Lokasi hanya diambil saat absen; tidak ada pelacakan terus-menerus. Swafoto dan lokasi hanya bisa dilihat Ananda dan Surya. |
| ABS-04 | Pemberitahuan tertulis tentang data yang dicatat ditampilkan dan disetujui karyawan saat pertama kali memakai absensi (UU 27/2022). |
| ABS-05 | Pengajuan izin, sakit, dan cuti dari HP dengan lampiran; disetujui Ananda. |
| ABS-06 | Pengajuan lembur **sebelum** jam lembur dimulai; lembur tanpa persetujuan tidak dihitung dan memunculkan peringatan. |
| ABS-07 | Jam kerja dari pengaturan: Senin–Sabtu, 7 jam efektif (misalnya 08.00–16.00), Minggu libur (keputusan L2a). Keterlambatan dihitung dari jam masuk. |
| ABS-08 | Koreksi absensi lewat pengajuan dengan alasan; data asal tetap tersimpan. |
| ABS-09 | Rekap bulanan kehadiran, izin, sakit, alpa, terlambat, dan lembur; bisa diekspor. |

### 4.17 Checklist SOP harian (`SOP`)

| Kode | Kebutuhan |
|---|---|
| SOP-01 | Checklist buka toko (Ayura), tutup toko (Ayura, diverifikasi Ananda), dan workshop harian (Heru) sesuai `docs/fitur-tambahan.md` bagian 3. |
| SOP-02 | Butir checklist bisa ditandai wajib foto. |
| SOP-03 | Checklist yang belum selesai memunculkan pengingat ke pelaksana dan Ananda. |
| SOP-04 | Manager bisa mengubah isi checklist; perubahan tercatat di jejak audit. |

### 4.18 Penggajian (`GAJ`)

| Kode | Kebutuhan |
|---|---|
| GAJ-01 | Data karyawan: jenis hubungan kerja (PKWTT, PKWT, harian lepas), status training atau tetap, tanggal mulai, akhir training (paling lama 3 bulan), dasar upah (bulanan atau harian), nilai upah dalam rupiah bulat, dokumen, dan kepesertaan BPJS. |
| GAJ-02 | Pengaturan penggajian bisa diubah Owner dan punya tanggal berlaku: UMK (Kota Tebing Tinggi 2026: Rp3.229.957,70; disimpan sebagai bilangan bulat rupiah yang dibulatkan **ke atas**, Rp3.229.958, agar pemeriksaan "di bawah UMK" tidak pernah meloloskan upah yang kurang), pembagi upah harian (25 atau 21), pembagi upah sejam (173), tarif lembur (1,5× jam pertama, 2× jam berikutnya), batas lembur (4 jam per hari, 18 jam per minggu), aturan potongan telat dan tidak hadir, batas total potongan (50%), komponen BPJS, dan PPh 21. |
| GAJ-03 | Rumus dari `docs/penggajian.md` bagian 4.3, dihitung di server dengan bilangan bulat; setiap pembagian memakai aturan pembulatan dari pengaturan **[menunggu keputusan N4]** dan diuji dengan contoh angka. |
| GAJ-04 | Alur: tutup periode (absensi dan lembur terkunci), draf otomatis, diperiksa Ananda, disetujui Owner, slip terbit dan terkunci, pembayaran dicatat dengan bukti. |
| GAJ-05 | Slip gaji PDF berisi semua butir `docs/penggajian.md` bagian 4.5. Karyawan hanya melihat dan mengunduh slip miliknya; Ananda dan Owner melihat semua. |
| GAJ-06 | Slip terbit tidak bisa diedit; koreksi lewat slip koreksi yang merujuk slip asal. |
| GAJ-07 | Setiap akses ke data gaji tercatat di jejak audit. |
| GAJ-08 | Peringatan otomatis: upah di bawah UMK, training lewat 3 bulan, pekerja harian 21 hari atau lebih sebulan, lembur lewat batas, lembur tanpa persetujuan, potongan lewat 50%, dan jam kerja normal mingguan di atas 40 jam. |
| GAJ-09 | Potongan telat **[menunggu keputusan L5: peraturan perusahaan tertulis]**; nilai awal nol. BPJS **[menunggu keputusan L3a]**. |

### 4.19 Pengeluaran dan kas kecil (`KAS`)

| Kode | Kebutuhan |
|---|---|
| KAS-01 | Pengeluaran mencatat tanggal, kategori, nilai, metode, referensi, bukti foto, pemohon, dan penyetuju. |
| KAS-02 | Pengeluaran di atas batas persetujuan butuh persetujuan Owner sebelum dibayar. |
| KAS-03 | Kategori memisahkan pembelian bahan, biaya operasional, gaji, refund, dan lainnya. |
| KAS-04 | Rekonsiliasi kas fisik dan rekening berkala; selisih dicatat dengan alasan. |

### 4.20 Gudang, stok, dan pembelian (`STK`)

| Kode | Kebutuhan |
|---|---|
| STK-01 | Semua perubahan stok lewat mutasi (`masuk`, `keluar_produksi`, `retur_produksi`, `retur_pemasok`, `penyesuaian`, `pembalik`); saldo dihitung dari mutasi. Mutasi yang diposting tidak bisa diedit. |
| STK-02 | Stok tersedia = stok fisik − dipesan − karantina (`04-blueprint-database.md` bagian 7). |
| STK-03 | Pengeluaran yang membuat stok minus ditolak. |
| STK-04 | Permintaan bahan dari SPK, pesanan pembelian (PO) dengan persetujuan sesuai batas, penerimaan barang dengan hitung dan foto selisih, dan pencocokan tiga arah PO, penerimaan, dan tagihan pemasok. |
| STK-05 | Stok opname: hitung fisik, periksa ulang oleh orang berbeda, selisih diajukan sebagai penyesuaian yang disetujui. |
| STK-06 | Peringatan stok kritis bila stok tersedia di bawah titik pesan ulang. |
| STK-07 | Metode nilai persediaan **[menunggu keputusan A6]**; sampai diputuskan, nilai persediaan tidak ditampilkan di laporan. |

### 4.21 BOM dan HPP (`HPP`)

| Kode | Kebutuhan |
|---|---|
| HPP-01 | BOM berversi per produk (`produk_id`, `nomor_versi` unik); aktivasi butuh persetujuan Owner. |
| HPP-02 | HPP = bahan langsung + tenaga kerja langsung + mesin + finishing + subkontrak + overhead teralokasi; HPP per unit = total ÷ output baik. |
| HPP-03 | Satu produk uji bisa dihitung ulang dan hasilnya sama dengan perhitungan manual (syarat lulus blueprint tahap 2). |
| HPP-04 | Laba per pesanan = pendapatan terverifikasi − biaya aktual pesanan (bahan, tenaga, biaya langsung). |

Catatan: HPP dan BOM baru berguna setelah Owner mengisi data bahan dan biaya; struktur dibangun, angka diisi Owner.

### 4.22 Persetujuan dan jejak audit (`APV`)

| Kode | Kebutuhan |
|---|---|
| APV-01 | Antrean persetujuan untuk semua kegiatan di `docs/workflow-tim.md` bagian 6 dan `04-blueprint-database.md` bagian 9, dengan batas nominal dari pengaturan (A5: di atas Rp30.000). |
| APV-02 | Setiap persetujuan menyimpan pemohon, penyetuju, waktu, keputusan, alasan, dan lampiran. Pemohon tidak bisa menyetujui permintaannya sendiri. |
| APV-03 | Jejak audit mencatat setiap tindakan sensitif: pelaku, tindakan, jenis dan id objek, data sebelum dan sesudah, alasan, waktu, dan perangkat. |
| APV-04 | Jejak audit hanya bisa ditambah (append-only); tidak ada peran yang bisa mengubah atau menghapusnya, termasuk Owner. |
| APV-05 | Owner dan Manager bisa mencari jejak audit per orang, objek, dan rentang tanggal. |

### 4.23 Laporan dan ringkasan (`LAP`)

| Kode | Kebutuhan |
|---|---|
| LAP-01 | Ringkasan Owner: omzet, pesanan baru, penawaran terbuka dan tingkat kemenangan, DP dan piutang, pesanan terlambat, beban produksi, stok kritis, hasil QC, biaya, laba kotor, serta pengaturan yang belum diisi. |
| LAP-02 | Laporan harian, mingguan, dan bulanan sesuai SOP bagian 15. |
| LAP-03 | Laporan pembayaran sesuai `docs/alur-pembayaran.md` bagian 9 (menunggu verifikasi, tutup kasir dan selisih, dana belum teridentifikasi, piutang per umur, diskon-void-refund, penerimaan per metode). |
| LAP-04 | Laporan sumber pelanggan per kanal dan alasan penawaran kalah, untuk Bunga dan Owner. |
| LAP-05 | Setiap angka laporan bisa ditelusuri ke transaksi sumber; total laporan cocok dengan jumlah transaksi (uji rekonsiliasi). |
| LAP-06 | Ekspor laporan ke PDF dan CSV. |

### 4.24 Kanal digital (`KNL`)

| Kode | Kebutuhan |
|---|---|
| KNL-01 | Daftar kanal resmi dari `docs/kanal-digital.md` bagian 1 disimpan di pengaturan dan tampil di semua tempat pada bagian 2 dokumen itu. |
| KNL-02 | Tautan WhatsApp dari situs dan iklan membawa kode sumber; kode itu terisi otomatis di data pelanggan baru. |
| KNL-03 | Tautan lokasi toko dan kode QR Google Maps di dokumen; titik lokasi pelanggan dan tombol navigasi di pesanan Jalur Proyek. |
| KNL-04 | Permintaan ulasan Google dikirim saat pesanan selesai. |
| KNL-05 | Peta tertanam berbayar **[menunggu keputusan J3]**; posting otomatis media sosial **[menunggu keputusan J4]**. |

### 4.25 Web manajemen (`WEB`)

| Kode | Kebutuhan |
|---|---|
| WEB-01 | Semua modul internal tersedia di browser komputer dengan hak akses yang sama dengan aplikasi Android. |
| WEB-02 | Setiap layar punya alamat (URL) sendiri; tombol kembali dan muat ulang browser mengikuti aturan navigasi. |
| WEB-03 | Tabel besar (pesanan, pembayaran, stok) mendukung saring, urut, cari, dan halaman. |

### 4.26 Situs publik desainajadulu.com (`SIT`)

| Kode | Kebutuhan |
|---|---|
| SIT-01 | API katalog publik (hanya baca) menyediakan produk aktif, MOQ, durasi, dan harga yang sudah disetujui; situs menarik data dari API ini sehingga angka di situs sama dengan sistem. |
| SIT-02 | Kalkulator harga produk standar di situs memakai aturan yang sama dengan `MST-07`. |
| SIT-03 | Tombol WhatsApp di situs membawa kode sumber; galeri portofolio hanya memakai foto pesanan yang izinnya diberikan pelanggan. |
| SIT-04 | Perbaikan data situs yang bertentangan (C1–C4) dilakukan setelah keputusan Owner. |

### 4.27 Aplikasi member pelanggan (`MBR`)

| Kode | Kebutuhan |
|---|---|
| MBR-01 | Masuk dengan nomor WhatsApp. Kode sekali pakai lewat WhatsApp API atau SMS berbayar, sehingga cara masuk **[menunggu keputusan D5]**; pilihan tanpa biaya: tautan masuk sekali pakai yang dikirim Ayura lewat WhatsApp satu ketuk. |
| MBR-02 | Melihat semua pesanan miliknya dengan isi yang sama dengan tautan status. |
| MBR-03 | Riwayat pesanan, garansi, tombol pesan ulang, lokasi dan jam buka toko, serta ikon kanal. |
| MBR-04 | Fitur tambahan (poin, rujukan, promosi) **[menunggu keputusan D5, F6]**. |
| MBR-05 | Rilis Play Store setelah aplikasi internal stabil. |

### 4.28 Migrasi data awal (`MIG`)

| Kode | Kebutuhan |
|---|---|
| MIG-01 | Impor dari templat CSV untuk pelanggan, produk dan harga, serta pesanan berjalan, dengan pratinjau, laporan baris yang gagal, dan tanpa duplikat kode. |
| MIG-02 | Impor bisa diulang tanpa membuat data ganda (idempoten). |
| MIG-03 | Data apa yang dipindahkan **[menunggu keputusan M1]**. |

### 4.29 Fitur lanjutan (`LNJ`)

Dibangun setelah gelombang inti stabil (bagian 12). Masing-masing dirinci ulang menjadi task saat waktunya tiba.

| Kode | Fitur |
|---|---|
| LNJ-01 | Kalender kapasitas produksi dan perkiraan selesai dari antrean |
| LNJ-02 | Pencatat waktu per SPK |
| LNJ-03 | Kinerja karyawan dari data kerja |
| LNJ-04 | Pustaka SOP dan kuis untuk karyawan baru |
| LNJ-05 | Pengingat garansi, perawatan, dan pesan ulang produk habis pakai |
| LNJ-06 | Jadwal servis mesin dan alat |
| LNJ-07 | Survei kepuasan pelanggan |
| LNJ-08 | Layanan korporat: penawaran berkop, PO pelanggan, faktur pajak, tempo **[menunggu keputusan F3, G4, G5]** |
| LNJ-09 | Paket Buka Usaha dan program rujukan **[menunggu keputusan F5, F6]** |
| LNJ-10 | Payment gateway: QRIS dinamis atau virtual account **[menunggu keputusan F4]** |
| LNJ-11 | Kampanye musiman ke pelanggan yang setuju menerima promosi |
| LNJ-12 | Kesiapan banyak cabang |

---

## 5. Alur dan status

Setiap objek hanya punya **satu** daftar status. Nilai status ditulis persis seperti di bawah (huruf besar, garis bawah) di basis data, API, dan aplikasi.

### 5.1 Alur pesanan utama

```mermaid
flowchart TD
    A[Inquiry dan brief<br/>Ayura] --> S{Jalur Proyek<br/>perlu survei?}
    S -->|Ya| SV[Survei lokasi<br/>Heru]
    S -->|Tidak| B
    SV --> B[Penawaran<br/>Ayura]
    B -->|Diskon atau harga custom di atas batas| B2[Persetujuan Owner]
    B2 --> C
    B --> C[Kirim tautan penawaran<br/>WhatsApp satu ketuk]
    C -->|Pelanggan setuju di tautan| D[Invoice DP atau termin 1]
    C -->|Ditolak atau kedaluwarsa| X[Penawaran ditutup<br/>alasan dicatat]
    D --> D2[Ayura catat pembayaran]
    D2 --> D3{Ananda verifikasi<br/>dari mutasi}
    D3 -->|Ditolak| D2
    D3 -->|Terverifikasi| E[Desain dan revisi<br/>Bima]
    E -->|Pelanggan setuju di tautan| F[SPK dan produksi<br/>Bima atau tim Heru]
    F --> G{QC<br/>Ayura atau Heru}
    G -->|Perbaikan| F
    G -->|Tolak| G2[Keputusan Manager<br/>atau Owner]
    G -->|Lulus| H[Invoice pelunasan]
    H --> H2{Saldo nol?}
    H2 -->|Belum| H3[Tagih dan verifikasi]
    H3 --> H2
    H2 -->|Ya| I[Serah terima<br/>Ayura atau Heru]
    I --> J[Tutup pesanan<br/>Ananda]
```

Pesanan cepat di kasir: `Keranjang → Lunas di depan → Produksi → QC → Serah terima → Selesai`, tanpa penawaran dan tanpa DP (keputusan E3).

### 5.2 Status pesanan (keputusan A1, A2)

```mermaid
stateDiagram-v2
    [*] --> INQUIRY
    INQUIRY --> PENAWARAN_TERKIRIM
    PENAWARAN_TERKIRIM --> MENUNGGU_DP: pelanggan setuju
    PENAWARAN_TERKIRIM --> DIBATALKAN: ditolak atau kedaluwarsa
    MENUNGGU_DP --> PROSES_DESAIN: DP terverifikasi
    MENUNGGU_DP --> PRODUKSI: DP terverifikasi dan file final dari pelanggan
    PROSES_DESAIN --> MENUNGGU_PERSETUJUAN_DESAIN: draf dikirim
    MENUNGGU_PERSETUJUAN_DESAIN --> PROSES_DESAIN: minta revisi
    MENUNGGU_PERSETUJUAN_DESAIN --> PRODUKSI: desain disetujui, SPK terbit
    PRODUKSI --> QC
    QC --> PERBAIKAN: perbaikan
    PERBAIKAN --> QC
    QC --> MENUNGGU_PELUNASAN: lulus, saldo belum nol
    QC --> SIAP_DISERAHKAN: lulus, saldo nol
    MENUNGGU_PELUNASAN --> SIAP_DISERAHKAN: pelunasan terverifikasi
    SIAP_DISERAHKAN --> SELESAI: serah terima dan checklist tutup
    MENUNGGU_DP --> DIBATALKAN
    PROSES_DESAIN --> DIBATALKAN
    PRODUKSI --> DIBATALKAN
    SELESAI --> [*]
    DIBATALKAN --> [*]
```

| Status | Arti | Warna chip |
|---|---|---|
| `INQUIRY` | Brief sedang dikumpulkan | Abu-abu |
| `PENAWARAN_TERKIRIM` | Menunggu jawaban pelanggan | Oranye |
| `MENUNGGU_DP` | Pelanggan setuju, DP belum terverifikasi | Oranye |
| `PROSES_DESAIN` | DP terverifikasi, desain dikerjakan | Teal |
| `MENUNGGU_PERSETUJUAN_DESAIN` | Draf dikirim ke pelanggan | Oranye |
| `PRODUKSI` | SPK aktif | Teal |
| `QC` | Menunggu pemeriksaan | Teal |
| `PERBAIKAN` | Gagal QC, sedang diperbaiki | Merah |
| `MENUNGGU_PELUNASAN` | Lulus QC, belum lunas | Oranye |
| `SIAP_DISERAHKAN` | Lunas, menunggu diambil, dikirim, atau dipasang | Hijau |
| `SELESAI` | Serah terima selesai, pesanan ditutup | Hijau |
| `DIBATALKAN` | Dibatalkan dengan alasan dan persetujuan | Abu-abu |

Aturan tambahan:

- Penolakan penawaran mengubah pesanan menjadi `DIBATALKAN` dengan alasan "penawaran ditolak" atau "kedaluwarsa", tanpa persetujuan Owner. Pembatalan setelah `MENUNGGU_DP` wajib persetujuan Owner.
- Pembatalan dari `PRODUKSI` ke atas hanya lewat persetujuan Owner dan pencatatan biaya yang sudah keluar.
- Termin Jalur Proyek di tengah produksi ditagih lewat invoice termin; apakah produksi berhenti bila termin belum dibayar **[menunggu keputusan N1]**.
- Tanda **Terlambat** adalah atribut, bukan status.

### 5.3 Status objek lain

| Objek | Status |
|---|---|
| Penawaran | `DRAF → MENUNGGU_PERSETUJUAN_INTERNAL → TERKIRIM → DISETUJUI` atau `DITOLAK` atau `KEDALUWARSA`; versi baru menggantikan versi `TERKIRIM` lama |
| Invoice | `DRAF → TERBIT → SEBAGIAN_DIBAYAR → LUNAS`; cabang `VOID` dengan persetujuan |
| Pembayaran | `MENUNGGU_VERIFIKASI → TERVERIFIKASI` atau `DITOLAK`; koreksi `DIBALIK` |
| Pekerjaan (job per jalur) | `MENUNGGU → DIKERJAKAN → MENUNGGU_QC → PERBAIKAN → LULUS_QC → DISERAHKAN`; cabang `TERTAHAN`, `DIBATALKAN` |
| Hasil QC | `LULUS`, `PERBAIKAN`, `TOLAK` |
| Desain | `DRAF → DIKIRIM → REVISI_DIMINTA` atau `DISETUJUI` |
| Kasir harian | `DIBUKA → DITUTUP → TERVERIFIKASI` |
| Pesanan pembelian (PO) | `DRAF → MENUNGGU_PERSETUJUAN → DISETUJUI → DIKIRIM_KE_PEMASOK → DITERIMA_SEBAGIAN → DITERIMA → DITUTUP`; cabang `DIBATALKAN` |
| Persetujuan | `MENUNGGU → DISETUJUI` atau `DITOLAK` |
| Komplain | `BARU → DITINJAU → DIKERJAKAN → SELESAI` |
| Izin, cuti, lembur | `DIAJUKAN → DISETUJUI` atau `DITOLAK` |
| Periode gaji | `TERBUKA → DITUTUP → DRAF_DIHITUNG → DIPERIKSA → DISETUJUI → DIBAYAR` |
| Produk | `DRAF → PERLU_VERIFIKASI → AKTIF → NONAKTIF` |

### 5.4 Alur pembayaran dan verifikasi dua orang

```mermaid
sequenceDiagram
    participant P as Pelanggan
    participant T as Tautan status
    participant AY as Ayura
    participant S as Server
    participant AN as Ananda
    P->>T: Setuju penawaran
    T->>S: Simpan persetujuan (versi, waktu, IP)
    S-->>T: Invoice DP terbit (rekening resmi)
    P->>AY: Transfer dan kirim bukti
    AY->>S: Catat pembayaran + unggah bukti
    S-->>AN: Notifikasi menunggu verifikasi
    AN->>S: Verifikasi dari mutasi rekening
    alt Pencatat = pemverifikasi
        S-->>AN: Ditolak (aturan dua orang)
    else Cocok
        S-->>S: TERVERIFIKASI, saldo dihitung ulang
        S-->>AY: Kuitansi siap, tombol kirim WhatsApp
        S-->>T: Status pesanan naik ke PROSES_DESAIN
    end
```

---

## 6. Data dan aturan bisnis

### 6.1 Aturan penamaan

- Nama tabel dan kolom memakai **bahasa Indonesia**, huruf kecil, garis bawah (`snake_case`), tabel dalam bentuk tunggal: `pelanggan`, `penawaran`, `pesanan`.
- Kolom standar setiap tabel: `id` (UUID), `dibuat_pada`, `diubah_pada` (`timestamptz`, disimpan UTC, ditampilkan WIB `Asia/Jakarta`), `dibuat_oleh`, `diubah_oleh`, dan `versi` (bilangan bulat untuk penguncian optimis).
- Kode bisnis terpisah dari `id` dan unik: `kode_produk`, `nomor_pesanan`, `nomor_invoice`, dan seterusnya.
- Kolom uang diakhiri `_rp` dan bertipe `BIGINT` (rupiah bulat). Kolom persentase diakhiri `_bp` dan bertipe `INTEGER` dalam basis poin (5000 = 50%). Tidak ada `REAL`, `DOUBLE PRECISION`, atau `NUMERIC` pecahan untuk uang.
- Nilai status disimpan sebagai `TEXT` dengan `CHECK` yang membatasi nilai pada daftar bagian 5.

### 6.2 Entitas inti

Peta dari blueprint (`docs/bisnis/04-blueprint-database.md` bagian 4) ke nama di DAD:

| Kelompok | Tabel DAD | Padanan blueprint |
|---|---|---|
| Akses | `pengguna`, `peran`, `hak_akses`, `peran_pengguna`, `sesi`, `perangkat` | `users`, `roles`, `permissions`, `user_roles` |
| Pengaturan | `pengaturan`, `riwayat_pengaturan` | (baru) |
| Master | `kategori`, `satuan`, `konversi_satuan`, `produk`, `varian_produk`, `daftar_harga`, `item_daftar_harga`, `bahan`, `pemasok`, `item_pemasok`, `layanan_finishing`, `mesin`, `area_kerja`, `tarif_tenaga`, `gudang`, `lokasi_gudang`, `templat_qc`, `butir_templat_qc` | `categories`, `units`, `unit_conversions`, `products`, `product_variants`, `price_lists`, `price_list_items`, `materials`, `suppliers`, `supplier_items`, `finishing_services`, `machines`, `work_centers`, `labor_rates`, `warehouses`, `warehouse_locations`, `qc_templates`, `qc_template_items` |
| Pelanggan | `pelanggan`, `alamat_pelanggan`, `izin_pelanggan`, `saldo_pelanggan` | `customers`, `customer_addresses` |
| Penjualan | `inquiry`, `survei`, `penawaran`, `versi_penawaran`, `item_penawaran`, `termin_penawaran`, `pesanan`, `item_pesanan`, `permintaan_perubahan` | `quotations`, `quotation_revisions`, `quotation_items`, `sales_orders`, `sales_order_items`, `change_orders` |
| Desain | `berkas`, `versi_desain`, `catatan_revisi` | `attachments` |
| Produksi | `pekerjaan` (job per jalur), `spk`, `tahap_spk`, `log_produksi`, `output_produksi`, `log_sisa_bahan`, `foto_progres` | `work_orders`, `work_order_operations`, `production_logs`, `production_outputs`, `waste_logs` |
| QC | `pemeriksaan_qc`, `butir_pemeriksaan_qc`, `spk_perbaikan` | `qc_inspections`, `qc_inspection_items`, `rework_orders` |
| Serah terima | `serah_terima`, `item_serah_terima`, `log_instalasi`, `komplain`, `garansi` | `deliveries`, `delivery_items`, `handovers`, `installation_logs`, `complaints`, `warranties` |
| Keuangan | `invoice`, `item_invoice`, `pembayaran`, `alokasi_pembayaran`, `dana_belum_teridentifikasi`, `nota_kredit`, `refund`, `kasir_harian`, `setoran_kas`, `pengeluaran`, `kategori_pengeluaran` | `invoices`, `invoice_items`, `payments`, `payment_allocations`, `expenses`, `expense_categories` |
| Stok | `permintaan_bahan`, `item_permintaan_bahan`, `pesanan_pembelian`, `item_pesanan_pembelian`, `penerimaan_barang`, `item_penerimaan_barang`, `mutasi_stok`, `saldo_stok`, `stok_opname`, `item_stok_opname`, `penyesuaian_stok`, `retur_bahan` | `material_requests`, `purchase_orders`, `goods_receipts`, `inventory_movements`, `inventory_balances`, `stock_counts`, `stock_adjustments`, `material_returns` |
| Biaya | `versi_bom`, `baris_bom`, `perhitungan_hpp`, `baris_hpp` | `bom_versions`, `bom_lines`, `costing_runs`, `costing_lines` |
| Kontrol | `persetujuan`, `langkah_persetujuan`, `jejak_audit`, `notifikasi`, `log_komunikasi` | `approvals`, `approval_steps`, `audit_logs`, `notifications` |
| SDM | `karyawan`, `absensi`, `pengajuan_izin`, `pengajuan_lembur`, `koreksi_absensi`, `checklist_sop`, `isian_checklist`, `periode_gaji`, `slip_gaji`, `baris_slip_gaji` | (baru) |
| Tautan | `tautan_pelanggan` (kode acak tersimpan sebagai hash) | (baru) |

### 6.3 Aturan bisnis yang tidak boleh dilanggar

Setiap aturan di bawah punya tes otomatis di server **dan**, bila bisa, batasan (constraint) di basis data.

| No | Aturan | Penegakan |
|---|---|---|
| R01 | Uang bilangan bulat rupiah | Tipe `BIGINT`; tidak ada tipe pecahan di skema uang; tes skema |
| R02 | Transaksi stok, pembayaran, invoice terbit, slip terbit, dan jejak audit tidak diedit atau dihapus | Tidak ada endpoint `DELETE`/`PATCH` untuk objek itu; pemicu (trigger) basis data menolak `UPDATE`/`DELETE` pada kolom nilai |
| R03 | Koreksi lewat transaksi pembalik atau penyesuaian yang merujuk transaksi asal | Kolom `merujuk_id` wajib untuk jenis `DIBALIK`/`penyesuaian` |
| R04 | Master yang dipakai transaksi dinonaktifkan, bukan dihapus | Foreign key `ON DELETE RESTRICT`; endpoint hapus hanya untuk master yang belum dipakai |
| R05 | Transaksi menyimpan salinan deskripsi, harga, dan spesifikasi | Kolom salinan di `item_penawaran`, `item_pesanan`, `item_invoice` |
| R06 | Produksi hanya setelah DP terverifikasi (persentase dari pengaturan, awal 50%) | Pemeriksaan transisi status di server |
| R07 | Pencatat pembayaran tidak boleh memverifikasinya | `CHECK (diverifikasi_oleh <> dicatat_oleh)` dan pemeriksaan server |
| R08 | Serah terima hanya saat saldo nol, kecuali tempo yang disetujui | Pemeriksaan server sebelum `serah_terima` dibuat |
| R09 | Pemohon tidak menyetujui permintaannya sendiri | `CHECK` di `persetujuan` |
| R10 | Tindakan sensitif tercatat di jejak audit dalam transaksi basis data yang sama | Fungsi bantu tunggal `catatAudit()` dipanggil di dalam transaksi |
| R11 | Hak akses diperiksa di server | Tes per peran untuk setiap endpoint |
| R12 | Satu akun satu orang | `UNIQUE` nomor HP; tidak ada fitur akun bersama |
| R13 | Nomor dokumen berurutan dan tidak dipakai ulang | Tabel penghitung per jenis dokumen per tahun dengan kunci baris |
| R14 | MOQ dan kelipatan dipisah | Dua kolom; validasi jumlah ≥ MOQ dan (jumlah − MOQ) habis dibagi kelipatan |
| R15 | Stok tidak boleh minus | Pemeriksaan server dalam transaksi dengan kunci baris saldo |
| R16 | Total alokasi pembayaran ≤ nominal pembayaran | Pemeriksaan server dalam transaksi |
| R17 | Pembayaran hanya ke rekening resmi | Pilihan rekening hanya dari pengaturan |
| R18 | Angka bisnis tidak ditulis mati di kode | Tes yang memeriksa nilai berasal dari `pengaturan` |

### 6.4 Rumus

```text
Nominal DP           = total pesanan × persen_dp_bp ÷ 10.000   (dibulatkan sesuai N4)
Saldo pesanan        = total tagihan terbit − Σ pembayaran TERVERIFIKASI teralokasi
Stok tersedia        = stok fisik − dipesan − karantina
Kebutuhan bersih     = maks(0, kebutuhan kotor − stok tersedia)
HPP total            = bahan + tenaga + mesin + finishing + subkontrak + overhead
HPP per unit         = HPP total ÷ output baik
Harga banner         = panjang (cm) × lebar (cm) ÷ 10.000 × harga per m²   (dibulatkan sesuai N4)
Gaji                 = lihat docs/penggajian.md bagian 4.3
```

Semua pembagian dilakukan **terakhir** setelah perkalian, dengan bilangan bulat, lalu dibulatkan sekali.

### 6.5 Data awal

| Data | Sumber | Status |
|---|---|---|
| Satuan | `02-master-satuan.md` + `BLOK` | Siap |
| Produk P01–P12, W01–W06 tanpa harga | `01-katalog-workshop.md`, `02-master-satuan.md`, keputusan B1–B8 | Siap, status `DRAF` |
| Harga, HPP, BOM | Owner | Menyusul |
| Pengguna dan peran | Bagian 2 | Siap; anggota workshop menyusul |
| Rekening dan e-wallet resmi | Owner (G1) | Menyusul |
| Kanal digital | `docs/kanal-digital.md` | Siap, menunggu J1 |
| Pelanggan dan pesanan berjalan | Owner | **[menunggu keputusan M1]** |

---

## 7. Kebutuhan non-fungsional

| Kode | Area | Kebutuhan |
|---|---|---|
| NFR-01 | Bahasa | Semua teks antarmuka, notifikasi, pesan galat, PDF, dan templat WhatsApp berbahasa Indonesia. Teks disimpan di berkas sumber daya (`strings.xml` di Android, berkas teks terpusat di web), tidak ditulis langsung di komponen. |
| NFR-02 | Format | Rupiah `Rp1.250.000` (titik ribuan, tanpa desimal), tanggal `6 Des 2026`, jam 24 jam WIB, angka tabular untuk kolom uang. |
| NFR-03 | Keamanan | HTTPS saja; kata sandi di-hash Argon2id; token sesi acak disimpan sebagai hash; masa berlaku sesi dan pencabutan jarak jauh; validasi semua masukan di server; kueri berparameter (tanpa penggabungan string SQL); unggahan diperiksa jenis dan ukurannya; rahasia hanya di variabel lingkungan, tidak di repositori. |
| NFR-04 | Privasi (UU 27/2022) | Data pribadi minimal; akses sesuai peran; akses data gaji, swafoto, dan lokasi tercatat di jejak audit; pemberitahuan tertulis untuk absensi; permintaan hapus data ditangani dengan anonimisasi. |
| NFR-05 | Kinerja | Daftar dan detail terbuka di bawah 2 detik di HP kelas menengah dengan internet toko; 95% permintaan API selesai di bawah 500 ms di server; kasir tidak menunggu animasi. |
| NFR-06 | Keandalan | Unggahan foto dan berkas dikirim ulang otomatis bila gagal (antrean latar belakang); setiap permintaan yang mengubah uang memakai kunci idempotensi agar ketukan ganda tidak mencatat dua kali. |
| NFR-07 | Cadangan data | Cadangan basis data dan berkas otomatis setiap hari, disimpan di luar server **[lokasi menunggu keputusan N5]**, disimpan minimal 30 hari; uji pemulihan setiap bulan dan dicatat. |
| NFR-08 | Aksesibilitas | Area sentuh minimal 48 × 48 dp; kontras tulisan minimal 4,5:1 (aturan `docs/desain/arah-visual.md` bagian 3); label pembaca layar untuk ikon; menghormati pengaturan kurangi gerakan. |
| NFR-09 | Tampilan | Warna, huruf Plus Jakarta Sans, efek kaca, mode gelap, dan 12 animasi sesuai `docs/desain/arah-visual.md`. Intro logo hanya dari berkas vektor asli **[menunggu keputusan H1]**. |
| NFR-10 | Komponen | Setiap komponen punya 8 keadaan wajib dan setiap layar lulus 7 uji navigasi (`docs/desain/komponen-dan-navigasi.md`). |
| NFR-11 | Perangkat | Android internal: minimal Android 8.0 (API 26), HP dan tablet (tata letak adaptif). Web: Chrome dan Edge versi terbaru di komputer. Versi minimum dicek ulang terhadap HP tim di TASK-001. |
| NFR-12 | Pemantauan | Log server terstruktur tanpa data pribadi; laporan crash aplikasi Android; peringatan ke Owner bila cadangan harian gagal. |
| NFR-13 | Biaya | Total biaya server, basis data, penyimpanan, dan cadangan tidak melebihi Rp500.000 per bulan. Layanan berbayar per pemakaian (WhatsApp API, Google Maps Platform, payment gateway) tidak diaktifkan tanpa keputusan Owner. |
| NFR-14 | Distribusi | Aplikasi internal ditandatangani dengan kunci rilis yang dicadangkan aman; APK dibagikan langsung; versi aplikasi yang terlalu lama diminta memperbarui. |

---

## 8. Arsitektur teknis

### 8.1 Gambaran komponen

```mermaid
flowchart LR
    subgraph PRT[Perangkat]
        AI[Aplikasi Android internal<br/>Kotlin + Compose]
        AM[Aplikasi Android member<br/>Kotlin + Compose]
        BR[Browser komputer<br/>web manajemen]
        PL[Browser pelanggan<br/>tautan status]
        PR[Printer struk Bluetooth]
    end
    subgraph SRV[Server DAD di Hostinger]
        NX["Next.js<br/>API /api/v1, web manajemen, tautan status"]
        DB[(PostgreSQL)]
        FS[Penyimpanan berkas]
    end
    SP[Situs desainajadulu.com<br/>Next.js yang sudah ada]
    WA[WhatsApp<br/>tautan wa.me]
    GM[Google Maps<br/>tautan]
    FCM[Firebase Cloud Messaging<br/>notifikasi push]
    BK[Cadangan di luar server]

    AI -->|HTTPS JSON| NX
    AM -->|HTTPS JSON| NX
    BR --> NX
    PL --> NX
    SP -->|API katalog publik| NX
    AI -->|ESC/POS| PR
    AI -.-> WA
    AI -.-> GM
    NX --> DB
    NX --> FS
    NX --> FCM
    FCM --> AI
    DB --> BK
    FS --> BK
```

### 8.2 Keputusan teknologi

| Bagian | Pilihan | Alasan |
|---|---|---|
| Server dan web | Next.js (App Router) dengan TypeScript mode `strict` | Keputusan Owner; satu aplikasi untuk API, web manajemen, dan tautan status |
| Validasi | Zod di setiap batas masuk (body, query, parameter) | Skema yang sama untuk validasi dan dokumen API |
| Akses basis data | Kysely (query builder bertipe) dengan migrasi `up` dan `down` | SQL tetap terlihat jelas, sesuai Postgres Best Practices, dan migrasi bisa dibalik |
| Basis data | PostgreSQL versi stabil terbaru | Keputusan Owner |
| Autentikasi | Sesi buatan sendiri: token acak (hash di basis data), cookie `httpOnly` untuk web, header `Authorization` untuk Android; TOTP untuk dua langkah | Bisa dicabut jarak jauh; tanpa layanan berbayar |
| PDF | Dibuat di server (penawaran, invoice, kuitansi, slip gaji) | Satu tampilan untuk semua permukaan |
| Tes server | Vitest untuk unit dan integrasi dengan PostgreSQL asli (kontainer); Playwright untuk alur web | Aturan uang dan status diuji pada basis data nyata |
| Android | Kotlin, Jetpack Compose, Material 3, Navigation Compose, Hilt, Retrofit atau Ktor Client dengan kotlinx.serialization, Room (draf lokal), WorkManager (antrean unggah), DataStore, CameraX, BiometricPrompt, layanan lokasi, Firebase Cloud Messaging | Standar Android modern yang dicakup skill Material 3 dan Android Skills |
| Tes Android | JUnit, uji ViewModel dengan coroutine test, tes UI Compose, ktlint, detekt | Gerbang kualitas `CLAUDE.md` |
| CI | GitHub Actions di setiap pull request | Gerbang kualitas otomatis |
| Hosting | Hostinger. PostgreSQL kemungkinan besar butuh paket VPS; diputuskan di D2 sebelum TASK penyiapan server | Keputusan Owner; anggaran Rp500.000 per bulan |

### 8.3 Struktur repositori

```text
system/
├── CLAUDE.md
├── docs/                      # PRD, FITUR, TASKS, dokumen bisnis, desain
├── scripts/
│   ├── pasang-skill.ps1       # Windows
│   └── pasang-skill.sh        # Linux/macOS
├── server/                    # Next.js: API, web manajemen, tautan status
│   ├── src/app/api/v1/        # Endpoint per modul
│   ├── src/app/(kelola)/      # Web manajemen
│   ├── src/app/s/[kode]/      # Tautan status pelanggan
│   ├── src/modul/<modul>/     # Logika bisnis per modul (layanan, skema Zod, tes)
│   ├── src/db/migrasi/        # Migrasi up/down
│   └── tes/
├── android/
│   ├── app-internal/          # Aplikasi tim (APK)
│   ├── app-member/            # Aplikasi pelanggan (Play Store)
│   ├── core/                  # Desain sistem, jaringan, data, utilitas bersama
│   └── fitur/<modul>/         # Layar per modul
└── .github/workflows/         # Gerbang kualitas
```

Situs publik desainajadulu.com tetap di tempatnya sekarang dan hanya memanggil API katalog publik.

### 8.4 Aturan API

- Semua endpoint di bawah `/api/v1/`; nama sumber daya bahasa Indonesia (`/api/v1/pesanan`, `/api/v1/pembayaran/{id}/verifikasi`).
- Format galat seragam: `{ "kode": "DP_BELUM_TERVERIFIKASI", "pesan": "Pesanan belum bisa masuk produksi karena DP belum terverifikasi." }`. `kode` untuk program, `pesan` untuk pengguna dalam bahasa Indonesia.
- Perubahan status lewat endpoint tindakan (`POST /api/v1/pesanan/{id}/terbitkan-spk`), bukan dengan mengubah kolom status langsung.
- Permintaan yang mengubah uang wajib membawa header `Idempotency-Key`.
- Pembaruan memakai kolom `versi`; versi yang tidak cocok ditolak dengan galat `DATA_SUDAH_BERUBAH` agar dua orang tidak saling menimpa.
- Dokumen API (OpenAPI) dibuat dari skema Zod dan menjadi acuan klien Android.

---

## 9. Pedoman pengembangan untuk Claude Code

Bagian ini ditujukan untuk Claude Code yang membangun sistem di PC Surya. Aturan di sini melengkapi `CLAUDE.md`; bila bertentangan, `CLAUDE.md` yang berlaku dan selisihnya dicatat di `docs/keputusan-terbuka.md`.

### 9.1 Persiapan PC (sekali)

| No | Pasang | Untuk | Cara cek |
|---|---|---|---|
| 1 | Git dan GitHub CLI (`gh`), lalu `gh auth login` | Cabang, commit, pull request | `git --version`, `gh auth status` |
| 2 | Node.js versi LTS (minimal 22) | Server Next.js dan skrip skill | `node -v`, `npm -v` |
| 3 | Docker Desktop | PostgreSQL lokal dan tes integrasi | `docker run --rm hello-world` |
| 4 | Android Studio versi stabil terbaru, beserta Android SDK, emulator, dan JDK bawaannya | Aplikasi Android | Proyek contoh bisa dijalankan di emulator |
| 5 | Python 3 | Skrip pencarian skill UI UX Pro Max | `python --version` |
| 6 | Claude Code, mengikuti panduan resmi di https://code.claude.com/docs | Pelaksana | `claude --version` |
| 7 | HP Android tim dan satu tablet dengan Opsi Pengembang dan USB debugging aktif | Uji manual wajib | `adb devices` menampilkan perangkat |
| 8 | Printer struk Bluetooth yang sudah ada | Uji cetak struk | Terpasang (pairing) dengan HP kasir |

Setelah itu, dari folder repositori:

```text
Windows (PowerShell) : .\scripts\pasang-skill.ps1
Linux atau macOS     : bash scripts/pasang-skill.sh
```

Tutup lalu buka ulang Claude Code. Ketik `/plugin` untuk memastikan Superpowers, UI UX Pro Max, Material 3, dan Android Skills terpasang, serta periksa folder `.claude/skills/` untuk skill lainnya.

### 9.2 Skill per jenis task

Hanya skill untuk jenis task yang sedang dikerjakan yang dipakai (`CLAUDE.md` bagian 4).

| Jenis task | Skill |
|---|---|
| Semua task | **Kerja Bertahap** (wajib) dan **Superpowers** (rencana, TDD, tinjauan kode, debugging) |
| Semua task basis data | **DAD Postgres** (wajib; menang bila bertentangan) dan Postgres Best Practices |
| Membuat tabel baru | + PostgreSQL Table Design |
| Migrasi skema atau data | + Database Migrations |
| Migrasi besar sebelum merge | + PostgreSQL Code Review |
| Server, API, web manajemen, tautan status, PDF | Vercel React Best Practices |
| Animasi web | + Motion.dev Animations |
| CI dan GitHub Actions | + `ci-cd-and-automation` |
| Pemantauan dan log | + `observability-and-instrumentation` |
| Tinjauan keamanan dan aksesibilitas | `security-and-hardening`, `accessibility-engineering` |
| Audit sebelum go-live dan rilis aplikasi member | Security Audit (Cloudflare) |
| Layar dan logika Android | Material 3 dan Android Skills |
| Sistem desain (sekali, TASK-005) | UI UX Pro Max, mengikuti `docs/desain/arah-visual.md` dan `docs/brand/`; hasil disimpan di `docs/desain/` |
| Diagram di dokumen | Diagram Design |
| Perubahan PRD, FITUR, TASKS | PRD Profesional |

### 9.3 Siklus satu sesi

Setiap fitur melewati empat tahap berurutan: **Frontend → Backend → Testing → Deploy** (keputusan Owner 7 Desember 2026). Rincian, label GitHub, dan aturan staging serta produksi ada di `docs/alur-pengembangan.md`. Siklus di bawah berlaku untuk setiap task di dalam tahap itu.

```mermaid
flowchart LR
    A[Owner: Kerjakan TASK-XXX] --> B[Baca CLAUDE.md,<br/>task, bagian PRD terkait]
    B --> C[Cabang task/TASK-XXX-judul]
    C --> D[Tulis tes dulu<br/>tes gagal]
    D --> E[Kode minimal<br/>tes lulus]
    E --> F[Gerbang kualitas<br/>lint, tipe, tes, audit]
    F -->|Gagal| E
    F -->|Lulus| G[Tinjau diri<br/>Superpowers]
    G --> H[Commit kecil,<br/>push, pull request]
    H --> I[Owner tinjau dan merge]
    I --> J["/clear lalu task berikutnya"]
```

Perintah yang diketik Owner di awal sesi:

```text
Kerjakan TASK-XXX dari docs/TASKS.md dengan skill kerja-bertahap.
Baca hanya bagian PRD yang dirujuk task itu.
```

### 9.4 Definisi selesai

Sebuah task baru boleh dinyatakan selesai bila semua butir ini benar:

1. Setiap kriteria selesai di task punya tes otomatis yang lulus.
2. Server: `npm run lint`, `npx tsc --noEmit`, `npm test`, dan `npm audit --audit-level=high` lulus.
3. Android: `./gradlew ktlintCheck detekt testDebugUnitTest` lulus; untuk layar, tes UI Compose juga lulus.
4. Migrasi basis data bisa dijalankan maju dan mundur tanpa galat.
5. GitHub Actions hijau di pull request.
6. Untuk layar: 8 keadaan komponen dibuat, 7 uji navigasi lulus, warna dan huruf sesuai arah visual, semua teks berbahasa Indonesia dari berkas sumber daya.
7. Tidak ada angka bisnis yang ditulis mati di kode.
8. Kode yang menyentuh uang, status, atau hak akses punya tes untuk jalur gagal (bukan hanya jalur berhasil).
9. Pull request berbahasa Indonesia menyebut kode task, kode kebutuhan PRD, cara menguji, dan tangkapan layar untuk layar baru.

### 9.5 Pencegahan error dan bug

| No | Aturan |
|---|---|
| B01 | **Tes dulu.** Tes ditulis dan dipastikan gagal sebelum kode dibuat (TDD Superpowers). |
| B02 | **Tipe ketat.** TypeScript `strict`, tanpa `any`; Kotlin tanpa `!!` kecuali dengan komentar alasan. |
| B03 | **Validasi di batas.** Semua masukan API divalidasi Zod; Android memvalidasi formulir untuk kenyamanan, server tetap memvalidasi ulang. |
| B04 | **Aturan bisnis di server dan basis data**, tidak hanya di aplikasi (bagian 6.3). |
| B05 | **Transaksi basis data** untuk setiap tindakan yang mengubah lebih dari satu tabel; jejak audit ditulis di transaksi yang sama. |
| B06 | **Uang dengan bilangan bulat.** Tidak ada `Number` desimal untuk uang di TypeScript (pakai `bigint` atau bilangan bulat aman yang diperiksa), tidak ada `Double` untuk uang di Kotlin (pakai `Long`). |
| B07 | **Idempotensi** untuk permintaan yang mengubah uang dan stok. |
| B08 | **Penguncian optimis** dengan kolom `versi` agar dua pengguna tidak saling menimpa. |
| B09 | **Tidak menebak spesifikasi.** Bila task atau PRD tidak jelas, berhenti dan tanya Owner; catat di `docs/keputusan-terbuka.md`. |
| B10 | **Debugging sistematis.** Saat bug: reproduksi dengan tes, cari akar masalah, perbaiki, tes lulus. Setelah 3 kali gagal, berhenti dan laporkan ke Owner (skill Kerja Bertahap). |
| B11 | **Tidak mematikan pemeriksa.** Dilarang menonaktifkan aturan lint, melewati tes (`skip`), atau memakai `--no-verify` untuk meloloskan gerbang kualitas. |
| B12 | **Dependensi baru** hanya bila perlu, dari sumber resmi, dicek `npm audit`, dan disebut di pull request. |
| B13 | **Rahasia** tidak pernah di-commit; `.env.example` berisi nama variabel tanpa nilai. |
| B14 | **Data uji** memakai data contoh, bukan data pelanggan asli. |
| B15 | **Perubahan kecil.** Satu task, satu cabang, satu pull request; tidak mencampur perbaikan lain ke dalamnya. |

### 9.6 Hemat token

1. Satu sesi untuk satu task; `/clear` setelah task di-merge.
2. Baca hanya bagian dokumen yang dirujuk task (setiap task menyebut kode kebutuhan dan bagian PRD).
3. Hasil skill yang sudah tersimpan (sistem desain di `docs/desain/`) dibaca dari berkas, tidak dijalankan ulang.
4. Penelusuran banyak berkas diserahkan ke subagent; konteks utama hanya menerima ringkasan.
5. Jawaban ke Owner ringkas; sebut lokasi berkas, jangan menyalin isinya.
6. Bila percakapan panjang, jalankan `/compact` sebelum melanjutkan.

### 9.7 Aturan git

- Tidak ada commit langsung ke `main`; cabang `task/TASK-XXX-judul-singkat`.
- Pesan commit bahasa Indonesia, kalimat perintah, menyebut kode task: `TASK-037: Tambah verifikasi pembayaran dua orang`.
- `main` dilindungi: merge hanya lewat pull request dengan GitHub Actions hijau.
- Pull request memakai templat `.github/pull_request_template.md` dan label tahap serta gelombang.
- Merge ke `main` memperbarui staging secara otomatis; produksi hanya dari tag `vX.Y.Z` dengan persetujuan Surya.

---

## 10. Ukuran keberhasilan dan skenario uji (UAT)

### 10.1 Ukuran keberhasilan

| Ukuran | Target | Cara mengukur |
|---|---|---|
| Pesanan tercatat di sistem | 100% pesanan baru sejak go-live | Pesanan di sistem dibanding nota dan chat |
| Pembayaran terverifikasi dua orang | 100% | Laporan pembayaran; tidak ada pembayaran yang dicatat dan diverifikasi orang yang sama |
| Pesanan masuk produksi tanpa DP terverifikasi | 0 | Jejak audit transisi status |
| Barang keluar sebelum lunas tanpa tempo | 0 | Laporan serah terima |
| Pelanggan menerima tautan status | 100% pesanan dengan DP | Log komunikasi |
| Selisih tutup kasir tanpa alasan | 0 | Laporan tutup kasir |
| Absensi tercatat | 100% hari kerja karyawan | Rekap absensi |
| Angka di situs sama dengan sistem | 100% produk aktif | Perbandingan API katalog dan situs |

### 10.2 Skenario UAT

UAT dijalankan Owner bersama tim di HP asli dan tablet sebelum go-live.

| No | Skenario | Hasil yang diharapkan | Kebutuhan |
|---|---|---|---|
| U01 | Inquiry banner sampai serah terima (Jalur Cetak) | Semua status terlewati, DP 50% dan pelunasan diverifikasi Ananda, struk dan kuitansi benar | PNW, PSN, BYR, DSN, SPK, QC, SRT |
| U02 | Gerobak dengan survei, desain 3D, termin, instalasi (Jalur Proyek) | Foto progres tampil di tautan, termin tertagih, garansi tercatat | PSN-10, PNW-05, SPK-04, SRT-03 |
| U03 | Pesanan gabungan gerobak + banner + stempel | Satu penawaran, satu tautan, status per item, serah terima bertahap | PNW-02, PSN-03, SRT-04 |
| U04 | Stempel di kasir | Lunas di depan, struk Bluetooth tercetak, tanpa alur DP | KSR-02, KSR-04 |
| U05 | Ayura mencoba memverifikasi pembayaran yang ia catat | Ditolak dengan pesan jelas | BYR-05, R07 |
| U06 | Mencoba menerbitkan SPK sebelum DP terverifikasi | Ditolak | PSN-04, SPK-01 |
| U07 | Mencoba serah terima saat saldo belum nol | Tombol terkunci, server menolak | SRT-01 |
| U08 | Diskon Rp50.000 di penawaran | Masuk antrean persetujuan Owner; penawaran tidak bisa dikirim sebelum disetujui | PNW-03, APV-01 |
| U09 | Bayar lebih, bayar kurang, satu transfer untuk dua pesanan, transfer tanpa keterangan | Sesuai kasus 3–7 `docs/alur-pembayaran.md` | BYR-06, BYR-07, BYR-08 |
| U10 | Salah catat pembayaran lalu dibalik | Catatan asal tetap terlihat; saldo benar; jejak audit lengkap | BYR-09, APV-03 |
| U11 | Revisi desain keempat untuk produk cetak | Sistem meminta biaya tambahan dan persetujuan pelanggan | DSN-03 |
| U12 | QC gagal lalu diperbaiki | Status `PERBAIKAN` lalu `QC`; foto wajib | QC-03, QC-04 |
| U13 | Pembatalan setelah DP | DP tidak dikembalikan; persetujuan Owner; status `DIBATALKAN` | PSN-07 |
| U14 | Tutup kasir dengan selisih | Selisih tercatat dengan alasan, diverifikasi Ananda | KSR-06 |
| U15 | Absen di luar radius | Ditolak | ABS-01 |
| U16 | Lembur tanpa pengajuan | Tidak dihitung; peringatan muncul | ABS-06, GAJ-08 |
| U17 | Hitung gaji satu bulan dengan 1 hari alpa dan 3 jam lembur disetujui | Sama dengan hitungan manual; slip PDF benar; karyawan hanya melihat slipnya | GAJ-03, GAJ-05 |
| U18 | Uji hak akses setiap peran | Setiap peran hanya bisa melakukan yang tertulis di bagian 2 | AKS-05 |
| U19 | Blokir akun jarak jauh | Sesi di HP itu langsung tidak berlaku | AKS-04 |
| U20 | Pulihkan cadangan ke server uji | Data kembali utuh dan laporan cocok | NFR-07 |
| U21 | Rekonsiliasi laporan harian dengan transaksi | Total cocok | LAP-05 |
| U22 | Uji navigasi kembali di semua layar utama | 7 uji navigasi lulus | NFR-10 |
| U23 | Stok minus | Ditolak | STK-03 |

**Go-live hanya setelah Owner menyetujui master data, SOP, batas persetujuan, dan hasil UAT** (`04-blueprint-database.md` bagian 12).

---

## 11. Keputusan terbuka

Sumber lengkap: `docs/keputusan-terbuka.md`. Tabel ini hanya memuat dampaknya ke pembangunan. Task yang tertahan ditandai "menunggu keputusan" di `docs/TASKS.md`.

| Kode | Hal | Dampak bila belum diputuskan | Task tertahan |
|---|---|---|---|
| D2 | Hosting PostgreSQL (kemungkinan VPS Hostinger) | Server belum bisa dipasang di internet; pengembangan lokal tetap jalan | Penyiapan server produksi |
| M1 | Data awal yang dipindahkan | Impor data lama belum bisa dijalankan | Impor data |
| G1 | Nama bank, e-wallet, pemilik akun | Invoice belum bisa terbit ke pelanggan asli | Uji coba pembayaran nyata |
| N4 | Kebijakan pembulatan harga dan gaji | Kalkulator dan gaji memakai nilai sementara | Kalkulator, penggajian |
| N2 | Masa berlaku penawaran standar | Penawaran memakai isian manual | — (isian manual) |
| N3 | Titik lokasi dan radius absensi toko dan workshop | Absensi belum bisa memvalidasi lokasi | Absensi |
| N6 | Jam kerja Sabtu agar total minggu ≤ 40 jam | Peringatan kepatuhan akan muncul setiap minggu | Penggajian |
| L3a, L5, L6 | BPJS, peraturan perusahaan tertulis, konfirmasi Disnaker | Potongan telat dan BPJS bernilai nol | Penggajian (sebagian) |
| H1 | Berkas logo vektor asli | Intro logo dan ikon aplikasi belum final | Intro logo, ikon |
| A3, A6 | Satuan tambahan, metode nilai persediaan | Satuan RIM/PACK/BOX/LOT dan nilai persediaan belum tersedia | Sebagian modul stok |
| A8 | Katalog printshop rinci | Varian printshop belum lengkap | Isi master printshop |
| D4, D5 | Isi indikator kasir, fitur aplikasi member | Dibangun versi dasar | Fitur tambahan kasir dan member |
| G3, G6, G7 | Barang tidak diambil, pengeluaran dari kas, jadwal setor | Pengingat dasar saja; pengeluaran dari laci ditolak | — |
| G4 | Status pajak | Invoice tanpa pajak | Faktur pajak |
| N1 | Produksi berhenti bila termin belum dibayar | Sistem hanya memperingatkan, tidak menghentikan | — |
| N5 | Lokasi cadangan di luar server | Cadangan hanya di server yang sama (tidak aman) | Cadangan produksi |
| C1–C4, J1–J4, F3–F8, I1, H2, H3 | Data situs, kanal, korporat, gateway, paket, rujukan, template, varian logo, font wordmark | Fitur terkait memakai versi dasar atau ditunda | Fitur lanjutan terkait |

---

## 12. Roadmap dan urutan bangun

Target Owner: semua fitur dalam 1 bulan. Urutan di bawah memastikan **fitur yang paling penting selesai lebih dulu** dan setiap gelombang menghasilkan sistem yang bisa dipakai. Gelombang berikutnya hanya dimulai bila syarat lulus gelombang sebelumnya terpenuhi.

```mermaid
flowchart LR
    G0[G0 Fondasi<br/>kualitas dan skill] --> G1[G1 Inti data<br/>akun, master, pelanggan]
    G1 --> G2[G2 Uang aman<br/>penawaran, pesanan, pembayaran]
    G2 --> G3[G3 Alur kerja<br/>desain, SPK, QC, serah terima,<br/>tautan status, WhatsApp]
    G3 --> G4[G4 Toko harian<br/>kasir, absensi, checklist, laporan dasar]
    G4 --> UAT[UAT dan go-live]
    UAT --> G5[G5 Kelola usaha<br/>gaji, stok, pembelian, HPP, kas]
    G5 --> G6[G6 Pelanggan dan pertumbuhan<br/>member, situs, kanal, lanjutan]
```

| Gelombang | Isi | Target | Syarat lulus |
|---|---|---|---|
| G0 Fondasi | Struktur repositori, pemasangan skill, GitHub Actions, kerangka server dan Android, PostgreSQL lokal, sistem desain | Minggu 1 | Pull request contoh menjalankan semua gerbang kualitas dan hijau; aplikasi kosong terpasang di HP |
| G1 Inti data | Akun dan peran, pengaturan, jejak audit, persetujuan, master satuan dan produk, kalkulator, pelanggan | Minggu 1–2 | Tidak ada kode duplikat; uji hak akses per peran lulus; produk P01–P12 dan W01–W06 terisi sebagai `DRAF` |
| G2 Uang aman | Penawaran, pesanan dan status, invoice, pembayaran dua orang, pembalik, refund | Minggu 2 | U05–U10 lulus; satu pesanan uji bisa dilacak dari penawaran sampai DP terverifikasi |
| G3 Alur kerja | Desain dan revisi, SPK, QC, serah terima, tautan status, WhatsApp satu ketuk, notifikasi, komplain | Minggu 3 | U01–U03, U06, U07, U11–U13 lulus |
| G4 Toko harian | Kasir dan struk Bluetooth, tutup kasir, absensi, izin, lembur, checklist SOP, laporan dan ringkasan Owner, web manajemen | Minggu 4 | U04, U14–U16, U18, U21, U22 lulus |
| UAT | Uji bersama tim, perbaikan, cadangan, server produksi | Akhir minggu 4 | Semua U01–U23 yang relevan lulus; Owner menyetujui |
| G5 Kelola usaha | Penggajian dan slip PDF, gudang dan stok, pembelian, BOM dan HPP, pengeluaran dan kas kecil, impor data | Bulan 2 | U17, U20, U23 lulus; HPP satu produk uji cocok dengan hitungan manual |
| G6 Pertumbuhan | Aplikasi member, API situs dan kalkulator situs, kanal digital penuh, fitur `LNJ` | Bulan 2 dan seterusnya | Ditetapkan per fitur saat dirinci |

Di dalam setiap gelombang, setiap fitur dikerjakan Frontend → Backend → Testing → Deploy. Urutan task lengkapnya ada di tabel urutan `docs/TASKS.md`.

Catatan jujur: dengan satu pelaksana, G0–G4 dalam 1 bulan sudah ketat. Bila waktu tidak cukup, yang digeser adalah G5 dan G6, **bukan** gerbang kualitas.

---

## Lampiran A. Pemeriksaan sumber wajib

| Dokumen | Bagian PRD yang memuat | Status |
|---|---|---|
| `docs/bisnis/01-katalog-workshop.md` | 4.3 (MST-02, MST-06), 6.5 | Sudah tercermin |
| `docs/bisnis/02-master-satuan.md` | 4.3 (MST-01 sampai MST-07), 6.3 (R14) | Sudah tercermin |
| `docs/bisnis/03-sop-operasional.md` | 4.5, 4.6 (PSN-06, PSN-08), 4.8, 4.9, 4.19, 4.20, 4.23 | Sudah tercermin |
| `docs/bisnis/04-blueprint-database.md` | 4.20–4.22, 5.3, 6.2, 6.4, 10.2, 12 | Sudah tercermin |
| `docs/model-dua-jalur.md` | 3.3, 4.6 (PSN-03), 4.7 (DSN-05), 4.10, 5.1 | Sudah tercermin |
| `docs/workflow-tim.md` | 2, 4.9, 4.10, 4.14 (NTF-04), 4.15, 4.22, 5.2 | Sudah tercermin |
| `docs/workflow-pelanggan.md` | 4.4, 4.13, 4.14 (NTF-01), 4.29 | Sudah tercermin |
| `docs/alur-pembayaran.md` | 4.11, 4.12, 5.4, 6.3, 10.2 (U05–U10) | Sudah tercermin |
| `docs/kanal-digital.md` | 4.24, 4.13 (TTS-05), 4.26 | Sudah tercermin |
| `docs/desain/arah-visual.md` | 5.2 (warna chip), 7 (NFR-08, NFR-09) | Sudah tercermin |
| `docs/desain/komponen-dan-navigasi.md` | 7 (NFR-10), 9.4 | Sudah tercermin |
| `docs/brand/identitas-merek.md` | 4.5 (PNW-08), 7 (NFR-09), 11 (H1–H3) | Sudah tercermin |
| `docs/skill-pengembangan.md` | 9.1, 9.2 | Sudah tercermin |
| `docs/keputusan-terbuka.md` | 4 (label menunggu keputusan), 11 | Sudah tercermin |
| `CLAUDE.md` | 6.3, 8, 9 | Sudah tercermin |
| `.claude/skills/kerja-bertahap/SKILL.md` | 9.3, 9.4, 9.5 (B10) | Sudah tercermin |
| `docs/penggajian.md`, `docs/fitur-tambahan.md` (tambahan) | 4.16–4.18, 4.29 | Sudah tercermin |

## Lampiran B. Istilah

| Istilah | Arti |
|---|---|
| PRD (Product Requirements Document) | Dokumen kebutuhan produk: apa yang dibangun dan mengapa |
| MVP (Minimum Viable Product) | Versi pertama terkecil yang sudah berguna |
| API | Pintu data antara aplikasi dan server |
| Endpoint | Satu alamat API untuk satu tindakan |
| Snapshot (salinan) | Salinan data pada saat transaksi dibuat |
| Append-only | Data hanya bisa ditambah, tidak diubah atau dihapus |
| Idempotensi | Permintaan yang sama dikirim dua kali tetap tercatat sekali |
| Penguncian optimis | Penolakan simpan bila data sudah diubah orang lain sejak dibuka |
| TDD (Test-Driven Development) | Menulis tes lebih dulu, baru kodenya |
| CI (Continuous Integration) / GitHub Actions | Pemeriksaan otomatis setiap kali ada pull request |
| Pull request | Usulan perubahan kode yang ditinjau sebelum digabung ke `main` |
| Lint | Pemeriksa gaya dan kesalahan umum pada kode |
| UAT (User Acceptance Testing) | Uji terima oleh pengguna sebelum dipakai resmi |
| Rate limit | Batas jumlah permintaan per waktu |
| TOTP | Kode sekali pakai berbasis waktu untuk verifikasi dua langkah |
| ESC/POS | Bahasa perintah printer struk |
| Push notification | Notifikasi yang muncul di HP walau aplikasi tertutup |
