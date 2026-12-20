# PRD Lengkap Sistem Desain Aja Dulu

Gabungan PRD dan seluruh workflow dalam satu berkas. Dibuat otomatis pada 20-12-2026 oleh `scripts/gabung-prd.py`. **Jangan diedit langsung**; ubah dokumen sumbernya lalu jalankan ulang skrip.

## Daftar isi

1. [PRD](#1-prd) (sumber: `docs/PRD.md`)
2. [Alur pengembangan](#2-alur-pengembangan) (sumber: `docs/alur-pengembangan.md`)
3. [Model satu inti, dua jalur](#3-model-satu-inti-dua-jalur) (sumber: `docs/model-dua-jalur.md`)
4. [Workflow tim](#4-workflow-tim) (sumber: `docs/workflow-tim.md`)
5. [Workflow pelanggan](#5-workflow-pelanggan) (sumber: `docs/workflow-pelanggan.md`)
6. [Alur pembayaran](#6-alur-pembayaran) (sumber: `docs/alur-pembayaran.md`)
7. [Kanal digital](#7-kanal-digital) (sumber: `docs/kanal-digital.md`)
8. [Fitur tambahan](#8-fitur-tambahan) (sumber: `docs/fitur-tambahan.md`)
9. [Penggajian](#9-penggajian) (sumber: `docs/penggajian.md`)
10. [Arah visual](#10-arah-visual) (sumber: `docs/desain/arah-visual.md`)
11. [Komponen dan navigasi](#11-komponen-dan-navigasi) (sumber: `docs/desain/komponen-dan-navigasi.md`)
12. [Daftar fitur](#12-daftar-fitur) (sumber: `docs/FITUR.md`)
13. [Daftar task](#13-daftar-task) (sumber: `docs/TASKS.md`)
14. [Keputusan terbuka](#14-keputusan-terbuka) (sumber: `docs/keputusan-terbuka.md`)

---

# 1. PRD

Sumber: `docs/PRD.md`

## PRD Sistem Desain Aja Dulu (DAD System)

**Versi:** 1.0
**Tanggal:** 6 Desember 2026
**Pemilik produk:** Surya (Owner dan CEO)
**Pelaksana:** Surya dengan Claude Code di PC
**Status:** Disetujui untuk dibangun. Bagian yang bergantung pada keputusan terbuka ditandai **[menunggu keputusan]**.

> Cara memakai dokumen ini di Claude Code: baca `CLAUDE.md`, lalu kerjakan `docs/TASKS.md` mulai dari TASK-001, **satu task per sesi**, dengan skill Kerja Bertahap. PRD ini adalah acuan "apa" dan "mengapa"; TASKS adalah acuan "urutan kerja".

---

### 1. Ringkasan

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

### 2. Pengguna dan peran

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

### 3. Ruang lingkup

#### 3.1 Keputusan ruang lingkup

Owner memutuskan **semua fitur** masuk PRD dan target **1 bulan**. Risiko waktu sudah disampaikan: dikerjakan satu orang, kemungkinan besar tidak semuanya selesai dalam 1 bulan. Karena itu PRD ini menetapkan **urutan bangun per gelombang** (bagian 12). Setiap gelombang menghasilkan sistem yang bisa dipakai, sehingga apa pun yang selesai di akhir bulan sudah berguna.

#### 3.2 Permukaan produk

| Permukaan | Pengguna | Teknologi |
|---|---|---|
| Aplikasi Android internal "DAD Internal" | Tim DAD | Kotlin + Jetpack Compose; dibagikan sebagai file APK |
| Web manajemen | Tim DAD di komputer | Next.js (satu aplikasi dengan server) |
| Tautan status pelanggan | Pelanggan, tanpa akun | Halaman web publik dengan kode acak |
| Aplikasi Android member "Desain Aja Dulu" | Pelanggan | Kotlin + Jetpack Compose; Play Store |
| Situs publik desainajadulu.com | Calon pelanggan | Next.js yang sudah ada di Hostinger; menarik data dari API katalog publik |

#### 3.3 Masuk ruang lingkup (seluruh modul)

Fondasi, akun dan hak akses, master data dan kalkulator harga, pelanggan, penawaran, pesanan dua jalur, desain, produksi, QC, serah terima, pembayaran dan kasir, tautan status, WhatsApp satu ketuk, notifikasi, komplain dan garansi, absensi, checklist SOP, penggajian, kas kecil, gudang dan stok, pembelian, BOM dan HPP, laporan, web manajemen, aplikasi member, API situs, kanal digital, migrasi data, serta fitur lanjutan (kinerja, pencatat waktu SPK, pustaka SOP, servis mesin, survei kepuasan, laba per pesanan).

#### 3.4 Masuk ruang lingkup tetapi bergantung keputusan atau biaya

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

#### 3.5 Tidak masuk ruang lingkup

- Akuntansi lengkap (buku besar, neraca, SPT). Sistem menyediakan laporan dan ekspor untuk akuntan.
- Pelaporan pajak otomatis ke DJP dan pelaporan BPJS otomatis.
- Mode tanpa internet penuh. Internet di toko dan workshop stabil; aplikasi hanya menyimpan draf lokal (keranjang kasir, formulir) dan mengirim ulang unggahan yang gagal.
- Aplikasi iOS.

---

### 4. Kebutuhan fungsional per modul

Cara membaca:

- Setiap kebutuhan punya kode (misalnya `PSN-03`) yang dipakai di `docs/FITUR.md`, `docs/TASKS.md`, nama tes, dan pesan commit.
- Kata **wajib** berarti diuji otomatis. Kata **ditolak** berarti server mengembalikan galat dan tidak ada data yang berubah.
- Nilai yang bisa berubah (persentase DP, batas persetujuan, UMK, jam kerja, dan sejenisnya) disimpan di **Pengaturan** (modul `PGT`), tidak ditulis mati di kode.
- Label **[menunggu keputusan]** berarti struktur dibangun, tetapi nilai atau perilakunya menunggu butir di bagian 11.

#### 4.1 Akun, peran, dan keamanan (`AKS`)

| Kode | Kebutuhan |
|---|---|
| AKS-01 | Setiap pengguna punya akun pribadi (nama, nomor HP, peran). Akun bersama tidak dibuat; satu nomor HP hanya untuk satu akun. |
| AKS-02 | Login pertama dengan nomor HP dan kata sandi, lalu buka cepat dengan PIN 6 angka atau sidik jari di Android. |
| AKS-03 | Verifikasi dua langkah (kode sekali pakai) wajib untuk peran `OWNER` dan `MANAGER`. |
| AKS-04 | Owner bisa memblokir akun dan mengeluarkan semua sesi perangkatnya dari jarak jauh; sesi yang diblokir ditolak pada permintaan berikutnya. |
| AKS-05 | Hak akses diperiksa **di server** untuk setiap endpoint berdasarkan peran (bagian 2). Menyembunyikan tombol di aplikasi tidak dianggap pengamanan. |
| AKS-06 | Lima kali gagal login berturut-turut mengunci akun 15 menit dan tercatat di jejak audit. |
| AKS-07 | Akun yang dinonaktifkan tidak dihapus; riwayat transaksinya tetap utuh. |

#### 4.2 Pengaturan sistem (`PGT`)

| Kode | Kebutuhan |
|---|---|
| PGT-01 | Owner mengubah pengaturan dari web manajemen: persentase DP (awal 50%), batas persetujuan Owner (awal Rp30.000, keputusan A5), batas waktu tindak lanjut penawaran (awal 1 hari, E5), jatah revisi gratis per jalur (printshop 3, desain 3D 2, E4), rekening dan e-wallet resmi (G1), lokasi dan radius absensi, jam kerja, serta pengaturan penggajian (`GAJ-02`). |
| PGT-02 | Setiap perubahan pengaturan menyimpan nilai lama, nilai baru, pengubah, waktu, dan tanggal berlaku. Transaksi lama tetap memakai nilai yang berlaku saat dibuat. |
| PGT-03 | Pengaturan yang belum diisi Owner menampilkan peringatan di ringkasan Owner, dan fitur yang membutuhkannya menolak dijalankan dengan pesan yang menyebut pengaturan mana yang kosong. |

#### 4.3 Master data dan kalkulator harga (`MST`)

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

#### 4.4 Pelanggan (`PLG`)

| Kode | Kebutuhan |
|---|---|
| PLG-01 | Pelanggan menyimpan nama, nama usaha, nomor WhatsApp (unik), alamat kirim atau pasang, titik lokasi Google Maps, jenis pelanggan, dan sumber pelanggan (kode kanal, `docs/kanal-digital.md`). |
| PLG-02 | Sistem memperingatkan bila nomor WhatsApp yang sama sudah terdaftar dan menawarkan membuka data lama. |
| PLG-03 | Izin terpisah dan tercatat waktunya: menerima promosi, dan memakai foto pesanan sebagai portofolio. |
| PLG-04 | Riwayat pelanggan: semua penawaran, pesanan, pembayaran, komplain, dan saldo pelanggan (kelebihan bayar). |
| PLG-05 | Permintaan hapus data pelanggan: data pribadi dianonimkan, catatan transaksi keuangan tetap disimpan (UU 27/2022). |
| PLG-06 | Hanya peran yang membutuhkan yang melihat nomor HP dan alamat pelanggan (`PRODUKSI` hanya melihat alamat pesanan yang ditugaskan). |

#### 4.5 Penawaran (`PNW`)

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

#### 4.6 Pesanan dua jalur (`PSN`)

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

#### 4.7 Desain dan file (`DSN`)

| Kode | Kebutuhan |
|---|---|
| DSN-01 | Pelanggan mengunggah file asli lewat tautan unggah (tanpa kompresi WhatsApp). Batas ukuran file per unggahan ditetapkan di pengaturan. |
| DSN-02 | Bima mengunggah draf desain sebagai versi bernomor; pelanggan menekan **Setuju** atau **Minta revisi** di tautan status. |
| DSN-03 | Sistem menghitung revisi terhadap jatah di penawaran. Revisi di atas jatah wajib berupa biaya tambahan yang disetujui pelanggan sebelum dikerjakan. |
| DSN-04 | Persetujuan desain menyimpan versi, waktu, IP, dan perangkat; desain yang disetujui menjadi file final pesanan. |
| DSN-05 | Cek file siap cetak (Jalur Cetak): ukuran, resolusi, mode warna, dan batas potong dicentang sebelum masuk antrean cetak. |
| DSN-06 | Arsip desain per pelanggan untuk pesanan ulang. |

#### 4.8 Produksi dan SPK (`SPK`)

| Kode | Kebutuhan |
|---|---|
| SPK-01 | SPK hanya bisa diterbitkan setelah DP terverifikasi dan desain final disetujui (atau pelanggan membawa file final sendiri). |
| SPK-02 | SPK memuat salinan spesifikasi final, file final, tenggat, penanggung jawab (Bima untuk cetak, Heru dan tim untuk proyek), dan daftar tahap kerja. |
| SPK-03 | Antrean cetak diurutkan menurut tenggat; antrean proyek per tahap produksi. |
| SPK-04 | Pelaksana memperbarui status tahap, mencatat kendala, dan mengunggah foto progres. Foto progres Jalur Proyek tampil di tautan status. |
| SPK-05 | Pencatatan bahan aktual, output baik, output gagal, dan sisa bahan per SPK, terhubung ke mutasi stok (`STK`). |
| SPK-06 | Bila spesifikasi tidak sesuai, pelaksana menekan **Hentikan dan minta klarifikasi**; SPK tertahan sampai Ayura atau Heru menjawab. |

#### 4.9 QC (`QC`)

| Kode | Kebutuhan |
|---|---|
| QC-01 | Setiap produk punya template checklist QC; butir mengikuti SOP bagian 10 (ukuran, bahan, warna, finishing, konstruksi, fungsi, jumlah, kebersihan dan kemasan) sesuai jenis produk. |
| QC-02 | QC Jalur Cetak dilakukan Ayura; QC Jalur Proyek dilakukan Heru (keputusan E2). |
| QC-03 | Hasil `LULUS`, `PERBAIKAN` (dengan alasan dan penanggung jawab), atau `TOLAK` (wajib keputusan Manager, dan Owner bila ada biaya). |
| QC-04 | Foto bukti wajib untuk Jalur Proyek dan pesanan custom; QC tanpa foto ditolak. |
| QC-05 | QC lulus memicu invoice pelunasan (atau termin terakhir) secara otomatis. |

#### 4.10 Serah terima, pengiriman, dan instalasi (`SRT`)

| Kode | Kebutuhan |
|---|---|
| SRT-01 | Tombol serah terima **terkunci** selama saldo pesanan belum nol, kecuali tempo yang disetujui Owner (F3, G5). |
| SRT-02 | Serah terima mencatat cara (ambil di toko, ekspedisi dengan nomor resi, atau instalasi), jumlah, kondisi, foto, dan tanda terima pelanggan (tanda tangan di layar). |
| SRT-03 | Instalasi Jalur Proyek: jadwal, tombol **Buka di Google Maps** ke titik lokasi, foto sebelum dan sesudah, dan persetujuan pelanggan; masa garansi mulai tercatat. |
| SRT-04 | Pesanan gabungan bisa diserahkan bertahap per pekerjaan atau sekaligus. |
| SRT-05 | Penanggung jawab: Ayura untuk Jalur Cetak, Heru untuk Jalur Proyek. |

#### 4.11 Invoice dan pembayaran (`BYR`)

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

#### 4.12 Kasir (`KSR`)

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

#### 4.13 Tautan status pelanggan (`TTS`)

| Kode | Kebutuhan |
|---|---|
| TTS-01 | Setiap pesanan punya tautan dengan kode acak minimal 128 bit yang tidak bisa ditebak; tanpa akun. Tautan bisa dicabut dan dibuat ulang oleh Ayura. |
| TTS-02 | Isi: ringkasan, garis waktu status (status per item untuk pesanan gabungan), desain dengan tombol setuju atau revisi dan sisa jatah revisi, foto progres, pembayaran (DP, termin, sisa, unduh invoice dan kuitansi), serah terima (jadwal, resi, bukti instalasi), tombol WhatsApp ke Ayura, dan tombol ajukan komplain. |
| TTS-03 | Tidak menampilkan alamat lengkap pelanggan atau data sensitif lain. |
| TTS-04 | Halaman penawaran (setuju atau tolak) dan halaman unggah file memakai mekanisme tautan yang sama. |
| TTS-05 | Menampilkan lokasi toko (tautan Google Maps), ikon semua kanal media sosial, dan, saat pesanan selesai, tombol ulasan Google, permintaan testimoni, dan izin foto portofolio. |
| TTS-06 | Permintaan ke tautan dibatasi lajunya (rate limit) untuk mencegah tebakan kode. |

#### 4.14 WhatsApp satu ketuk dan notifikasi (`NTF`)

| Kode | Kebutuhan |
|---|---|
| NTF-01 | Tombol **Kirim lewat WhatsApp** di setiap momen pelanggan (`docs/workflow-pelanggan.md` bagian 3) membuka WhatsApp dengan nomor pelanggan dan teks terisi (tautan `wa.me`), tanpa biaya API. |
| NTF-02 | Templat pesan per momen bisa diubah Manager; variabel (nama, nomor pesanan, tautan) diisi otomatis. |
| NTF-03 | Setiap pengiriman satu ketuk dicatat di riwayat komunikasi pesanan (siapa, kapan, templat apa). |
| NTF-04 | Notifikasi internal di aplikasi dan push untuk semua kejadian di `docs/workflow-tim.md` bagian 7, dikirim ke peran yang tertera. |
| NTF-05 | Lencana notifikasi dan daftar notifikasi yang bisa ditandai sudah dibaca; membuka notifikasi membawa ke layar terkait dan tombol kembali menuju layar induk yang logis. |
| NTF-06 | Pengiriman otomatis lewat WhatsApp Business Platform **[menunggu keputusan D3, F7]**; antarmuka pengiriman dibuat terpisah agar bisa diganti tanpa mengubah modul lain. |

#### 4.15 Komplain dan garansi (`KMP`)

| Kode | Kebutuhan |
|---|---|
| KMP-01 | Komplain masuk dari tautan status atau dicatat Ayura: nomor pesanan, keluhan, foto, dampak. |
| KMP-02 | Klasifikasi penyebab: desain, bahan, produksi, pengiriman, instalasi, atau pemakaian. |
| KMP-03 | Ananda menetapkan tindakan; Owner menyetujui bila ada biaya atau refund. Perbaikan dikerjakan sebagai SPK perbaikan dan melewati QC. |
| KMP-04 | Komplain ditutup dengan bukti penyelesaian. |
| KMP-05 | Garansi tercatat per pesanan sesuai ketentuan tertulis di penawaran atau invoice; sistem tidak membuat ketentuan garansi sendiri. |

#### 4.16 Absensi dan izin (`ABS`)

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

#### 4.17 Checklist SOP harian (`SOP`)

| Kode | Kebutuhan |
|---|---|
| SOP-01 | Checklist buka toko (Ayura), tutup toko (Ayura, diverifikasi Ananda), dan workshop harian (Heru) sesuai `docs/fitur-tambahan.md` bagian 3. |
| SOP-02 | Butir checklist bisa ditandai wajib foto. |
| SOP-03 | Checklist yang belum selesai memunculkan pengingat ke pelaksana dan Ananda. |
| SOP-04 | Manager bisa mengubah isi checklist; perubahan tercatat di jejak audit. |

#### 4.18 Penggajian (`GAJ`)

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

#### 4.19 Pengeluaran dan kas kecil (`KAS`)

| Kode | Kebutuhan |
|---|---|
| KAS-01 | Pengeluaran mencatat tanggal, kategori, nilai, metode, referensi, bukti foto, pemohon, dan penyetuju. |
| KAS-02 | Pengeluaran di atas batas persetujuan butuh persetujuan Owner sebelum dibayar. |
| KAS-03 | Kategori memisahkan pembelian bahan, biaya operasional, gaji, refund, dan lainnya. |
| KAS-04 | Rekonsiliasi kas fisik dan rekening berkala; selisih dicatat dengan alasan. |

#### 4.20 Gudang, stok, dan pembelian (`STK`)

| Kode | Kebutuhan |
|---|---|
| STK-01 | Semua perubahan stok lewat mutasi (`masuk`, `keluar_produksi`, `retur_produksi`, `retur_pemasok`, `penyesuaian`, `pembalik`); saldo dihitung dari mutasi. Mutasi yang diposting tidak bisa diedit. |
| STK-02 | Stok tersedia = stok fisik − dipesan − karantina (`04-blueprint-database.md` bagian 7). |
| STK-03 | Pengeluaran yang membuat stok minus ditolak. |
| STK-04 | Permintaan bahan dari SPK, pesanan pembelian (PO) dengan persetujuan sesuai batas, penerimaan barang dengan hitung dan foto selisih, dan pencocokan tiga arah PO, penerimaan, dan tagihan pemasok. |
| STK-05 | Stok opname: hitung fisik, periksa ulang oleh orang berbeda, selisih diajukan sebagai penyesuaian yang disetujui. |
| STK-06 | Peringatan stok kritis bila stok tersedia di bawah titik pesan ulang. |
| STK-07 | Metode nilai persediaan **[menunggu keputusan A6]**; sampai diputuskan, nilai persediaan tidak ditampilkan di laporan. |

#### 4.21 BOM dan HPP (`HPP`)

| Kode | Kebutuhan |
|---|---|
| HPP-01 | BOM berversi per produk (`produk_id`, `nomor_versi` unik); aktivasi butuh persetujuan Owner. |
| HPP-02 | HPP = bahan langsung + tenaga kerja langsung + mesin + finishing + subkontrak + overhead teralokasi; HPP per unit = total ÷ output baik. |
| HPP-03 | Satu produk uji bisa dihitung ulang dan hasilnya sama dengan perhitungan manual (syarat lulus blueprint tahap 2). |
| HPP-04 | Laba per pesanan = pendapatan terverifikasi − biaya aktual pesanan (bahan, tenaga, biaya langsung). |

Catatan: HPP dan BOM baru berguna setelah Owner mengisi data bahan dan biaya; struktur dibangun, angka diisi Owner.

#### 4.22 Persetujuan dan jejak audit (`APV`)

| Kode | Kebutuhan |
|---|---|
| APV-01 | Antrean persetujuan untuk semua kegiatan di `docs/workflow-tim.md` bagian 6 dan `04-blueprint-database.md` bagian 9, dengan batas nominal dari pengaturan (A5: di atas Rp30.000). |
| APV-02 | Setiap persetujuan menyimpan pemohon, penyetuju, waktu, keputusan, alasan, dan lampiran. Pemohon tidak bisa menyetujui permintaannya sendiri. |
| APV-03 | Jejak audit mencatat setiap tindakan sensitif: pelaku, tindakan, jenis dan id objek, data sebelum dan sesudah, alasan, waktu, dan perangkat. |
| APV-04 | Jejak audit hanya bisa ditambah (append-only); tidak ada peran yang bisa mengubah atau menghapusnya, termasuk Owner. |
| APV-05 | Owner dan Manager bisa mencari jejak audit per orang, objek, dan rentang tanggal. |

#### 4.23 Laporan dan ringkasan (`LAP`)

| Kode | Kebutuhan |
|---|---|
| LAP-01 | Ringkasan Owner: omzet, pesanan baru, penawaran terbuka dan tingkat kemenangan, DP dan piutang, pesanan terlambat, beban produksi, stok kritis, hasil QC, biaya, laba kotor, serta pengaturan yang belum diisi. |
| LAP-02 | Laporan harian, mingguan, dan bulanan sesuai SOP bagian 15. |
| LAP-03 | Laporan pembayaran sesuai `docs/alur-pembayaran.md` bagian 9 (menunggu verifikasi, tutup kasir dan selisih, dana belum teridentifikasi, piutang per umur, diskon-void-refund, penerimaan per metode). |
| LAP-04 | Laporan sumber pelanggan per kanal dan alasan penawaran kalah, untuk Bunga dan Owner. |
| LAP-05 | Setiap angka laporan bisa ditelusuri ke transaksi sumber; total laporan cocok dengan jumlah transaksi (uji rekonsiliasi). |
| LAP-06 | Ekspor laporan ke PDF dan CSV. |

#### 4.24 Kanal digital (`KNL`)

| Kode | Kebutuhan |
|---|---|
| KNL-01 | Daftar kanal resmi dari `docs/kanal-digital.md` bagian 1 disimpan di pengaturan dan tampil di semua tempat pada bagian 2 dokumen itu. |
| KNL-02 | Tautan WhatsApp dari situs dan iklan membawa kode sumber; kode itu terisi otomatis di data pelanggan baru. |
| KNL-03 | Tautan lokasi toko dan kode QR Google Maps di dokumen; titik lokasi pelanggan dan tombol navigasi di pesanan Jalur Proyek. |
| KNL-04 | Permintaan ulasan Google dikirim saat pesanan selesai. |
| KNL-05 | Peta tertanam berbayar **[menunggu keputusan J3]**; posting otomatis media sosial **[menunggu keputusan J4]**. |

#### 4.25 Web manajemen (`WEB`)

| Kode | Kebutuhan |
|---|---|
| WEB-01 | Semua modul internal tersedia di browser komputer dengan hak akses yang sama dengan aplikasi Android. |
| WEB-02 | Setiap layar punya alamat (URL) sendiri; tombol kembali dan muat ulang browser mengikuti aturan navigasi. |
| WEB-03 | Tabel besar (pesanan, pembayaran, stok) mendukung saring, urut, cari, dan halaman. |

#### 4.26 Situs publik desainajadulu.com (`SIT`)

| Kode | Kebutuhan |
|---|---|
| SIT-01 | API katalog publik (hanya baca) menyediakan produk aktif, MOQ, durasi, dan harga yang sudah disetujui; situs menarik data dari API ini sehingga angka di situs sama dengan sistem. |
| SIT-02 | Kalkulator harga produk standar di situs memakai aturan yang sama dengan `MST-07`. |
| SIT-03 | Tombol WhatsApp di situs membawa kode sumber; galeri portofolio hanya memakai foto pesanan yang izinnya diberikan pelanggan. |
| SIT-04 | Perbaikan data situs yang bertentangan (C1–C4) dilakukan setelah keputusan Owner. |

#### 4.27 Aplikasi member pelanggan (`MBR`)

| Kode | Kebutuhan |
|---|---|
| MBR-01 | Masuk dengan nomor WhatsApp. Kode sekali pakai lewat WhatsApp API atau SMS berbayar, sehingga cara masuk **[menunggu keputusan D5]**; pilihan tanpa biaya: tautan masuk sekali pakai yang dikirim Ayura lewat WhatsApp satu ketuk. |
| MBR-02 | Melihat semua pesanan miliknya dengan isi yang sama dengan tautan status. |
| MBR-03 | Riwayat pesanan, garansi, tombol pesan ulang, lokasi dan jam buka toko, serta ikon kanal. |
| MBR-04 | Fitur tambahan (poin, rujukan, promosi) **[menunggu keputusan D5, F6]**. |
| MBR-05 | Rilis Play Store setelah aplikasi internal stabil. |

#### 4.28 Migrasi data awal (`MIG`)

| Kode | Kebutuhan |
|---|---|
| MIG-01 | Impor dari templat CSV untuk pelanggan, produk dan harga, serta pesanan berjalan, dengan pratinjau, laporan baris yang gagal, dan tanpa duplikat kode. |
| MIG-02 | Impor bisa diulang tanpa membuat data ganda (idempoten). |
| MIG-03 | Data apa yang dipindahkan **[menunggu keputusan M1]**. |

#### 4.29 Fitur lanjutan (`LNJ`)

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

### 5. Alur dan status

Setiap objek hanya punya **satu** daftar status. Nilai status ditulis persis seperti di bawah (huruf besar, garis bawah) di basis data, API, dan aplikasi.

#### 5.1 Alur pesanan utama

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

#### 5.2 Status pesanan (keputusan A1, A2)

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

#### 5.3 Status objek lain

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

#### 5.4 Alur pembayaran dan verifikasi dua orang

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

### 6. Data dan aturan bisnis

#### 6.1 Aturan penamaan

- Nama tabel dan kolom memakai **bahasa Indonesia**, huruf kecil, garis bawah (`snake_case`), tabel dalam bentuk tunggal: `pelanggan`, `penawaran`, `pesanan`.
- Kolom standar setiap tabel: `id` (UUID), `dibuat_pada`, `diubah_pada` (`timestamptz`, disimpan UTC, ditampilkan WIB `Asia/Jakarta`), `dibuat_oleh`, `diubah_oleh`, dan `versi` (bilangan bulat untuk penguncian optimis).
- Kode bisnis terpisah dari `id` dan unik: `kode_produk`, `nomor_pesanan`, `nomor_invoice`, dan seterusnya.
- Kolom uang diakhiri `_rp` dan bertipe `BIGINT` (rupiah bulat). Kolom persentase diakhiri `_bp` dan bertipe `INTEGER` dalam basis poin (5000 = 50%). Tidak ada `REAL`, `DOUBLE PRECISION`, atau `NUMERIC` pecahan untuk uang.
- Nilai status disimpan sebagai `TEXT` dengan `CHECK` yang membatasi nilai pada daftar bagian 5.

#### 6.2 Entitas inti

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

#### 6.3 Aturan bisnis yang tidak boleh dilanggar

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

#### 6.4 Rumus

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

#### 6.5 Data awal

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

### 7. Kebutuhan non-fungsional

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

### 8. Arsitektur teknis

#### 8.1 Gambaran komponen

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

#### 8.2 Keputusan teknologi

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

#### 8.3 Struktur repositori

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

#### 8.4 Aturan API

- Semua endpoint di bawah `/api/v1/`; nama sumber daya bahasa Indonesia (`/api/v1/pesanan`, `/api/v1/pembayaran/{id}/verifikasi`).
- Format galat seragam: `{ "kode": "DP_BELUM_TERVERIFIKASI", "pesan": "Pesanan belum bisa masuk produksi karena DP belum terverifikasi." }`. `kode` untuk program, `pesan` untuk pengguna dalam bahasa Indonesia.
- Perubahan status lewat endpoint tindakan (`POST /api/v1/pesanan/{id}/terbitkan-spk`), bukan dengan mengubah kolom status langsung.
- Permintaan yang mengubah uang wajib membawa header `Idempotency-Key`.
- Pembaruan memakai kolom `versi`; versi yang tidak cocok ditolak dengan galat `DATA_SUDAH_BERUBAH` agar dua orang tidak saling menimpa.
- Dokumen API (OpenAPI) dibuat dari skema Zod dan menjadi acuan klien Android.

---

### 9. Pedoman pengembangan untuk Claude Code

Bagian ini ditujukan untuk Claude Code yang membangun sistem di PC Surya. Aturan di sini melengkapi `CLAUDE.md`; bila bertentangan, `CLAUDE.md` yang berlaku dan selisihnya dicatat di `docs/keputusan-terbuka.md`.

#### 9.1 Persiapan PC (sekali)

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

#### 9.2 Skill per jenis task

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

#### 9.3 Siklus satu sesi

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

#### 9.4 Definisi selesai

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

#### 9.5 Pencegahan error dan bug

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

#### 9.6 Hemat token

1. Satu sesi untuk satu task; `/clear` setelah task di-merge.
2. Baca hanya bagian dokumen yang dirujuk task (setiap task menyebut kode kebutuhan dan bagian PRD).
3. Hasil skill yang sudah tersimpan (sistem desain di `docs/desain/`) dibaca dari berkas, tidak dijalankan ulang.
4. Penelusuran banyak berkas diserahkan ke subagent; konteks utama hanya menerima ringkasan.
5. Jawaban ke Owner ringkas; sebut lokasi berkas, jangan menyalin isinya.
6. Bila percakapan panjang, jalankan `/compact` sebelum melanjutkan.

#### 9.7 Aturan git

- Tidak ada commit langsung ke `main`; cabang `task/TASK-XXX-judul-singkat`.
- Pesan commit bahasa Indonesia, kalimat perintah, menyebut kode task: `TASK-037: Tambah verifikasi pembayaran dua orang`.
- `main` dilindungi: merge hanya lewat pull request dengan GitHub Actions hijau.
- Pull request memakai templat `.github/pull_request_template.md` dan label tahap serta gelombang.
- Merge ke `main` memperbarui staging secara otomatis; produksi hanya dari tag `vX.Y.Z` dengan persetujuan Surya.

---

### 10. Ukuran keberhasilan dan skenario uji (UAT)

#### 10.1 Ukuran keberhasilan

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

#### 10.2 Skenario UAT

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

### 11. Keputusan terbuka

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

### 12. Roadmap dan urutan bangun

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

### Lampiran A. Pemeriksaan sumber wajib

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

### Lampiran B. Istilah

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

---

# 2. Alur pengembangan

Sumber: `docs/alur-pengembangan.md`

## Alur Pengembangan per Fitur

Keputusan Owner, 7 Desember 2026: setiap fitur DAD dibangun dengan urutan **Frontend → Backend → Testing → Deploy**. Deploy masuk **staging dulu**, lalu **produksi setelah Owner menyetujui**.

Dokumen ini wajib dibaca Claude Code bersama `CLAUDE.md` dan dipakai bersama skill Kerja Bertahap.

### 1. Gambaran

```mermaid
flowchart LR
    K[Kontrak API<br/>skema + data contoh] --> FE[1. Frontend<br/>layar dengan data contoh]
    FE --> OK1{Owner setuju<br/>tampilan?}
    OK1 -->|Belum| FE
    OK1 -->|Ya| BE[2. Backend<br/>API + basis data<br/>sambungkan layar]
    BE --> UJ[3. Testing<br/>integrasi, e2e, HP asli, tablet]
    UJ -->|Gagal| BE
    UJ -->|Lulus| ST[4a. Deploy staging<br/>otomatis setelah merge]
    ST --> OK2{Owner dan tim<br/>coba di staging}
    OK2 -->|Ada temuan| FE
    OK2 -->|Disetujui| PR[4b. Deploy produksi<br/>rilis bertag + persetujuan Owner]
```

### 2. Empat tahap

#### Tahap 1. Frontend

Tujuan: Owner melihat dan menyetujui layar **sebelum** server dibuat, sesuai prinsip "Desain Aja Dulu".

1. Tulis atau perbarui **kontrak API** modul itu di `server/src/kontrak/<modul>/`: skema Zod untuk permintaan dan respons, kode galat, serta berkas data contoh JSON yang realistis (tanpa data pelanggan asli).
2. Bangun layar Android dan atau web memakai **data contoh** lewat repositori palsu (`Fake...Repository` di Android, penyedia data contoh di web). Bentuk datanya harus persis sama dengan kontrak.
3. Lengkapi 8 keadaan komponen, aturan tombol kembali, warna, huruf, animasi, dan teks bahasa Indonesia.
4. Tes UI (Compose atau Playwright) dengan data contoh.
5. Pull request diberi label `tahap:frontend` dan **wajib berisi tangkapan layar** HP dan tablet untuk ditinjau Owner.

Selesai bila: Owner menyetujui tampilan di pull request.

#### Tahap 2. Backend

Tujuan: membuat layar yang sudah disetujui bekerja dengan data sungguhan.

1. Migrasi basis data dan aturan bisnis dengan TDD (tes dulu), mengikuti skill DAD Postgres.
2. Endpoint API yang **memenuhi kontrak** tanpa mengubah bentuknya. Bila kontrak harus berubah, ubah kontrak, data contoh, dan layar di pull request yang sama, lalu jelaskan alasannya.
3. **Sambungkan** layar dari data contoh ke API sungguhan. Repositori palsu tetap disimpan untuk tes.
4. Tes kontrak: respons API divalidasi dengan skema kontrak yang sama dengan yang dipakai layar.
5. Pull request diberi label `tahap:backend`.

Selesai bila: semua gerbang kualitas lulus dan layar menampilkan data dari server lokal.

#### Tahap 3. Testing

Tujuan: membuktikan fitur benar dari ujung ke ujung sebelum dilihat tim.

1. Tes alur ujung ke ujung (end-to-end): web dengan Playwright, Android dengan tes UI Compose terhadap server uji.
2. Uji jalur gagal: hak akses tiap peran, validasi, aturan uang dan status.
3. Uji manual di **HP Android asli dan tablet**; catat hasilnya di pull request.
4. Jalankan ulang skenario UAT terkait di `docs/PRD.md` bagian 10.2.
5. Uji regresi: seluruh tes gelombang sebelumnya tetap lulus.

Di akhir setiap gelombang ada **task testing gelombang** (TASK-029, TASK-049, TASK-069, TASK-109) dan UAT penuh di TASK-084.

Selesai bila: semua tes lulus dan tidak ada temuan terbuka berprioritas tinggi.

#### Tahap 4. Deploy

**4a. Staging** (server uji, berisi data contoh, bukan data pelanggan asli)

- Otomatis lewat GitHub Actions setiap kali pull request digabung ke `main`.
- Aplikasi Android versi staging (`app-internal` varian `staging`) menunjuk ke server staging dan dibagikan ke tim sebagai APK uji.
- Tim mencoba fitur; temuan dicatat sebagai issue berlabel `temuan-staging`.

**4b. Produksi** (server yang dipakai sehari-hari)

- Hanya dari **rilis bertag** (misalnya `v0.3.0`) yang dibuat setelah Owner menyetujui hasil staging.
- Memakai GitHub Environment `produksi` dengan **persetujuan wajib dari Surya** sebelum deploy berjalan.
- Sebelum deploy: cadangan basis data otomatis. Setelah deploy: cek `GET /api/v1/kesehatan`; bila gagal, kembali ke rilis sebelumnya.
- Catatan rilis berbahasa Indonesia ditulis di halaman rilis GitHub.

Sampai server staging tersedia (TASK-082, menunggu keputusan D2), tahap deploy dicatat sebagai **"siap deploy"** di daftar task dan dijalankan begitu staging siap.

### 3. Penanda di GitHub

Penanda ini membuat setiap pekerjaan terbaca jelas di GitHub, baik oleh Owner maupun oleh Claude Code di sesi berikutnya.

| Penanda | Nilai |
|---|---|
| Cabang | `task/TASK-XXX-judul-singkat` |
| Label tahap | `tahap:frontend`, `tahap:backend`, `tahap:testing`, `tahap:deploy` |
| Label gelombang | `G0` sampai `G6` |
| Label lain | `menunggu-keputusan`, `temuan-staging`, `perlu-persetujuan-owner` |
| Templat pull request | `.github/pull_request_template.md` (daftar centang per tahap) |
| Environment | `staging` (otomatis), `produksi` (persetujuan Surya) |
| Tag rilis | `vMAJOR.MINOR.PATCH`, contoh `v0.1.0` untuk G1 |

### 4. Aturan untuk Claude Code

1. Sebelum mulai, tentukan **tahap** task dari `docs/TASKS.md` (kolom Tahap di daftar urutan fitur).
2. Jangan membuat backend untuk layar yang belum disetujui Owner.
3. Jangan mengubah kontrak API diam-diam; perubahan kontrak selalu disebut di pull request.
4. Task campuran (frontend dan backend dalam satu task) tetap dikerjakan berurutan di dalam task: kontrak dan layar dulu, lalu server, lalu tes.
5. Jangan pernah deploy ke produksi tanpa rilis bertag dan persetujuan Owner.
6. Staging tidak boleh berisi data pelanggan asli.

---

# 3. Model satu inti, dua jalur

Sumber: `docs/model-dua-jalur.md`

## Model Satu Inti, Dua Jalur

**Versi:** 1.0 (disetujui Owner, 6 Desember 2026)
**Tanggal:** 6 Desember 2026
**Dasar:** analisis desainajadulu.com (beranda, halaman printshop, gerobak, signage) dan dokumen di `docs/bisnis/`.

Printshop dan workshop adalah dua bisnis dengan ritme berbeda, tetapi pelanggannya sering sama. Sistem DAD memakai **satu inti bersama** dan **dua jalur kerja**, sehingga satu pelanggan bisa memesan stiker dan container dalam satu pesanan.

Nama "Desain Aja Dulu" adalah janji sistem ini: pelanggan melihat dan menyetujui desain dulu, baru produksi berjalan.

---

### 1. Perbedaan dua divisi

| Aspek | Printshop | Workshop |
|---|---|---|
| Sifat pesanan | Banyak, nilai kecil, berulang | Sedikit, nilai besar, custom |
| Waktu | Jam sampai beberapa hari | Beberapa minggu |
| Harga | Dari katalog: per PCS, LBR, BUKU, m², dengan MOQ dan kelipatan | Per proyek: ukuran, material, finishing, instalasi |
| Desain | File pelanggan atau desain 2D | Desain 3D dan gambar kerja |
| Sebelum produksi | Cek file siap cetak | Brief ukuran, survei atau foto lokasi, rekomendasi material |
| Produksi | Antrean mesin, umumnya satu tahap | Banyak tahap: rangka, panel, finishing, kelistrikan |
| Pembayaran | DP 50%, atau lunas di depan untuk pesanan kasir | DP lalu termin bertahap sesuai progres |
| Serah terima | Ambil di toko atau ekspedisi | Pengiriman khusus dan instalasi |
| Garansi | Cetak ulang bila cacat produksi | Struktur 6–12 bulan |
| Produk | P01–P12 (`docs/bisnis/02-master-satuan.md`) | W01–W06 (`docs/bisnis/01-katalog-workshop.md`) |

---

### 2. Inti bersama

Dipakai kedua jalur tanpa perbedaan:

- Pelanggan dan riwayatnya (satu pelanggan, satu riwayat lintas divisi)
- Penawaran, persetujuan lewat tautan, dan perubahan order
- Pembayaran, verifikasi, kasir, refund (`docs/alur-pembayaran.md`)
- Tautan status pelanggan dan WhatsApp (`docs/workflow-pelanggan.md`)
- Hak akses, jejak audit, notifikasi, laporan

---

### 3. Jalur Cetak (Printshop)

Tujuan: **cepat dan ringkas**.

| No | Tahap | Keterangan |
|---|---|---|
| 1 | Pilih produk | Dari katalog; varian, satuan, MOQ, kelipatan divalidasi otomatis |
| 2 | Harga | Dihitung otomatis dari daftar harga; produk ukuran custom (banner) dihitung dari luas |
| 3 | File | Unggah file pelanggan atau minta desain ke Bima |
| 4 | Pembayaran | DP 50%, atau lunas di depan untuk pesanan kasir (keputusan E3) |
| 5 | Cek file siap cetak | Ukuran, resolusi, warna, batas potong |
| 6 | Antrean cetak | Diurutkan tenggat; status per mesin bila diperlukan |
| 7 | QC | Checklist cetak: warna, ukuran, jumlah, finishing |
| 8 | Serah terima | Ambil di toko atau ekspedisi dengan nomor resi |

Pesanan langsung di kasir bisa menyelesaikan tahap 1–8 dalam satu kunjungan.

---

### 4. Jalur Proyek (Workshop)

Tujuan: **lengkap, bertahap, dan transparan**.

| No | Tahap | Keterangan |
|---|---|---|
| 1 | Brief | Kebutuhan usaha, ukuran, konsep, anggaran |
| 2 | Lokasi | Foto tampak depan dan ukuran area dari pelanggan, atau survei oleh tim; titik lokasi dari Google Maps |
| 3 | Rekomendasi | Material, dimensi, pencahayaan, estimasi biaya |
| 4 | Desain 3D | Render dan denah; persetujuan lewat tautan; jatah revisi tercatat |
| 5 | Penawaran rinci | Item pekerjaan, material, instalasi, pengiriman, termin, garansi |
| 6 | Pembayaran | DP, lalu termin bertahap sesuai progres; persentase di penawaran |
| 7 | Produksi bertahap | Tahap produksi dengan foto progres di tautan status |
| 8 | QC | Checklist struktur, dimensi, finishing, kelistrikan |
| 9 | Pengiriman dan instalasi | Jadwal, navigasi Google Maps ke lokasi, foto sebelum dan sesudah |
| 10 | Serah terima dan garansi | Tanda tangan pelanggan; masa garansi mulai tercatat |

---

### 5. Pesanan gabungan

Satu pesanan boleh berisi item dari dua jalur, misalnya gerobak + banner + menu + stempel.

| Sisi | Yang terjadi |
|---|---|
| Pelanggan | Satu penawaran, satu tautan status, satu riwayat pembayaran |
| Tim | Pesanan dipecah otomatis menjadi pekerjaan Jalur Cetak dan Jalur Proyek, masing-masing masuk antrean sendiri |
| Status | Tautan pelanggan menampilkan status per item dan status keseluruhan |
| Serah terima | Bisa bertahap (item cetak lebih dulu) atau sekaligus, sesuai pilihan pelanggan |

Model ini yang memungkinkan **Paket Buka Usaha** (`docs/workflow-pelanggan.md` bagian 7): satu identitas desain diwujudkan di semua produk usaha pelanggan.

---

### 6. Celah di situs yang ditutup sistem

Halaman printshop dan workshop di situs belum mencantumkan harga, MOQ, waktu pengerjaan, pembayaran, pengiriman, instalasi, garansi, dan FAQ. Setelah sistem berjalan, data ini diambil dari katalog sistem dan tampil di situs dari satu sumber, sehingga tidak ada lagi angka yang berbeda antarhalaman (lihat bagian B dan C di `docs/keputusan-terbuka.md`).

---

# 4. Workflow tim

Sumber: `docs/workflow-tim.md`

## Workflow Tim Desain Aja Dulu

**Versi:** 1.0 (draf, menunggu persetujuan Owner)
**Dasar:** `docs/bisnis/03-sop-operasional.md`, disesuaikan dengan tim yang ada.
**Tanggal:** 6 Desember 2026

Setiap pesanan punya **satu status** di aplikasi, dan setiap status punya **satu penanggung jawab**. Pertanyaan "pesanan ini sudah sampai mana" dijawab aplikasi, bukan chat.

Bagian yang ditandai **(usulan)** belum diputuskan Owner. Daftarnya ada di bagian 9.

---

### 1. Prinsip kerja

1. **Tidak ada pesanan tanpa catatan.** Pesanan lisan atau lewat chat wajib dicatat di aplikasi sebelum dikerjakan.
2. **Tidak ada produksi tanpa DP 50% terverifikasi.** Bukti transfer dicocokkan dengan mutasi rekening, bukan tangkapan layar.
3. **Uang diterima dan diverifikasi oleh dua orang berbeda.** Ayura menerima dan mencatat, Ananda memverifikasi.
4. **Perubahan setelah disetujui lewat perubahan order resmi**, karena bisa mengubah harga dan jadwal.
5. **Setiap tahap penting punya bukti**: file desain final, foto QC, foto serah terima.
6. **Satu akun untuk satu orang.** Akun bersama tidak diizinkan.

---

### 2. Peran dan tanggung jawab

| Orang | Peran | Tanggung jawab di sistem | Tidak boleh |
|---|---|---|---|
| Surya | Owner, CEO | Menyetujui harga, diskon di atas batas, pembatalan, refund, void; memantau laporan | — (semua tindakan tetap tercatat) |
| Ananda Syafira | Manager | Memverifikasi DP dan pelunasan, mencatat pengeluaran, memantau kinerja tim, menutup pesanan | Mengubah harga katalog tanpa persetujuan Owner |
| Ayura | Admin | Layanan pelanggan, kasir, penawaran, SPK, QC, menjadwalkan serah terima, tindak lanjut pelanggan | Memverifikasi pembayaran yang ia terima sendiri; mengubah harga katalog |
| Bima | Desainer | Desain, revisi, file siap cetak, proses cetak | Mengubah harga atau data pembayaran |
| Bunga | Periklanan | Konten promosi, media sosial, SEO; memantau sumber pelanggan | Mengubah pesanan atau pembayaran |
| Heru | Kepala produksi workshop | Mengatur dan mengerjakan SPK workshop, memperbarui status, foto progres, **QC dan serah terima pesanan workshop**, instalasi | Mengubah harga atau pembayaran |
| Tim workshop | Produksi workshop | Mengerjakan SPK, memperbarui status, mengunggah foto progres, instalasi | Mengubah harga atau pembayaran |

Matriks ini menjadi dasar hak akses aplikasi.

---

### 3. Alur pesanan utama

```mermaid
flowchart TD
    A[1. Inquiry dan brief<br/>Ayura] --> B[2. Penawaran<br/>Ayura]
    B -->|Diskon di atas batas| B2[Persetujuan<br/>Surya]
    B2 --> C
    B --> C[3. Tindak lanjut<br/>Ayura]
    C -->|Pelanggan setuju| D[4. DP 50%<br/>Ayura catat, Ananda verifikasi]
    C -->|Ditolak atau kedaluwarsa| X[Penawaran ditutup]
    D --> E[5. Desain dan revisi<br/>Bima]
    E -->|Pelanggan setuju desain| F[6. SPK dan produksi<br/>Bima atau tim workshop]
    F --> G[7. QC<br/>Ayura]
    G -->|Gagal| F
    G -->|Lulus| H[8. Pelunasan<br/>Ayura tagih, Ananda verifikasi]
    H --> I[9. Serah terima<br/>Ayura atau tim workshop]
    I --> J[10. Tutup pesanan<br/>Ananda]
```

#### Rincian tiap tahap

| No | Tahap | Dikerjakan | Diperiksa | Yang dilakukan di aplikasi | Syarat lanjut |
|---|---|---|---|---|---|
| 1 | Inquiry dan brief | Ayura | — | Catat pelanggan, produk, jumlah, ukuran, bahan, finishing, tenggat, alamat, kebutuhan instalasi, file referensi, sumber pelanggan | Brief lengkap, atau daftar pertanyaan terbuka sudah dikirim |
| 2 | Penawaran | Ayura | Surya, bila diskon di atas batas | Buat penawaran dari katalog; harga custom diperiksa produksi; kirim lewat WhatsApp | Penawaran terkirim |
| 3 | Tindak lanjut | Ayura | — | Pengingat otomatis bila belum dijawab; catat hasil komunikasi | Pelanggan setuju, menolak, atau penawaran kedaluwarsa |
| 4 | DP 50% | Ayura mencatat | Ananda memverifikasi | Buat order dari penawaran; unggah bukti; Ananda cocokkan dengan mutasi rekening | DP terverifikasi |
| 5 | Desain dan revisi | Bima | Pelanggan menyetujui lewat tautan status | Unggah draf; catat setiap revisi dan jumlahnya; simpan file final | Pelanggan menyetujui desain final |
| 6 | SPK dan produksi | Ayura membuat SPK; Bima (cetak) atau Heru dan tim workshop (fabrikasi) mengerjakan | Heru (workshop) | Terbitkan SPK dengan spesifikasi final; perbarui status; catat kendala; unggah foto progres | Produksi selesai |
| 7 | QC | Ayura (printshop); Heru (workshop) | — | Isi checklist QC produk; unggah foto; tandai lulus, perbaiki, atau tolak | Lulus QC; hasil "tolak" diputuskan Manager atau Owner |
| 8 | Pelunasan | Ayura menagih | Ananda memverifikasi | Terbitkan invoice; kirim tautan invoice ke pelanggan | Lunas terverifikasi, atau termin lain yang disetujui |
| 9 | Serah terima | Ayura (printshop, ambil di toko); Heru (workshop, kirim dan instalasi) | Pelanggan | Jadwalkan; periksa jumlah dan kondisi; foto sebelum dan sesudah; tanda terima | Bukti serah terima tersimpan |
| 10 | Tutup pesanan | Ananda | — | Jalankan checklist tutup order SOP | Semua dokumen dan saldo lengkap |

#### Status pesanan

Satu daftar status untuk menggantikan dua versi yang berbeda di SOP dan blueprint (keputusan A1 dan A2):

| Status | Artinya | Warna indikator |
|---|---|---|
| `INQUIRY` | Brief sedang dikumpulkan | Abu-abu |
| `PENAWARAN_TERKIRIM` | Menunggu jawaban pelanggan | Oranye |
| `MENUNGGU_DP` | Pelanggan setuju, DP belum terverifikasi | Oranye |
| `PROSES_DESAIN` | DP terverifikasi, desain dikerjakan | Teal |
| `MENUNGGU_PERSETUJUAN_DESAIN` | Draf dikirim ke pelanggan | Oranye |
| `PRODUKSI` | SPK aktif, sedang dikerjakan | Teal |
| `QC` | Menunggu pemeriksaan | Teal |
| `PERBAIKAN` | Gagal QC, sedang diperbaiki | Merah |
| `MENUNGGU_PELUNASAN` | Lulus QC, belum lunas | Oranye |
| `SIAP_DISERAHKAN` | Lunas, menunggu diambil atau dikirim | Hijau |
| `SELESAI` | Serah terima selesai, pesanan ditutup | Hijau |
| `DIBATALKAN` | Dibatalkan dengan alasan dan persetujuan | Abu-abu |

Kode warna lengkap: `docs/desain/arah-visual.md` bagian 2.

Pesanan yang melewati tenggat diberi tanda **Terlambat** apa pun statusnya.

---

### 4. Alur khusus

#### 4.1 Pesanan langsung di kasir

Untuk produk siap cepat yang bisa dipesan satuan (stempel, ID card instan, sticker per lembar):

1. Ayura mencatat pesanan di kasir.
2. Pelanggan membayar **lunas** di depan.
3. Bima mencetak; Ayura memeriksa hasil.
4. Serah terima langsung; struk dicetak.

Pengecualian dari aturan DP 50% ini sudah disetujui Owner (keputusan E3, 6 Desember 2026).

#### 4.2 Revisi desain

1. Pelanggan meminta revisi lewat tautan status atau WhatsApp; Ayura mencatatnya di aplikasi.
2. Aplikasi menghitung jumlah revisi terhadap batas di penawaran.
3. Revisi di atas batas: Ayura membuat biaya tambahan dan meminta persetujuan pelanggan sebelum Bima mengerjakan.

#### 4.3 Perubahan order setelah disetujui

1. Ayura mencatat permintaan perubahan.
2. Bima atau tim workshop menilai dampaknya pada bahan, biaya, jadwal, dan pekerjaan yang sudah jalan.
3. Ayura membuat penawaran revisi.
4. Pelanggan menyetujui revisi, lalu Surya menyetujui **setiap** perubahan order (N67).
5. Selama belum disetujui dan diterapkan, produksi tetap memakai spesifikasi lama; setelah diterapkan, produksi melanjutkan dengan spesifikasi baru dan kekurangan DP ditagih lewat invoice selisih.

#### 4.4 Komplain dan garansi

1. Ayura mencatat keluhan, nomor pesanan, foto bukti, dan dampaknya.
2. Ayura mengelompokkan penyebab: desain, bahan, produksi, pengiriman, instalasi, atau pemakaian.
3. Ananda menetapkan tindakan; Surya bila perlu biaya atau refund.
4. Perbaikan dikerjakan seperti SPK biasa dan melewati QC.
5. Komplain ditutup dengan bukti penyelesaian.

Garansi hanya sesuai ketentuan tertulis di penawaran atau invoice.

#### 4.5 Pembatalan dan refund

1. Ayura mencatat permintaan dan alasan.
2. Aplikasi menampilkan pekerjaan dan biaya yang sudah keluar.
3. Surya memutuskan besar refund.
4. Ananda memproses dan mencatat refund yang merujuk ke pembayaran asal.
5. Data tidak dihapus; pesanan berstatus `DIBATALKAN`.

---

### 5. Rutinitas harian per orang

#### Surya (Owner)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Ringkasan: omzet kemarin, pesanan baru, pesanan terlambat, piutang |
| Kapan saja | Notifikasi persetujuan: diskon, perubahan harga, pembatalan, refund |
| Mingguan | Laporan penjualan per kategori, penawaran menang dan kalah, keterlambatan |

#### Ananda (Manager)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Cocokkan DP dan pelunasan yang menunggu verifikasi dengan mutasi rekening |
| Siang | Pantau beban kerja Bima dan tim workshop; tindak lanjuti kendala produksi |
| Sore | Catat pengeluaran hari ini; tutup pesanan yang sudah lengkap |
| Mingguan | Rekonsiliasi kas dan rekening; laporan ke Owner |

#### Ayura (Admin)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Buka toko | Daftar tindak lanjut hari ini; pesanan jatuh tempo; siap diambil |
| Sepanjang hari | Layani pelanggan dan kasir; buat penawaran; catat DP; terbitkan SPK |
| Saat produksi selesai | QC dengan checklist dan foto; kirim tagihan pelunasan |
| Sebelum tutup | Pastikan semua pesanan hari ini tercatat dan statusnya benar |

#### Bima (Desainer)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Antrean desain diurutkan tenggat; revisi yang masuk |
| Sepanjang hari | Unggah draf, tandai siap ditinjau pelanggan, kerjakan revisi |
| Setelah desain disetujui | Siapkan file siap cetak; perbarui status produksi cetak |

#### Bunga (Periklanan)

| Waktu | Kegiatan di aplikasi |
|---|---|
| Mingguan | Jumlah pelanggan dan pesanan per sumber (Instagram, TikTok, Google, Facebook, datang langsung) |
| Saat membuat konten | Ambil produk, harga publik, dan portofolio terbaru dari katalog |

#### Tim workshop

| Waktu | Kegiatan di aplikasi |
|---|---|
| Pagi | Daftar SPK hari ini dan urutannya |
| Saat bekerja | Perbarui status, unggah foto progres, catat kendala |
| Saat instalasi | Foto sebelum dan sesudah, tanda terima pelanggan |

---

### 6. Persetujuan (approval)

Batas nominal belum ditentukan (keputusan A5).

| Kegiatan | Pengusul | Pemeriksa | Penyetuju |
|---|---|---|---|
| Diskon di atas batas | Ayura | Ananda | Surya |
| Perubahan harga katalog | Ayura atau Ananda | Ananda | Surya |
| Verifikasi DP dan pelunasan | Ayura | — | Ananda |
| Hasil QC "tolak" | Ayura | Ananda | Surya bila ada biaya |
| Setiap perubahan order (N67) | Ayura | Ananda | Surya |
| Pembatalan dan refund | Ayura | Ananda | Surya |
| Void transaksi | Ayura | Ananda | Surya |

Setiap persetujuan menyimpan pemohon, penyetuju, waktu, keputusan, alasan, dan lampiran.

---

### 7. Notifikasi otomatis

| Kejadian | Dikirim ke |
|---|---|
| Pesanan baru tercatat | Ananda |
| Bukti DP atau pelunasan diunggah | Ananda |
| DP terverifikasi | Ayura, Bima |
| Pelanggan meminta revisi | Bima |
| Pelanggan menyetujui desain | Ayura, tim produksi |
| SPK baru | Bima (cetak) atau Heru dan tim workshop |
| Produksi selesai | Ayura (QC printshop) atau Heru (QC workshop) |
| Gagal QC | Pembuat produk, Ananda |
| Persetujuan dibutuhkan | Surya |
| Penawaran belum dijawab lewat batas waktu | Ayura |
| Pesanan mendekati atau melewati tenggat | Ayura, Ananda |
| Status pesanan berubah | Pelanggan (lewat tautan status atau WhatsApp) |

---

### 8. Yang dilihat pelanggan

| Tahap | Pelanggan melihat |
|---|---|
| Penawaran | Rincian harga, masa berlaku, termin pembayaran |
| Setelah DP | Status pesanan dan perkiraan selesai |
| Desain | Draf desain, tombol setuju atau minta revisi, sisa jatah revisi |
| Produksi sampai siap | Status terkini dan foto progres (untuk workshop) |
| Pelunasan | Invoice online dan sisa tagihan |
| Selesai | Riwayat pesanan, garansi, dan tombol pesan ulang |

---

### 9. Keputusan yang dibutuhkan untuk workflow ini

| No | Hal | Status |
|---|---|---|
| A1, A2 | Menyetujui daftar status pesanan di bagian 3 | **Diputuskan:** disetujui |
| A5 | Batas nominal diskon, refund, dan perubahan order | **Diputuskan:** di atas Rp30.000 |
| E1 | Jumlah dan nama anggota tim workshop; siapa kepala produksi | **Diputuskan:** kepala produksi Heru; anggota lain perlu dikonfirmasi |
| E2 | Pembagian beban Ayura: apakah QC atau serah terima workshop dipegang kepala produksi | **Diputuskan:** dipegang kepala produksi |
| E3 | Pesanan langsung di kasir boleh lunas tanpa alur DP | **Diputuskan:** lunas di depan |
| E4 | Batas jumlah revisi desain per jenis produk | **Diputuskan:** printshop 3 kali; desain 3D 2 kali |
| E5 | Batas waktu tindak lanjut penawaran sebelum pengingat muncul | **Diputuskan:** 1 hari |

---

# 5. Workflow pelanggan

Sumber: `docs/workflow-pelanggan.md`

## Workflow Pelanggan Desain Aja Dulu

**Versi:** 1.0 (draf, menunggu persetujuan Owner)
**Tanggal:** 6 Desember 2026
**Pasangan dokumen:** `docs/workflow-tim.md` (sisi internal)

Pelanggan cukup menyimpan **satu tautan status pesanan**. WhatsApp dipakai untuk momen penting saja, dan setiap pesan disiapkan aplikasi agar tim cukup menekan satu tombol.

Bagian yang ditandai **(usulan)** belum diputuskan Owner. Daftarnya di bagian 9.

---

### 1. Prinsip

1. **Satu tautan, satu sumber kebenaran.** Status, penawaran, desain, invoice, dan foto progres ada di tautan status. Pelanggan tidak perlu bertanya "sudah sampai mana".
2. **Persetujuan lewat tautan sah dan tercatat.** Persetujuan penawaran dan desain menyimpan waktu, nama, nomor WhatsApp, dan versi dokumen yang disetujui.
3. **WhatsApp untuk percakapan, aplikasi untuk catatan.** Kesepakatan di chat dipindahkan ke aplikasi sebelum dikerjakan.
4. **Pelanggan tanpa ponsel pintar tetap terlayani.** Status bisa ditanyakan ke Ayura, dan dokumen bisa dicetak.
5. **Data pelanggan dilindungi** sesuai Undang-Undang Pelindungan Data Pribadi (UU No. 27 Tahun 2022).

---

### 2. Kanal WhatsApp

| Tahap | Cara | Biaya | Kapan |
|---|---|---|---|
| Tahap 1 | Aplikasi WhatsApp Business (0812-3491-5936) + tombol kirim satu ketuk dari aplikasi DAD | Gratis | Sejak MVP |
| Tahap 2 | WhatsApp Business Platform (API) untuk notifikasi otomatis | Berbayar per pesan (tarif Meta untuk Indonesia perlu dicek) | Setelah volume pesanan membutuhkannya |

**Tombol satu ketuk:** aplikasi membuka WhatsApp ke nomor pelanggan dengan teks yang sudah terisi, termasuk tautan. Ayura cukup menekan Kirim.

**Fitur bawaan WhatsApp Business yang dipakai sejak tahap 1:** salam otomatis, pesan di luar jam kerja, balasan cepat, label chat, dan katalog.

**Aturan:** pesan promosi hanya dikirim ke pelanggan yang setuju menerima, dan selalu ada cara berhenti berlangganan.

---

### 3. Perjalanan pelanggan

```mermaid
flowchart TD
    A[Melihat iklan, situs, atau datang langsung] --> B[Menghubungi lewat WhatsApp atau kasir]
    B --> C[Konsultasi dan brief]
    C -->|Workshop| C2[Survei dan pengukuran lokasi]
    C2 --> D
    C --> D[Menerima tautan penawaran]
    D -->|Setuju di tautan| E[Membayar DP]
    D -->|Belum menjawab| D2[Ditindaklanjuti]
    D2 --> D
    E --> F[Menerima tautan status]
    F --> G[Meninjau desain: setuju atau revisi]
    G --> H[Memantau produksi dan foto progres]
    H --> I[Melunasi lewat tautan invoice]
    I --> J[Mengambil, menerima kiriman, atau instalasi]
    J --> K[Testimoni, ulasan, garansi, pesan ulang]
```

#### Rincian setiap momen

| No | Momen | Yang diterima pelanggan | Cara kirim | Tercatat di aplikasi |
|---|---|---|---|---|
| 1 | Klik iklan atau situs | WhatsApp terbuka dengan teks awal berisi kode sumber (misalnya "IG") | Otomatis lewat tautan | Sumber pelanggan |
| 2 | Bertanya | Salam, katalog, dan pertanyaan brief | Balasan cepat WhatsApp Business | Pelanggan baru, brief |
| 3 | Kirim file desain | Tautan unggah file (tanpa kompresi WhatsApp) | Satu ketuk | File asli tersimpan di pesanan |
| 4 | Survei lokasi (workshop) | Jadwal survei dan nama petugas | Satu ketuk | Jadwal, hasil ukur, foto lokasi |
| 5 | Penawaran | Tautan penawaran: rincian, masa berlaku, termin, garansi, tombol **Setuju** | Satu ketuk | Versi penawaran |
| 6 | Belum menjawab | Pesan tindak lanjut | Ayura diingatkan, lalu satu ketuk | Riwayat tindak lanjut |
| 7 | Menolak | Ucapan terima kasih; alasan ditanyakan | Satu ketuk | Alasan kalah (harga, waktu, lainnya) |
| 8 | Setuju | Tautan invoice DP dan rekening resmi | Satu ketuk | Persetujuan sah |
| 9 | DP terverifikasi | Konfirmasi dan **tautan status pesanan** | Satu ketuk | DP terverifikasi |
| 10 | Draf desain | Tombol **Setuju** atau **Minta revisi** dan sisa jatah revisi | Satu ketuk | Versi desain, catatan revisi |
| 11 | Produksi | Status dan foto progres | Pelanggan cek sendiri | Status produksi |
| 12 | Termin proyek besar (usulan) | Tagihan termin sesuai progres | Satu ketuk | Termin dan pembayaran |
| 13 | Siap diserahkan | Tautan invoice pelunasan | Satu ketuk | Invoice |
| 14 | Serah terima | Jadwal ambil, nomor resi, atau jadwal instalasi | Satu ketuk | Bukti serah terima |
| 15 | Selesai | Terima kasih, info garansi, tombol ulasan Google, permintaan testimoni | Satu ketuk | Ulasan, testimoni, izin foto portofolio |
| 16 | Setelah selesai | Pengingat pesan ulang untuk produk habis pakai (nota, stiker, paper cup) | Satu ketuk | Riwayat pesan ulang |

#### Isi tautan status

| Bagian | Isi |
|---|---|
| Ringkasan | Nomor pesanan, produk, jumlah, perkiraan selesai |
| Garis waktu | Tahap sekarang dan tahap yang sudah lewat |
| Desain | Draf, tombol setuju atau revisi, sisa revisi |
| Foto progres | Untuk workshop dan pesanan besar |
| Pembayaran | DP, termin, sisa tagihan, invoice yang bisa diunduh |
| Serah terima | Jadwal, resi, atau bukti instalasi |
| Bantuan | Tombol WhatsApp ke Ayura dan tombol ajukan komplain |

Tautan memakai kode acak yang tidak bisa ditebak, tanpa perlu akun. Data sensitif (alamat lengkap, nomor rekening pelanggan) tidak ditampilkan.

---

### 4. Jenis pelanggan

| Jenis | Ciri | Perlakuan khusus |
|---|---|---|
| Perorangan | Kaos, undangan, stempel | Alur standar |
| UMKM | Gerobak, banner, menu, kemasan | Alur standar; ditawari paket buka usaha (bagian 7) |
| Korporat dan instansi (usulan) | Sekolah, kantor, pemerintah | Penawaran resmi berkop, purchase order (PO) pelanggan, faktur pajak bila diperlukan, kemungkinan pembayaran tempo |
| Pelanggan langsung di kasir | Datang ke toko untuk produk cepat | Alur kasir di `docs/workflow-tim.md` bagian 4.1 |

---

### 5. Celah pada alur sebelumnya dan cara menutupnya

| No | Celah | Akibat bila dibiarkan | Penutup | Tahap |
|---|---|---|---|---|
| 1 | File desain pelanggan dikirim lewat WhatsApp | Gambar terkompresi, hasil cetak buruk | Tautan unggah file asli | MVP |
| 2 | Survei lokasi workshop belum ada di alur pelanggan | Ukuran salah, biaya bengkak | Momen survei dengan jadwal dan foto | MVP |
| 3 | Persetujuan hanya lewat chat | Sengketa "saya tidak setuju desain itu" | Persetujuan di tautan dengan waktu dan versi | MVP |
| 4 | DP 50/50 untuk proyek besar | Arus kas berat untuk container dan fit-out berminggu-minggu | Termin sesuai progres (usulan) | MVP |
| 5 | Alasan penawaran kalah tidak dicatat | Tidak tahu harus memperbaiki harga atau waktu | Catat alasan kalah | MVP |
| 6 | Pengiriman ke luar kota tidak terlacak | Pelanggan bertanya terus | Nomor resi di tautan status | MVP |
| 7 | Komplain lewat chat tercecer | Komplain terlupa | Tombol komplain di tautan status | MVP |
| 8 | Tidak ada ulasan setelah pesanan | Peringkat Google Maps lemah | Permintaan ulasan Google saat pesanan selesai | MVP |
| 9 | Foto hasil kerja tidak jadi portofolio | Bahan promosi Bunga terbatas | Izin foto portofolio dari pelanggan | MVP |
| 10 | Verifikasi DP manual dari mutasi | Beban Ananda dan risiko salah cocok | Pembayaran otomatis (QRIS atau virtual account) lewat payment gateway (usulan) | Lanjutan |
| 11 | Pelanggan lama tidak dihubungi lagi | Pesanan ulang hilang ke pesaing | Pengingat pesan ulang produk habis pakai | Lanjutan |
| 12 | Musim ramai tidak disiapkan | Kapasitas penuh mendadak, peluang lewat | Kampanye musiman ke pelanggan yang setuju menerima promosi | Lanjutan |
| 13 | Tidak ada program rujukan | Pelanggan puas tidak membawa pelanggan baru | Kode rujukan per pelanggan (usulan) | Lanjutan |
| 14 | Janji waktu tidak melihat beban produksi | Keterlambatan berulang | Perkiraan selesai dihitung dari antrean produksi | Lanjutan |
| 15 | Harga produk standar harus selalu ditanyakan | Calon pelanggan pergi sebelum bertanya | Kalkulator harga di situs untuk produk standar | Lanjutan |

---

### 6. Ukuran keberhasilan pelanggan

Target angka ditetapkan Owner setelah data tiga bulan pertama terkumpul.

| Ukuran | Artinya |
|---|---|
| Waktu respons pertama | Selisih waktu pesan pertama pelanggan dan balasan pertama |
| Rasio penawaran menjadi pesanan | Berapa penawaran yang disetujui dan dibayar DP |
| Ketepatan waktu | Pesanan selesai sesuai tanggal yang dijanjikan |
| Jumlah revisi rata-rata | Indikator kualitas brief |
| Komplain per pesanan | Indikator kualitas produksi |
| Ulasan Google | Jumlah dan rata-rata bintang |
| Pelanggan berulang | Pelanggan yang memesan lebih dari sekali |
| Sumber pelanggan | Kanal iklan yang paling banyak menghasilkan pesanan |

---

### 7. Keunggulan yang bisa dibangun (strategi)

Desain Aja Dulu punya **workshop dan printshop dalam satu tempat**. Keunggulan ini jarang dimiliki pesaing dan bisa dijadikan produk:

1. **Paket buka usaha (usulan):** satu penawaran untuk UMKM yang baru membuka usaha, misalnya gerobak atau booth, signage, banner, menu, stempel, nota, kaos seragam, dan kemasan. Satu desain identitas dipakai di semua produk.
2. **Desain dulu, baru bayar produksi:** sesuai nama brand. Pelanggan melihat visual 3D atau mockup sebelum memutuskan; persetujuannya tercatat di tautan.
3. **Transparansi:** status dan foto progres bisa dipantau pelanggan kapan saja.
4. **Bukti sosial lokal:** ulasan Google, portofolio dari pesanan nyata, dan testimoni dikumpulkan otomatis setiap pesanan selesai.

Riset pesaing di Tebing Tinggi belum dilakukan. Langkah ini disarankan sebelum menetapkan harga paket.

---

### 8. Data pelanggan dan privasi

- Data yang disimpan hanya yang dibutuhkan pesanan: nama, nomor WhatsApp, alamat kirim atau pemasangan, dan nama usaha.
- Izin terpisah untuk: menerima promosi, dan memakai foto hasil pesanan sebagai portofolio.
- Pelanggan bisa meminta datanya dihapus; catatan transaksi keuangan tetap disimpan sesuai kewajiban pembukuan.
- Hanya peran yang membutuhkan yang bisa melihat data pelanggan (lihat `docs/workflow-tim.md` bagian 2).

---

### 9. Keputusan yang dibutuhkan

| No | Hal | Status |
|---|---|---|
| F1 | Persetujuan penawaran dan desain lewat tautan | **Diputuskan:** boleh (Owner, 6 Desember 2026) |
| F2 | Termin pembayaran untuk proyek workshop besar | Terbuka |
| F3 | Layanan korporat: penawaran berkop, PO, faktur pajak, pembayaran tempo | Terbuka |
| F4 | Payment gateway (QRIS atau virtual account) dan siapa menanggung biayanya | Terbuka |
| F5 | Paket buka usaha: isi paket dan harga | Terbuka |
| F6 | Program rujukan: bentuk hadiah | Terbuka |
| F7 | Kapan pindah ke WhatsApp Business Platform (API) | Terbuka |
| F8 | Riset pesaing di Tebing Tinggi | Terbuka |

---

# 6. Alur pembayaran

Sumber: `docs/alur-pembayaran.md`

## Alur Pembayaran Pelanggan Desain Aja Dulu

**Versi:** 1.0 (draf, menunggu persetujuan Owner)
**Tanggal:** 6 Desember 2026
**Terkait:** `docs/workflow-tim.md`, `docs/workflow-pelanggan.md`, `docs/bisnis/03-sop-operasional.md`

Setiap rupiah yang masuk dan keluar **tercatat, diverifikasi orang kedua, dan terhubung ke satu invoice**. Tidak ada uang yang diterima di luar sistem, dan tidak ada catatan yang dihapus.

Bagian bertanda **(usulan)** dan angka yang belum ada menunggu keputusan Owner (bagian 10).

---

### 1. Aturan dasar

1. **Hanya rekening dan dompet digital resmi atas nama usaha.** Nomornya tercetak di invoice dan tautan status. Pembayaran ke rekening pribadi karyawan tidak diakui.
2. **Bukti transfer bukan bukti dana masuk.** Pembayaran baru sah setelah Ananda mencocokkan dengan mutasi rekening atau setoran kas.
3. **Penerima dan pemverifikasi berbeda orang.** Ayura mencatat, Ananda memverifikasi. Pembayaran yang diterima Ananda sendiri diverifikasi Surya.
4. **Setiap pembayaran terhubung ke invoice.** Uang tanpa invoice dicatat sebagai **dana belum teridentifikasi** sampai dicocokkan.
5. **Invoice yang sudah terbit tidak diedit.** Koreksi lewat void (dengan persetujuan) lalu invoice baru, atau lewat nota kredit.
6. **Pembayaran tidak dihapus.** Kesalahan dikoreksi dengan transaksi pembalik yang merujuk ke transaksi asal.
7. **Uang disimpan sebagai bilangan bulat rupiah.** Tidak ada pecahan sen.
8. **Barang tidak diserahkan sebelum lunas**, kecuali termin tempo yang disetujui Owner.

---

### 2. Metode pembayaran

| Metode | Status | Cara verifikasi |
|---|---|---|
| Transfer bank ke rekening usaha | Sejak MVP | Ananda mencocokkan nominal, tanggal, dan nama pengirim dengan mutasi |
| E-wallet ke akun usaha | Sejak MVP | Ananda mencocokkan dengan riwayat transaksi akun usaha |
| Tunai di kasir | Sejak MVP | Ayura mencatat; Ananda memverifikasi saat tutup kasir harian |
| QRIS (diputuskan Owner) | Sejak MVP | QRIS statis atas nama usaha diverifikasi dari mutasi seperti transfer; QRIS dinamis atau virtual account lewat payment gateway di tahap lanjutan |

Daftar rekening dan akun resmi ditetapkan Owner (keputusan G1).

---

### 3. Dokumen pembayaran

| Dokumen | Kapan terbit | Isi wajib |
|---|---|---|
| Penawaran | Sebelum pesanan | Harga, termin, masa berlaku, ketentuan pembatalan dan garansi |
| Invoice DP | Saat pelanggan setuju | Nomor invoice, nomor pesanan, nominal DP, rekening resmi, batas waktu bayar |
| Invoice termin | Saat tahap progres tercapai | Tahap yang tercapai, nominal termin, sisa |
| Invoice pelunasan | Saat lulus QC | Total, pembayaran sebelumnya, sisa tagihan |
| Kuitansi atau struk | Setiap pembayaran terverifikasi | Nominal, metode, tanggal, sisa tagihan |
| Nota kredit | Bila ada koreksi turun atau refund | Rujukan invoice asal, alasan, persetujuan |

- Nomor invoice berurutan, otomatis, dan tidak bisa dipakai ulang.
- Invoice dan kuitansi bisa diunduh dari tautan status.

---

### 4. Alur utama

```mermaid
flowchart TD
    A[Pelanggan menyetujui penawaran] --> B[Invoice DP terbit otomatis]
    B --> C[Pelanggan membayar]
    C --> D[Ayura mencatat dan mengunggah bukti]
    D --> E{Ananda mencocokkan mutasi}
    E -->|Cocok| F[DP terverifikasi, kuitansi terkirim]
    E -->|Tidak ditemukan| G[Ditolak, pelanggan dihubungi]
    G --> C
    F --> H[Produksi berjalan]
    H --> I[Lulus QC, invoice pelunasan terbit]
    I --> J[Pelanggan melunasi, dicocokkan Ananda]
    J --> K[Lunas, barang boleh diserahkan]
```

#### Langkah demi langkah

| No | Langkah | Pelaku | Aturan sistem |
|---|---|---|---|
| 1 | Penawaran disetujui di tautan | Pelanggan | Versi penawaran terkunci; harga di invoice diambil dari versi itu |
| 2 | Invoice DP terbit | Sistem | Nominal DP dihitung dari persentase yang berlaku (saat ini 50%) |
| 3 | Pelanggan membayar | Pelanggan | Disarankan menulis nomor pesanan di berita transfer |
| 4 | Pembayaran dicatat | Ayura | Status pembayaran `MENUNGGU_VERIFIKASI`; bukti diunggah |
| 5 | Verifikasi | Ananda | Dicocokkan dengan mutasi; status `TERVERIFIKASI` atau `DITOLAK` dengan alasan |
| 6 | Kuitansi terkirim | Sistem, Ayura satu ketuk | Pesanan naik ke `PROSES_DESAIN` |
| 7 | Invoice pelunasan | Sistem setelah lulus QC | Sisa = total − semua pembayaran terverifikasi |
| 8 | Pelunasan diverifikasi | Ananda | Pesanan naik ke `SIAP_DISERAHKAN` |
| 9 | Serah terima | Ayura atau tim workshop | Tombol serah terima terkunci bila saldo belum nol |

#### Status pembayaran dan invoice

| Objek | Status |
|---|---|
| Pembayaran | `MENUNGGU_VERIFIKASI` → `TERVERIFIKASI` atau `DITOLAK`; koreksi lewat `DIBALIK` |
| Invoice | `DRAF` → `TERBIT` → `SEBAGIAN_DIBAYAR` → `LUNAS`; atau `VOID` dengan persetujuan |

---

### 5. Kasir tunai

1. Ayura membuka kasir di awal hari dengan saldo awal (modal kembalian) yang dihitung.
2. Setiap pembayaran tunai dicatat dan struk dicetak; tidak ada uang tunai tanpa struk.
3. Saat tutup, Ayura menghitung uang fisik; sistem menampilkan jumlah seharusnya.
4. Ananda memverifikasi hasil hitung. Selisih dicatat dengan alasan, tidak dihapus.
5. Uang tunai disetor ke rekening usaha sesuai jadwal; setoran dicatat dan dicocokkan dengan mutasi.

Pengeluaran kecil dari laci kasir tidak diizinkan tanpa pencatatan pengeluaran dan persetujuan (keputusan G6).

---

### 6. Kasus khusus

| No | Kasus | Penanganan |
|---|---|---|
| 1 | Bukti transfer palsu atau diedit | Tidak pernah lolos: verifikasi hanya dari mutasi rekening |
| 2 | Pelanggan transfer ke rekening pribadi karyawan | Tidak diakui; Ananda menindaklanjuti dan melapor ke Owner. Invoice dan tautan hanya memuat rekening resmi |
| 3 | Bayar kurang | Dicatat sesuai nominal; invoice `SEBAGIAN_DIBAYAR`; sisa ditagih. DP kurang dari ketentuan tidak membuka produksi kecuali disetujui Owner |
| 4 | Bayar lebih | Kelebihan menjadi **saldo pelanggan** untuk pesanan berikutnya atau dikembalikan, sesuai pilihan pelanggan |
| 5 | Bayar dua kali | Pembayaran kedua dicocokkan; diperlakukan sebagai kelebihan bayar |
| 6 | Satu transfer untuk beberapa pesanan | Satu pembayaran dialokasikan ke beberapa invoice; total alokasi tidak boleh melebihi nominal |
| 7 | Transfer tanpa keterangan | Masuk **dana belum teridentifikasi**; dicocokkan dengan pesanan terbuka; dilaporkan bila lewat batas waktu |
| 8 | Nama pengirim berbeda dari pelanggan | Diterima bila nominal dan waktu cocok; nama pengirim dicatat |
| 9 | Harga berubah setelah DP (perubahan order) | Penawaran revisi disetujui pelanggan; invoice lama tetap, selisih ditagih lewat invoice baru atau dikurangi lewat nota kredit |
| 10 | Diskon | Diberikan di penawaran, bukan di kasir; di atas batas perlu persetujuan Surya |
| 11 | Salah catat oleh karyawan | Transaksi pembalik dengan alasan; catatan asal tetap terlihat di jejak audit |
| 12 | Pelanggan membatalkan setelah DP | **DP tidak dikembalikan** (keputusan G2). Ketentuan ini wajib tercetak di penawaran dan invoice DP. Pembayaran di atas DP mengikuti bagian 7 |
| 13 | Produk gagal karena kesalahan DAD | Produksi ulang tanpa biaya, atau refund sesuai keputusan Owner |
| 14 | Barang siap tetapi tidak dilunasi | Pengingat bertahap; setelah batas waktu, Ananda dan Surya menentukan tindakan (keputusan G3) |
| 15 | Barang lunas tetapi tidak diambil | Pengingat; ketentuan penyimpanan mengikuti keputusan G3 |
| 16 | Pelanggan korporat minta tempo (usulan) | Hanya untuk pelanggan dengan batas kredit yang disetujui Owner; barang boleh diserahkan sebelum lunas; piutang dipantau umur tagihannya |
| 17 | Proyek workshop besar | Termin bertahap sesuai progres (keputusan F2); persentase ditetapkan di penawaran; setiap termin punya syarat tahap dan foto bukti |
| 18 | Invoice terbit dengan kesalahan | Void dengan persetujuan Surya lalu invoice baru; nomor lama tetap tercatat sebagai void |
| 19 | Pembayaran diterima tapi pesanan belum ada | Pesanan dibuat dulu, lalu pembayaran dialokasikan; tidak ada uang tanpa pesanan |
| 20 | Pajak | Mengikuti status perpajakan usaha (keputusan G4); faktur pajak hanya bila usaha berstatus PKP |

---

### 7. Refund

1. Ayura mencatat permintaan refund, alasan, dan pesanan asal.
2. Sistem menampilkan total dibayar, biaya yang sudah keluar, dan usulan nominal refund.
3. Surya menyetujui nominal.
4. Ananda mentransfer ke rekening atas nama pelanggan dan mengunggah bukti.
5. Sistem mencatat refund yang merujuk ke pembayaran asal; invoice dan pesanan diperbarui.

Refund tunai dari laci kasir tidak diizinkan.

---

### 8. Kontrol anti-kecurangan

| Risiko | Kontrol |
|---|---|
| Uang diterima tanpa dicatat | Struk wajib untuk tunai; rekonsiliasi harian kas dan mingguan rekening; pelanggan diminta memeriksa kuitansi di tautan |
| Karyawan memverifikasi uangnya sendiri | Sistem menolak verifikasi oleh pencatat yang sama |
| Diskon diam-diam | Diskon hanya lewat penawaran; di atas batas butuh persetujuan; laporan diskon mingguan untuk Surya |
| Penghapusan transaksi | Tidak ada tombol hapus; hanya pembalikan dengan alasan |
| Barang keluar tanpa bayar | Serah terima terkunci sampai saldo nol, kecuali tempo yang disetujui |
| Perubahan harga katalog | Hanya dengan persetujuan Surya; harga lama tersimpan di riwayat |

Semua tindakan di atas masuk jejak audit: siapa, kapan, apa, sebelum dan sesudah, serta alasan.

---

### 9. Laporan pembayaran

| Laporan | Untuk | Frekuensi |
|---|---|---|
| Pembayaran menunggu verifikasi | Ananda | Setiap saat |
| Tutup kasir dan selisih | Ananda | Harian |
| Dana belum teridentifikasi | Ananda | Harian |
| Piutang per umur tagihan | Ananda, Surya | Mingguan |
| Diskon, void, dan refund | Surya | Mingguan |
| Penerimaan per metode pembayaran | Ananda, Surya | Bulanan |

---

### 10. Keputusan yang dibutuhkan

| No | Hal | Status |
|---|---|---|
| G1 | Daftar rekening bank dan e-wallet resmi atas nama usaha | Sebagian: metode transfer, e-wallet, tunai, QRIS diputuskan; nama akun belum |
| G2 | Ketentuan pembatalan: berapa bagian DP yang dikembalikan menurut tahap pekerjaan | **Diputuskan:** DP tidak dikembalikan |
| G3 | Batas waktu barang siap belum dilunasi, dan barang lunas belum diambil | Terbuka |
| G4 | Status perpajakan usaha (PKP atau bukan) dan perlakuan pajak di invoice | Terbuka |
| G5 | Batas kredit dan lama tempo untuk pelanggan korporat | Terbuka (terkait F3) |
| G6 | Pengeluaran kecil dari kas: boleh atau tidak, dan batasnya | Terbuka |
| G7 | Jadwal setor tunai ke rekening | Terbuka |
| G8 | Pengecualian DP untuk pesanan kecil di kasir (lunas di depan) | **Diputuskan:** lunas di depan |

---

# 7. Kanal digital

Sumber: `docs/kanal-digital.md`

## Kanal Digital: Google Maps dan Seluruh Media Sosial

**Versi:** 1.0 (permintaan Owner, 6 Desember 2026)
**Pemilik kanal:** Bunga (periklanan, media sosial, SEO), dengan persetujuan Surya.

Google Maps dan semua media sosial DAD **wajib ada** di setiap permukaan sistem: situs, tautan status pelanggan, aplikasi member, dokumen penawaran dan invoice, serta aplikasi internal.

---

### 1. Daftar kanal resmi

Diambil dari situs desainajadulu.com, 6 Desember 2026. Perlu dikonfirmasi Owner (keputusan J1).

| Kanal | Alamat |
|---|---|
| WhatsApp | 0812-3491-5936 (wa.me/6281234915936) |
| Google Maps | goo.gl/maps/xfe6G7URBT4vQNRB8 |
| Instagram | instagram.com/disainaja_dulu |
| TikTok | tiktok.com/@disainajadulu |
| Facebook | facebook.com/desainajadulu |
| YouTube | youtube.com/@disainajadulu196 |
| Situs | desainajadulu.com |
| Tokopedia | tokopedia.com/disainajadulu |
| Email | disainajadulu@gmail.com |

Daftar ini disimpan **satu kali di sistem** (pengaturan kanal) dan dipakai di semua tempat. Bila alamat berubah, cukup diubah sekali.

---

### 2. Di mana kanal muncul

| Tempat | Google Maps | Media sosial | WhatsApp |
|---|---|---|---|
| Situs publik | Peta lokasi dan tombol petunjuk arah | Ikon semua kanal, galeri dari portofolio | Tombol chat dengan kode sumber |
| Tautan status pelanggan | Lokasi toko untuk ambil pesanan | Ikon semua kanal | Tombol bantuan |
| Aplikasi member | Lokasi dan jam buka | Ikon semua kanal | Tombol chat |
| Penawaran, invoice, kuitansi, struk | Alamat dan kode QR ke Google Maps | Nama akun media sosial | Nomor WhatsApp |
| Pesanan selesai | Tombol beri ulasan di Google | Ajakan mengikuti akun dan menandai DAD | — |
| Aplikasi internal (workshop) | Titik lokasi pelanggan dan navigasi ke lokasi survei atau instalasi | — | Tombol satu ketuk |

---

### 3. Google Maps dan Profil Bisnis Google

#### Tahap MVP (tanpa biaya tambahan)

1. **Tautan lokasi toko** di semua dokumen dan halaman.
2. **Titik lokasi pelanggan:** pelanggan mengirim lokasi dari WhatsApp atau Google Maps; tautannya disimpan di pesanan workshop.
3. **Navigasi tim:** tombol "Buka di Google Maps" dari detail pesanan untuk survei, pengiriman, dan instalasi.
4. **Permintaan ulasan:** tautan langsung ke formulir ulasan Google dikirim saat pesanan selesai.
5. **Profil Bisnis Google dirawat Bunga:** jam buka, foto, produk, dan balasan ulasan; datanya sama dengan sistem.

#### Tahap lanjutan

- Peta tertanam di situs dan aplikasi, serta pencarian alamat otomatis lewat Google Maps Platform. Sebagian layanan ini berbayar sesuai pemakaian; biayanya dicek sebelum diaktifkan (keputusan J3).
- Laporan jumlah ulasan dan rata-rata bintang di ringkasan Owner.

---

### 4. Media sosial

#### Tahap MVP

1. **Tautan semua kanal** di situs, tautan status, aplikasi member, dan dokumen.
2. **Sumber pelanggan:** setiap kanal punya tautan WhatsApp dengan kode sumber sendiri (misalnya IG, TT, FB, YT, GMAPS), sehingga pelanggan baru otomatis tercatat asalnya.
3. **Izin portofolio:** foto hasil pesanan yang pelanggannya setuju masuk ke galeri portofolio, siap dipakai Bunga untuk konten.
4. **Laporan untuk Bunga dan Surya:** jumlah pelanggan, pesanan, dan omzet per kanal.

#### Tahap lanjutan

- **Kalender konten:** rencana posting per kanal dan statusnya.
- **Kampanye dan biaya iklan:** anggaran, kanal, periode, dan hasil pesanan.
- **Posting otomatis** ke kanal yang menyediakan akses resmi untuk akun bisnis; kelayakan dan syarat tiap kanal diperiksa dulu (keputusan J4).

---

### 5. Aturan

- Hanya akun resmi atas nama DAD yang dicantumkan.
- Foto pesanan pelanggan hanya diunggah ke media sosial dengan izin pelanggan.
- Promosi lewat WhatsApp hanya ke pelanggan yang setuju menerimanya.
- Ulasan dan testimoni tidak dibuat-buat; hanya dari pelanggan nyata.
- Data kanal di Profil Bisnis Google, situs, dan sistem harus sama: alamat, jam buka, nomor telepon.

---

### 6. Keputusan yang dibutuhkan

| No | Hal | Status |
|---|---|---|
| J1 | Mengonfirmasi daftar kanal resmi dan menambah yang belum ada (misalnya Shopee, LinkedIn) | Terbuka |
| J2 | Akses Profil Bisnis Google: siapa pemilik dan pengelolanya | Terbuka |
| J3 | Memakai layanan berbayar Google Maps Platform di tahap lanjutan | Terbuka |
| J4 | Posting otomatis ke media sosial di tahap lanjutan | Terbuka |

---

# 8. Fitur tambahan

Sumber: `docs/fitur-tambahan.md`

## Fitur Tambahan: Kepatuhan SOP, Absensi, Penggajian, dan Lainnya

**Versi:** 1.0 (disetujui Owner, 6 Desember 2026)
**Prinsip:** sistem membuat mengikuti SOP menjadi cara kerja termudah, bukan sekadar alat mengawasi.

---

### 1. Pembagian tahap

| Tahap | Fitur |
|---|---|
| **MVP** | Absensi dasar, checklist buka dan tutup toko, cadangan data harian, keamanan akun, kalkulator harga otomatis |
| **Bulan kedua** | Kalender kapasitas produksi, arsip desain pelanggan, stok bahan kritis, pengeluaran dan kas kecil, survei kepuasan, penggajian (setelah aturan diriset) |
| **Lanjutan** | Pencatat waktu per SPK, kinerja karyawan, pustaka SOP dan kuis, pengingat garansi dan perawatan, jadwal servis mesin, laba per pesanan, kesiapan banyak cabang |

---

### 2. Absensi

#### MVP

- Absen masuk dan pulang dari aplikasi dengan swafoto dan lokasi; sah hanya di area toko atau workshop.
- Absen di lokasi proyek untuk Heru dan tim saat survei atau instalasi, terhubung ke SPK.
- Pengajuan izin, sakit, dan cuti dari HP; disetujui Ananda.
- Rekap bulanan kehadiran, keterlambatan, dan lembur; bisa diekspor.

#### Aturan privasi

- Lokasi hanya diambil saat absen, tidak dilacak terus-menerus.
- Karyawan diberi tahu tertulis data apa yang dicatat dan untuk apa (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi).
- Swafoto dan lokasi hanya bisa dilihat Ananda dan Surya.

Jam kerja, toleransi terlambat, dan lembur menunggu keputusan L2.

---

### 3. Checklist SOP harian (MVP)

| Checklist | Pelaksana | Isi |
|---|---|---|
| Buka toko | Ayura | Hitung modal kasir, cek printer struk, cek pesanan jatuh tempo hari ini |
| Tutup toko | Ayura, diverifikasi Ananda | Tutup kasir, semua pesanan hari ini tercatat, status benar |
| Workshop harian | Heru | Cek alat dan mesin, kebersihan, keselamatan kerja |

Butir checklist bisa wajib foto. Checklist yang belum selesai muncul sebagai pengingat ke pelaksana dan Ananda.

---

### 4. SOP tertanam di aplikasi

Sudah dirancang di dokumen lain dan berlaku sejak MVP:

- Produksi terkunci sebelum DP terverifikasi (`docs/alur-pembayaran.md`).
- QC wajib checklist dan foto (`docs/workflow-tim.md`).
- Serah terima terkunci sebelum lunas.
- Persetujuan Owner untuk diskon, refund, dan perubahan harga di atas Rp30.000.

---

### 5. Pelindung usaha (MVP)

| Fitur | Isi |
|---|---|
| Cadangan data harian | Otomatis, disimpan terpisah dari server, pemulihan diuji berkala |
| Keamanan akun | Login PIN atau sidik jari; akun bisa diblokir jarak jauh; verifikasi dua langkah untuk Surya dan Ananda |
| Kalkulator harga | Harga dihitung dari katalog: luas untuk banner, lembar untuk stiker, jumlah dan MOQ untuk produk lain |

---

### 6. Penggajian (bulan kedua, menunggu riset dan keputusan)

Permintaan Owner:

- Karyawan bisa melihat gajinya sendiri di aplikasi.
- Slip gaji bisa diekspor ke PDF.
- Gaji dihitung sesuai absensi.
- Status karyawan bisa diisi: **training** atau **tetap**.

Aturan awal:

- Karyawan hanya bisa melihat slip miliknya sendiri; Ananda dan Surya melihat semua.
- Data gaji termasuk data pribadi yang dilindungi; akses dicatat di jejak audit.
- Slip yang sudah diterbitkan tidak diedit; koreksi lewat slip koreksi.

Sebelum dirancang rinci, perlu riset aturan ketenagakerjaan dan pajak yang berlaku (upah minimum Kota Tebing Tinggi, ketentuan masa percobaan, BPJS, PPh 21) dan keputusan L1–L3.

---

### 7. Saran lain

| Fitur | Manfaat | Tahap |
|---|---|---|
| Kalender kapasitas produksi | Tanggal janji ke pelanggan realistis | Bulan kedua |
| Arsip desain pelanggan | Pesanan ulang tanpa desain dari awal | Bulan kedua |
| Stok bahan kritis | Peringatan bahan utama hampir habis | Bulan kedua |
| Pengeluaran dan kas kecil | Dasar laporan laba rugi sederhana | Bulan kedua |
| Survei kepuasan pelanggan | Tahu apa yang perlu diperbaiki | Bulan kedua |
| Pencatat waktu per SPK | Jam kerja per produk, dasar HPP | Lanjutan |
| Kinerja karyawan | Penilaian adil dari data kerja | Lanjutan |
| Pustaka SOP dan kuis | Pelatihan dan karyawan baru | Lanjutan |
| Pengingat garansi dan perawatan | Pesanan berulang dari pelanggan lama | Lanjutan |
| Jadwal servis mesin dan alat | Mesin tidak rusak saat ramai | Lanjutan |
| Laba per pesanan | Tahu produk paling menguntungkan | Lanjutan |
| Kesiapan banyak cabang | Cabang baru tanpa bangun ulang | Lanjutan |

---

# 9. Penggajian

Sumber: `docs/penggajian.md`

## Penggajian dan Absensi: Riset Aturan dan Rancangan Fitur

**Versi:** 1.0 (draf, menunggu keputusan Owner)
**Tanggal riset:** 6 Desember 2026
**Penting:** dokumen ini bukan nasihat hukum atau pajak. Angka dan aturan wajib dikonfirmasi ke Disnaker Kota Tebing Tinggi, BPJS, dan konsultan pajak sebelum penggajian pertama dijalankan.

---

### 1. Keputusan Owner (6 Desember 2026)

| Hal | Keputusan |
|---|---|
| Cara hitung | Semua karyawan dibayar harian sesuai jumlah hadir |
| Status karyawan | Training dan tetap |
| Komponen | Upah harian, lembur, potongan telat atau tidak hadir |
| BPJS dan PPh 21 | Tidak dipilih |
| Hari dan jam kerja | Senin–Sabtu, 08.00–18.00; Minggu libur |
| Toleransi terlambat | Tidak ada |
| Fitur | Karyawan melihat gajinya sendiri dan mengekspor slip PDF |

---

### 2. Aturan yang berlaku (ringkas)

#### 2.1 Undang-undang baru

UU No. 27 Tahun 2026 tentang Pelindungan Ketenagakerjaan berlaku sejak 28 Oktober 2026 dan mencabut UU 13/2003 serta klaster ketenagakerjaan UU Cipta Kerja. Peraturan pelaksana lama (antara lain PP 35/2021 dan PP 36/2021) tetap berlaku sepanjang tidak bertentangan. Aturan pelaksana baru harus terbit paling lambat 28 Oktober 2027.

**Akibat untuk aplikasi:** tarif, rumus, dan batas **tidak boleh ditulis mati di kode**. Semuanya menjadi pengaturan yang bisa diubah Owner bila aturan berubah.

#### 2.2 Tabel aturan

| Hal | Aturan | Sumber |
|---|---|---|
| Upah minimum Kota Tebing Tinggi 2026 | Rp3.229.957,70 per bulan | Keputusan Gubernur Sumut (dilaporkan detikSumut, 26 Des 2025) |
| Upah harian | Untuk 6 hari kerja: upah sebulan dibagi 25. Pada UMK = sekitar Rp129.198 per hari | PP 36/2021 |
| Larangan di bawah minimum | Pengusaha dilarang membayar di bawah upah minimum | UU 27/2026 Pasal 140 |
| Usaha mikro dan kecil | Boleh menyepakati upah paling sedikit 50% upah minimum | UU 27/2026 Pasal 144 (menurut ringkasan firma hukum; perlu dicek teks resmi dan syaratnya) |
| Waktu kerja normal | 7 jam sehari dan 40 jam seminggu untuk 6 hari kerja | PP 35/2021; batas 40 jam tetap di UU 27/2026 |
| Lembur | Maksimal 4 jam sehari dan 18 jam seminggu, dengan persetujuan pekerja | PP 35/2021 Pasal 26; UU 27/2026 |
| Upah lembur hari kerja | Upah sejam = 1/173 upah sebulan; jam pertama 1,5×, jam berikutnya 2× | PP 35/2021 Pasal 31 |
| Pekerja harian | Hanya untuk bekerja kurang dari 21 hari sebulan; bila 21 hari atau lebih selama 3 bulan berturut-turut, demi hukum menjadi karyawan tetap (PKWTT) | PP 35/2021 Pasal 10 |
| Masa percobaan (training) | Hanya untuk karyawan tetap (PKWTT), paling lama 3 bulan, dicantumkan di perjanjian kerja, upah tidak boleh di bawah minimum | UU 27/2026 Pasal 92 ayat (1); UU 13/2003 Pasal 60 (lama) |
| Potongan telat | Boleh sebagai denda bila diatur tegas di perjanjian kerja atau peraturan perusahaan; total semua potongan paling banyak 50% dari setiap pembayaran upah | PP 36/2021 Pasal 59, 63, 65 |
| BPJS usaha kecil | Pekerja usaha mikro dan kecil diikutkan sekurang-kurangnya jaminan kesehatan, JKK, JHT, dan JKM | Permenaker (BN 2021 No. 300) |
| PPh 21 pegawai harian | Penghasilan sampai Rp450.000 per hari: tarif 0%; di atas itu sampai Rp2.500.000: 0,5% | PP 58/2023, PMK 168/2023 |
| Data gaji, swafoto, lokasi | Data pribadi; wajib pemberitahuan dan pengamanan | UU 27/2022 (PDP) |

---

### 3. Risiko dari keputusan saat ini

| No | Keputusan | Risiko | Saran yang aman |
|---|---|---|---|
| R1 | Jam 08.00–18.00, 6 hari | Dengan istirahat 1 jam, kerja efektif 9 jam sehari, **2 jam di atas jam normal setiap hari**. Itu lembur wajib dibayar dan perlu persetujuan. Pada UMK, kira-kira Rp65.346 per orang per hari, atau sekitar **Rp1,63 juta per orang per bulan** | Pilih salah satu: (a) jam kerja 7 jam efektif, misalnya 08.00–16.00 dengan istirahat 1 jam; (b) sistem shift; atau (c) tetap 08.00–18.00 dan lembur 2 jam dibayar serta disetujui tertulis |
| R2 | Semua karyawan harian | Karyawan yang masuk 6 hari seminggu bekerja sekitar 25 hari sebulan. Setelah 3 bulan, statusnya **otomatis karyawan tetap** menurut hukum, apa pun sebutannya di aplikasi | Karyawan rutin dicatat sebagai karyawan tetap dengan upah bulanan; ketidakhadiran tanpa izin tidak dibayar sesuai perjanjian. Status harian hanya untuk pekerja lepas yang benar-benar kurang dari 21 hari sebulan |
| R3 | Status training | Masa percobaan hanya untuk karyawan tetap, paling lama 3 bulan, dan upah tetap minimal UMK | Aplikasi mengisi tanggal akhir training otomatis paling lama 3 bulan dan memberi peringatan bila upah di bawah batas |
| R4 | Tanpa BPJS | Usaha kecil tetap wajib mendaftarkan pekerja ke jaminan kesehatan, JKK, JHT, dan JKM | Aplikasi menyediakan komponen BPJS; nilainya diisi setelah pendaftaran |
| R5 | Tanpa PPh 21 | Pada upah sekitar UMK, pajak umumnya 0%, tetapi tetap perlu dihitung dan dicatat | Aplikasi menghitung otomatis; hasil Rp0 tetap tercatat; konfirmasi ke konsultan pajak |
| R6 | Potongan telat tanpa toleransi | Sah hanya bila tertulis di perjanjian kerja atau peraturan perusahaan; total potongan maksimal 50% | Owner menyusun peraturan perusahaan tertulis; aplikasi menolak potongan yang melebihi 50% |
| R7 | Upah harian di bawah minimum | Dilarang, kecuali memenuhi pengecualian usaha mikro dan kecil yang disepakati | Aplikasi memberi peringatan bila upah di bawah UMK; pengecualian hanya bila ada kesepakatan tertulis yang diunggah |

---

### 4. Rancangan fitur penggajian

#### 4.1 Data karyawan

| Field | Keterangan |
|---|---|
| Nama, peran, kontak | Dari data pengguna |
| Jenis hubungan kerja | Tetap (PKWTT), kontrak (PKWT), harian lepas |
| Status | Training (masa percobaan) atau tetap |
| Tanggal mulai, tanggal akhir training | Akhir training otomatis paling lama 3 bulan |
| Dasar upah | Bulanan atau harian |
| Nilai upah | Bilangan bulat rupiah; peringatan bila di bawah UMK |
| Dokumen | Perjanjian kerja, kesepakatan upah (bila ada) |
| Kepesertaan BPJS | Nomor dan program yang diikuti |

#### 4.2 Pengaturan (diubah Owner, tidak ditulis mati)

- UMK berlaku dan tanggal berlakunya
- Hari dan jam kerja, waktu istirahat, toleransi terlambat
- Pembagi upah harian (25 atau 21) dan pembagi upah sejam (173)
- Tarif lembur, batas lembur harian dan mingguan
- Aturan potongan telat dan tidak hadir (dari peraturan perusahaan)
- Batas total potongan (50%)
- Komponen BPJS dan PPh 21

#### 4.3 Rumus

```text
Upah periode (harian)  = upah harian × hari hadir sah
Upah periode (bulanan) = upah bulanan − (upah harian × hari tidak hadir tanpa izin)
Upah sejam             = upah sebulan ÷ 173
Lembur hari kerja      = upah sejam × (1,5 untuk jam pertama + 2 untuk tiap jam berikutnya)
Potongan telat         = sesuai peraturan perusahaan
Total potongan         ≤ 50% dari upah yang dibayarkan
Gaji bersih            = upah periode + lembur − potongan − iuran BPJS pekerja − PPh 21
```

Lembur hanya dihitung bila ada **persetujuan lembur** di aplikasi sebelum jam lembur dimulai.

#### 4.4 Alur penggajian

1. Periode ditutup; absensi dan lembur terkunci.
2. Sistem menghitung draf gaji tiap karyawan.
3. Ananda memeriksa; perbaikan absensi lewat pengajuan koreksi dengan alasan.
4. Surya menyetujui.
5. Slip terbit dan terkunci; karyawan menerima notifikasi.
6. Pembayaran dicatat dengan bukti transfer.

#### 4.5 Slip gaji PDF

Isi: identitas usaha dan logo, nama dan status karyawan, periode, hari hadir, izin, sakit, alpa, terlambat, jam lembur, rincian upah, lembur, potongan beserta alasannya, BPJS, PPh 21, gaji bersih, tanggal bayar, nomor slip.

- Karyawan hanya melihat dan mengunduh slip miliknya.
- Slip terbit tidak bisa diedit; koreksi lewat slip koreksi yang merujuk slip asal.
- Setiap akses ke data gaji tercatat di jejak audit.

#### 4.6 Peringatan otomatis

- Upah di bawah UMK.
- Training melewati 3 bulan.
- Karyawan harian bekerja 21 hari atau lebih dalam sebulan (dan hitungan bulan berturut-turutnya).
- Lembur melewati 4 jam sehari atau 18 jam seminggu.
- Lembur tanpa persetujuan.
- Total potongan melewati 50%.

---

### 5. Keputusan yang dibutuhkan

| No | Hal | Pilihan |
|---|---|---|
| L1a | Dasar upah karyawan rutin | **Diputuskan:** bulanan, tidak hadir tanpa izin dipotong; harian hanya untuk pekerja lepas |
| L2a | Jam kerja | **Diputuskan:** 7 jam efektif, misalnya 08.00–16.00 |
| L3a | BPJS | Mendaftarkan karyawan (disarankan, lihat R4) |
| L5 | Peraturan perusahaan tertulis | Disusun untuk dasar potongan telat dan tidak hadir |
| L6 | Konfirmasi | Disnaker Kota Tebing Tinggi, BPJS, dan konsultan pajak |

---

### Sumber

- UMK Sumut 2026: https://www.detik.com/sumut/berita/d-8278149/daftar-umk-tahun-2026-33-kabupaten-kota-di-sumut-segini-besarannya
- UU 27/2026: https://jdih.kemnaker.go.id/peraturan/detail/3126/undang-undang-nomor-27-tahun-2026 dan https://www.fortuneidn.com/business/uu-nomor-27-tahun-2026-resmi-berlaku-d7w02-00-lflgw-3ftg0m/amp
- Ringkasan pasal UU 27/2026: https://siplawfirm.id/id/publikasi/uu-27-2026-perubahan-ketenagakerjaan-perusahaan-pekerja
- Masa percobaan: https://www.hukumonline.com/klinik/a/bolehkah-ada-masa-percobaan-pkwt-lt62a8cadf0ce0d/
- Lembur dan waktu kerja: https://www.hukumonline.com/klinik/a/batas-dan-regulasi-lembur-perusahaan-cl4293/
- Upah harian dan pekerja harian: https://www.hukumonline.com/klinik/a/ini-bedanya-pekerja-harian-lepas-dengan-pekerja-bulanan-cl4436/
- Potongan upah: https://www.hukumonline.com/klinik/a/gaji-dipotong-karena-terlambat-masuk-kerja-lt52fc407948dc9
- BPJS usaha mikro dan kecil: https://peraturan.go.id/files/bn300+-2021.pdf
- PPh 21 pegawai tidak tetap: https://www.online-pajak.com/tentang-pph21/pph-21-pegawai-tidak-tetap

---

# 10. Arah visual

Sumber: `docs/desain/arah-visual.md`

## Arah Visual Aplikasi DAD

**Versi:** 1.0 (disetujui Owner secara lisan, 6 Desember 2026)
**Berlaku untuk:** aplikasi Android, web manajemen, portal pelanggan.
**Dasar:** logo di `docs/brand/`, referensi gaya codexrui dashboard-v63.

Tampilan **cerah, mudah dibaca, dan cepat**. UI UX Pro Max wajib memakai dokumen ini sebagai masukan saat membuat sistem desain di `docs/desain/`.

---

### 1. Referensi gaya

Referensi: https://codexrui.com/components/dashboard-v63 (React, Tailwind, TypeScript; produk berbayar, lisensi tidak dirinci).

**Dipakai hanya sebagai inspirasi gaya.** Kodenya tidak disalin kecuali Owner membeli template dan lisensinya mengizinkan (keputusan I1). Tampilan tidak dibuat sama persis.

| Unsur referensi | Web manajemen | Aplikasi Android |
|---|---|---|
| Sidebar bergaya dock | Ya | Diganti menu bawah |
| Efek kaca (glassmorphism) | Ya | Tipis; tanpa blur berat di layar kasir |
| Angka odometer | Ya | Ya, di ringkasan Owner dan Manager |
| Intro sinematik | Ya, bisa dilewati | Ya, singkat, tidak di layar kasir |
| Pencarian cepat (⌘K) | Ya | Kolom cari global |
| Side sheet dan undo | Ya | Bottom sheet dan undo |
| Warna burgundy | Diganti warna DAD | Diganti warna DAD |

---

### 2. Palet warna

Nada 500 adalah warna asli logo. Nada 50–300 = campuran dengan putih; 600–900 = campuran dengan hitam.
Arang 400 (`#5F6367`) ditambahkan 8 Desember 2026 untuk teks sekunder: Arang 300 hanya 4,38:1 di atas putih (di bawah 4,5), Arang 400 6,1:1.

| Nada | Ungu | Teal | Oranye | Arang |
|---|---|---|---|---|
| 50 | `#F4F1F9` | `#EEF8F9` | `#FEF7ED` | `#EEEFEF` |
| 100 | `#E4DCEF` | `#D4EEEF` | `#FCECD3` | `#D5D6D7` |
| 200 | `#C9B9DF` | `#A9DDE0` | `#FAD9A6` | `#ABADAF` |
| 300 | `#A78DCB` | `#73C8CC` | `#F7C16F` | `#76797C` |
| 400 | — | — | — | `#5F6367` |
| **500** | **`#784FAF`** | **`#28AAB1`** | **`#F29F21`** | **`#2D3136`** |
| 600 | `#664395` | `#229096` | `#CE871C` | `#262A2E` |
| 700 | `#54377A` | `#1C777C` | `#A96F17` | `#202226` |
| 800 | `#422B60` | `#165E61` | `#855712` | `#191B1E` |
| 900 | `#302046` | `#104447` | `#61400D` | `#121416` |

#### Peran warna

| Warna | Arti di aplikasi |
|---|---|
| Ungu | Identitas DAD: tombol utama, menu aktif, header |
| Teal | Sesuatu sedang berjalan: dikerjakan, progres, tautan |
| Oranye | Perlu perhatian: menunggu bayar, menunggu pelanggan, ajakan bertindak |
| Arang | Teks utama; latar mode gelap |
| Hijau standar | Siap, selesai, berhasil |
| Merah standar | Perbaikan, terlambat, gagal |

Ungu tidak dipakai untuk status agar tidak tertukar dengan identitas merek.

#### Warna status pesanan

| Kelompok status | Status | Latar | Teks | Garis |
|---|---|---|---|---|
| Draf atau batal | `INQUIRY`, `DIBATALKAN` | `#EEEFEF` | `#2D3136` | `#ABADAF` |
| Menunggu pelanggan atau bayar | `PENAWARAN_TERKIRIM`, `MENUNGGU_DP`, `MENUNGGU_PERSETUJUAN_DESAIN`, `MENUNGGU_PELUNASAN` | `#FEF7ED` | `#855712` | `#F29F21` |
| Sedang dikerjakan | `PROSES_DESAIN`, `PRODUKSI`, `QC` | `#EEF8F9` | `#165E61` | `#28AAB1` |
| Bermasalah | `PERBAIKAN`, tanda Terlambat | `#FCEBEB` | `#A32D2D` | `#E24B4A` |
| Siap atau selesai | `SIAP_DISERAHKAN`, `SELESAI` | `#EAF3DE` | `#27500A` | `#639922` |

---

### 3. Aturan warna tulisan (keterbacaan)

Diuji dengan rumus kontras WCAG. Batas aman teks biasa: 4,5.

| Latar | Warna tulisan | Kontras | Keputusan |
|---|---|---|---|
| Ungu 500 | Putih | 5,94 | Boleh |
| Teal 500 | Putih | 2,81 | **Tidak boleh** |
| Teal 500 | Arang | 4,66 | Boleh |
| Oranye 500 | Putih | 2,15 | **Tidak boleh** |
| Oranye 500 | Arang | 6,08 | Boleh |
| Putih | Arang | 13,09 | Boleh (teks utama) |
| Putih | Teal 700 | 5,28 | Boleh (tautan, teks teal) |

- Warna cerah 500 dipakai untuk latar kartu, tombol, gradasi, dan ilustrasi.
- Oranye tidak dipakai untuk teks kecil di latar putih.
- Gradasi ungu ke teal: teks diletakkan di sisi ungu.

---

### 4. Efek kaca dan mode gelap

- **Latar (diubah Owner 8 Desember 2026, keputusan I11):** putih netral di mode terang. Di layar lebar (tablet), isi formulir berada di kartu putih bergaris tipis di atas Arang 50. Gradasi ungu 50 ke teal 50 tidak lagi dipakai sebagai latar layar.
- **Tulisan:** judul dan teks utama Arang 500, teks sekunder Arang 400, rata kiri. Ungu tidak dipakai untuk judul; ungu hanya untuk tombol utama, elemen aktif, dan ikon aksi utama.
- **Kartu kaca:** putih semi-transparan dengan blur dan garis tepi putih tipis. Di Android, blur hanya untuk layar ringkasan; layar kasir memakai kartu padat agar ringan.
- **Mode gelap:** latar arang 800–900; ungu dan teal memakai nada 200–300 untuk teks dan ikon.

---

### 5. Huruf

**Font:** Plus Jakarta Sans (Tokotype, SIL Open Font License 1.1, boleh komersial). Sumber: https://github.com/tokotype/PlusJakartaSans

| Pemakaian | Ukuran | Ketebalan |
|---|---|---|
| Judul layar | 22 | Tebal (600) |
| Angka penting (omzet, total) | 28 | Tebal (600), angka sama lebar |
| Isi utama | 16 | Biasa (400) |
| Label dan tombol | 14–16 | Sedang (500) |
| Keterangan | 14 | Biasa (400) |

Aturan:

1. Ukuran minimal 14 untuk teks apa pun di HP.
2. Tiga ketebalan saja: 400, 500, 600.
3. Jarak antarbaris sekitar 1,5 kali ukuran huruf.
4. Angka rupiah, jumlah, dan odometer memakai angka sama lebar (tabular figures).
5. Ukuran huruf mengikuti pengaturan HP pengguna tanpa merusak tata letak.
6. Huruf kapital semua hanya untuk label pendek.

Font wordmark logo (keputusan H3) hanya untuk logo dan materi promosi.

---

### 6. Animasi

#### Prinsip

1. **Kasir tidak pernah menunggu animasi.** Tombol bisa ditekan selama animasi berjalan.
2. **Animasi punya arti:** menunjukkan perubahan, hasil, atau arah. Tidak ada animasi hiasan yang berulang terus.
3. **Ikut pengaturan HP.** Bila pengurangan animasi aktif, semua animasi diganti perubahan langsung atau pudar singkat.
4. **Hemat baterai:** tidak ada animasi tanpa henti kecuali indikator memuat.

#### Durasi dan gerak

| Jenis | Durasi | Contoh |
|---|---|---|
| Mikro | 100–150 ms | Tombol ditekan, centang |
| Standar | 200–300 ms | Pindah layar, bottom sheet, perubahan status |
| Penekanan | 400–600 ms | Tanda berhasil, kartu baru muncul |
| Intro | Paling lama 1,5 detik | Logo saat pertama dibuka hari itu |

Kurva gerak mengikuti Material 3 (emphasized easing) di Android dan padanannya di web.

#### Daftar animasi

| No | Animasi | Di mana | Keterangan |
|---|---|---|---|
| 1 | Intro logo | Pembukaan pertama per hari | Memakai **berkas vektor logo asli** (keputusan H1), dianimasikan per bagian: bagian ungu, bagian teal, lalu aksen oranye muncul berurutan. Bentuk, warna, dan proporsi logo tidak boleh diubah atau digambar ulang. Bisa dilewati dengan sekali ketuk; tidak muncul di layar kasir |
| 2 | Angka odometer | Ringkasan Owner dan Manager | Angka bergulir dari nilai lama ke nilai baru saat dibuka atau diperbarui |
| 3 | Perubahan status | Kartu pesanan, tautan status | Warna chip berganti halus mengikuti tabel warna status |
| 4 | Tanda berhasil | Verifikasi DP, pelunasan, simpan | Centang tergambar disertai getar ringan (haptic) di HP |
| 5 | Tekan kartu atau tombol | Semua layar | Mengecil sedikit lalu kembali |
| 6 | Kerangka memuat (skeleton) | Daftar dan ringkasan | Menggantikan ikon berputar |
| 7 | Tarik untuk segarkan | Daftar pesanan | Indikator berwarna merek; bila memakai monogram DA, wajib dari berkas logo asli |
| 8 | Bottom sheet dan side sheet | Detail, formulir | Muncul dengan gerak pegas |
| 9 | Undo | Setelah aksi yang bisa dibatalkan | Bilah bawah dengan tombol Batalkan |
| 10 | Lencana notifikasi | Ikon lonceng | Berdenyut sekali saat ada notifikasi baru |
| 11 | Garis waktu pesanan | Tautan status pelanggan | Garis progres terisi sampai tahap sekarang |
| 12 | Pindah layar | Navigasi | Geser dan pudar; elemen yang sama (foto produk, nomor pesanan) berpindah posisi dengan mulus |

---

### 7. Keputusan terkait

| No | Hal | Status |
|---|---|---|
| I1 | Membeli template codexrui untuk web manajemen, atau cukup sebagai inspirasi | Terbuka |
| H1–H3 | Berkas logo asli, varian logo, font wordmark. Animasi intro logo menunggu H1 | Terbuka |

---

# 11. Komponen dan navigasi

Sumber: `docs/desain/komponen-dan-navigasi.md`

## Komponen UI dan Aturan Navigasi DAD

**Versi:** 1.0 (permintaan Owner, 6 Desember 2026)
**Berlaku untuk:** aplikasi Android, web manajemen, portal pelanggan.
**Pasangan dokumen:** `docs/desain/arah-visual.md` (warna, font, animasi).

Dua aturan wajib:

1. **Komponen lengkap.** Setiap komponen di daftar ini dibuat beserta semua keadaannya sebelum dipakai di layar.
2. **Kembali ke menu sebelumnya.** Tombol kembali selalu membawa pengguna ke layar yang dibuka tepat sebelumnya, dengan keadaan yang sama seperti saat ditinggalkan.

---

### 1. Keadaan wajib setiap komponen

Tidak ada komponen yang dianggap selesai sebelum semua keadaan yang relevan dibuat dan diuji.

| Keadaan | Contoh |
|---|---|
| Normal | Tombol siap ditekan |
| Ditekan | Mengecil sedikit (lihat animasi) |
| Fokus | Garis tepi terlihat saat dipilih dengan keyboard atau pembaca layar |
| Nonaktif | Pudar, tidak bisa ditekan, ada alasan bila relevan |
| Memuat | Kerangka (skeleton) atau indikator di dalam tombol |
| Galat | Pesan jelas di dekat komponen, dalam bahasa Indonesia |
| Kosong | Penjelasan dan ajakan bertindak, bukan layar kosong |
| Berhasil | Tanda centang atau snackbar |

Aturan umum:

- Area sentuh minimal 48 × 48 dp di Android.
- Setiap ikon tanpa teks punya label untuk pembaca layar.
- Semua teks komponen berbahasa Indonesia.
- Semua warna mengikuti `docs/desain/arah-visual.md`.

---

### 2. Katalog komponen

#### 2.1 Dasar

| Komponen | Keterangan |
|---|---|
| Tombol utama | Ungu, tulisan putih |
| Tombol kedua | Garis tepi atau latar teal dengan tulisan arang |
| Tombol teks | Untuk aksi ringan |
| Tombol ikon | Dengan label pembaca layar |
| Tombol aksi mengambang (FAB) | Aksi utama layar, misalnya "Pesanan baru" |
| Tombol WhatsApp satu ketuk | Membuka WhatsApp dengan pesan siap kirim |
| Kolom teks | Label di atas, petunjuk, pesan galat |
| Kolom rupiah | Pemisah ribuan otomatis, hanya bilangan bulat |
| Kolom nomor WhatsApp | Format Indonesia, validasi |
| Kolom ukuran | Panjang × lebar × tinggi dengan satuan |
| Pemilih tanggal dan jam | Format Indonesia |
| Pilihan tunggal dan ganda | Dropdown, radio, kotak centang |
| Sakelar | Hidup atau mati |
| Penambah jumlah | Tombol kurang dan tambah, mematuhi MOQ dan kelipatan |
| Unggah file dan foto | Dari galeri atau kamera, dengan pratinjau dan progres |
| Tanda tangan | Untuk serah terima |
| Kolom pencarian | Di setiap daftar dan pencarian global |

#### 2.2 Tampilan data

| Komponen | Keterangan |
|---|---|
| Kartu ringkasan (KPI) | Angka odometer, ikon, label |
| Kartu pesanan | Nomor, pelanggan, produk, chip status, tenggat |
| Chip status | Warna sesuai tabel status |
| Lencana | Jumlah notifikasi, tanda Terlambat |
| Daftar | Dengan tarik untuk segarkan dan muat berikutnya |
| Tabel (web) | Urut, saring, kolom tetap, ekspor |
| Garis waktu pesanan | Tahap selesai, tahap sekarang, tahap berikutnya |
| Bilah progres | Produksi dan termin |
| Galeri foto | Foto QC, progres, serah terima, perbesar |
| Pratinjau dokumen | Penawaran, invoice, kuitansi, SPK |
| Grafik | Omzet, pesanan, sumber pelanggan |
| Avatar | Inisial dan warna per anggota tim |

#### 2.3 Navigasi

| Komponen | Android | Web |
|---|---|---|
| Menu utama | Menu bawah | Sidebar bergaya dock |
| Bilah atas | Judul dan tombol kembali | Judul dan jejak lokasi (breadcrumb) |
| Tab | Ya | Ya |
| Pencarian global | Ikon cari | Pintasan ⌘K atau Ctrl+K |
| Menu tambahan | Ikon titik tiga | Ikon titik tiga |

#### 2.4 Umpan balik dan lapisan

| Komponen | Keterangan |
|---|---|
| Snackbar dengan undo | Setelah aksi yang bisa dibatalkan |
| Dialog konfirmasi | Untuk aksi penting |
| Dialog berbahaya | Void, refund, pembatalan; wajib isi alasan |
| Bottom sheet (Android) dan side sheet (web) | Detail cepat dan formulir pendek |
| Kerangka memuat | Pengganti ikon berputar |
| Layar kosong | Penjelasan dan tombol aksi |
| Layar galat | Penjelasan dan tombol Coba lagi |
| Spanduk koneksi terputus | Muncul saat internet putus; data yang belum terkirim ditandai |
| Tanda berhasil | Centang dan getar ringan |
| Pusat notifikasi | Daftar notifikasi dan tanda sudah dibaca |

#### 2.5 Komponen khusus bisnis DAD

| Komponen | Keterangan |
|---|---|
| Pemilih produk | Dari katalog P01–P12 dan W01–W06; varian, satuan, MOQ, kelipatan divalidasi |
| Penyusun penawaran | Baris produk, biaya tambahan, total, masa berlaku, termin |
| Kasir | Keranjang, papan angka, metode bayar, kembalian, cetak struk |
| Verifikasi pembayaran | Bukti transfer dan data mutasi berdampingan; tombol Terima atau Tolak dengan alasan |
| Kartu persetujuan | Untuk Surya: apa yang diminta, nilai, pemohon, Setujui atau Tolak |
| Checklist QC | Butir pemeriksaan, foto per butir, hasil Lulus, Perbaiki, Tolak |
| Papan produksi | Kolom per status, kartu bisa digeser (web dan tablet) |
| Antrean desain | Untuk Bima: urut tenggat, jumlah revisi |
| Tutup kasir | Saldo seharusnya, hasil hitung, selisih dan alasan |
| Tautan status pelanggan | Garis waktu, desain, pembayaran, bantuan |

---

### 3. Aturan navigasi: kembali ke menu sebelumnya

#### 3.1 Aturan utama

1. **Tombol kembali di bilah atas, gerakan kembali Android, dan tombol kembali browser** selalu membawa ke layar yang dibuka tepat sebelumnya. Tidak pernah melompat ke Beranda atau menutup aplikasi tanpa alasan.
2. **Keadaan layar sebelumnya dipulihkan:** posisi gulir, tab yang aktif, saringan, kata pencarian, dan urutan daftar.
3. **Setelah menyimpan formulir**, pengguna kembali ke layar yang membuka formulir itu, data sudah diperbarui, dan muncul snackbar.

#### 3.2 Kasus khusus

| Situasi | Perilaku tombol kembali |
|---|---|
| Bottom sheet, side sheet, atau dialog sedang terbuka | Menutup lapisan itu dulu, tetap di layar yang sama |
| Pencarian sedang aktif | Menutup pencarian, kembali ke daftar semula |
| Formulir berisi perubahan belum disimpan | Dialog "Buang perubahan?" dengan pilihan Simpan draf, Buang, Batal |
| Transaksi kasir belum selesai | Dialog konfirmasi; keranjang disimpan sebagai draf |
| Pindah antar menu bawah | Setiap menu menyimpan riwayatnya sendiri; kembali ke menu itu membuka layar terakhir di menu tersebut |
| Di layar awal sebuah menu bawah (selain Beranda) | Kembali ke Beranda |
| Di Beranda | Tekan sekali lagi untuk keluar |
| Dibuka dari notifikasi atau tautan | Kembali ke layar induk yang logis (misalnya detail pesanan ke daftar pesanan), bukan keluar aplikasi |
| Aplikasi ditutup sistem saat di latar belakang | Dibuka ulang di layar terakhir dengan keadaan yang sama |
| Web dimuat ulang (refresh) | Tetap di layar yang sama; setiap layar punya alamat (URL) sendiri |

#### 3.3 Uji wajib navigasi

Setiap layar baru diuji dengan skenario berikut sebelum dinyatakan selesai:

- [ ] Buka layar dari daftar, gulir dan saring daftar, buka detail, tekan kembali: posisi gulir dan saringan tetap.
- [ ] Buka bottom sheet, tekan kembali: hanya bottom sheet yang tertutup.
- [ ] Isi formulir sebagian, tekan kembali: dialog "Buang perubahan?" muncul.
- [ ] Pindah ke menu bawah lain lalu kembali: layar terakhir di menu awal masih sama.
- [ ] Buka dari notifikasi, tekan kembali: masuk ke layar induk, aplikasi tidak tertutup.
- [ ] Putar layar atau pindah ke aplikasi lain lalu kembali: keadaan tidak hilang.
- [ ] Di web, tombol kembali dan muat ulang browser bekerja sesuai aturan.

---

# 12. Daftar fitur

Sumber: `docs/FITUR.md`

## Daftar Fitur Sistem DAD

Turunan dari `docs/PRD.md` versi 1.0 (6 Desember 2026). Kode kebutuhan rinci ada di PRD bagian 4; urutan kerja ada di `docs/TASKS.md`.

**Prioritas:**

- **Wajib**: harus ada sebelum go-live (gelombang G0–G4, target 1 bulan).
- **Penting**: dibangun segera setelah go-live (G5, bulan kedua).
- **Nanti**: dibangun setelah sistem inti stabil atau setelah keputusan Owner (G6 dan fitur lanjutan).

**Peran:** OWN = Owner (Surya), MGR = Manager (Ananda), ADM = Admin (Ayura), DSG = Desainer (Bima), IKL = Periklanan (Bunga), KPR = Kepala Produksi (Heru), PRD = Produksi (tim workshop), PLG = Pelanggan.

### G0 Fondasi

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-001 | Pemasangan skill dan pemeriksaan lingkungan PC | Pelaksana | Wajib | 9.1, 9.2 | — |
| F-002 | Kerangka server Next.js dengan pemeriksa kode dan tes | Pelaksana | Wajib | 8.2, 8.3, 9.4 | F-001 |
| F-003 | Kerangka Android dua aplikasi dengan pemeriksa kode dan tes | Pelaksana | Wajib | 8.2, 8.3, 9.4 | F-001 |
| F-004 | GitHub Actions untuk gerbang kualitas | Pelaksana | Wajib | 9.4, 9.7 | F-002, F-003 |
| F-005 | Sistem desain (tema warna, huruf, token) Android dan web | Semua | Wajib | NFR-08, NFR-09 | F-002, F-003 |
| F-006 | Komponen dasar dengan 8 keadaan dan aturan navigasi kembali | Semua | Wajib | NFR-10 | F-005 |

### G1 Inti data

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-010 | Akun pribadi, login, PIN dan sidik jari, kunci gagal login | Semua internal | Wajib | AKS-01, AKS-02, AKS-06, AKS-07 | F-004 |
| F-011 | Verifikasi dua langkah Owner dan Manager | OWN, MGR | Wajib | AKS-03 | F-010 |
| F-012 | Blokir akun dan cabut sesi jarak jauh | OWN | Wajib | AKS-04 | F-010 |
| F-013 | Hak akses per peran di server | Semua internal | Wajib | AKS-05, R11 | F-010 |
| F-014 | Jejak audit append-only | OWN, MGR | Wajib | APV-03, APV-04, APV-05 | F-010 |
| F-015 | Pengaturan sistem dengan riwayat | OWN | Wajib | PGT-01, PGT-02, PGT-03 | F-014 |
| F-016 | Antrean persetujuan dengan batas dari pengaturan | OWN, MGR, ADM | Wajib | APV-01, APV-02 | F-015 |
| F-017 | Master satuan dan konversi | OWN, MGR | Wajib | MST-01, MST-04 | F-013 |
| F-018 | Master produk, varian, MOQ, kelipatan, aktivasi | OWN, MGR, ADM | Wajib | MST-02, MST-03, MST-06, MST-09 | F-016, F-017 |
| F-019 | Daftar harga dengan riwayat dan persetujuan | OWN, MGR | Wajib | MST-05 | F-018 |
| F-020 | Kalkulator harga | ADM, PLG (situs) | Wajib | MST-07, MST-08 | F-019 |
| F-021 | Data pelanggan, izin, anonimisasi | ADM, MGR, IKL | Wajib | PLG-01 sampai PLG-06 | F-013 |

### G2 Uang aman

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-030 | Inquiry, brief, dan survei lokasi | ADM, KPR | Wajib | PSN-10, PNW-01 | F-021 |
| F-031 | Penawaran berversi dengan termin, diskon, dan persetujuan | ADM, OWN | Wajib | PNW-01 sampai PNW-05, PNW-07 | F-016, F-020, F-030 |
| F-032 | PDF penawaran dan dokumen berkop | ADM | Wajib | PNW-08 | F-031 |
| F-033 | Tautan pelanggan: kode acak, setuju atau tolak penawaran | PLG, ADM | Wajib | PNW-06, TTS-01, TTS-04, TTS-06 | F-031 |
| F-034 | Pesanan dua jalur dan gabungan dengan 12 status | ADM, MGR | Wajib | PSN-01 sampai PSN-05, PSN-09 | F-033 |
| F-035 | Invoice DP, termin, pelunasan; nomor berurutan; void | ADM, MGR, OWN | Wajib | BYR-01, BYR-02, BYR-12, BYR-13, R13 | F-034 |
| F-036 | Pembayaran dengan verifikasi dua orang | ADM, MGR, OWN | Wajib | BYR-03 sampai BYR-08, BYR-11, R07 | F-035 |
| F-037 | Transaksi pembalik, nota kredit, refund | ADM, MGR, OWN | Wajib | BYR-09, BYR-10 | F-036 |
| F-038 | Perubahan order dan pembatalan | ADM, MGR, OWN | Wajib | PSN-06, PSN-07 | F-034, F-037 |

### G3 Alur kerja

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-050 | Penyimpanan berkas dan unggah file asli pelanggan | PLG, ADM, DSG | Wajib | DSN-01 | F-033 |
| F-051 | Desain berversi, persetujuan, jatah revisi | DSG, PLG, ADM | Wajib | DSN-02 sampai DSN-05 | F-050, F-036 |
| F-052 | SPK, antrean, foto progres, hentikan dan klarifikasi | ADM, DSG, KPR, PRD | Wajib | SPK-01 sampai SPK-04, SPK-06 | F-051 |
| F-053 | QC dengan templat, foto, dan hasil | ADM, KPR, MGR | Wajib | QC-01 sampai QC-05 | F-052 |
| F-054 | Serah terima, pengiriman, instalasi, garansi | ADM, KPR, PLG | Wajib | SRT-01 sampai SRT-05 | F-053 |
| F-055 | Tautan status lengkap | PLG | Wajib | TTS-02, TTS-03, TTS-05 | F-054 |
| F-056 | WhatsApp satu ketuk dan log komunikasi | ADM, MGR | Wajib | NTF-01, NTF-02, NTF-03 | F-055 |
| F-057 | Notifikasi internal dan push | Semua internal | Wajib | NTF-04, NTF-05 | F-034 |
| F-058 | Komplain dan garansi | ADM, MGR, OWN, PLG | Wajib | KMP-01 sampai KMP-05 | F-054 |
| F-059 | Checklist tutup pesanan | MGR | Wajib | PSN-08 | F-054 |

### G4 Toko harian

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-070 | Kasir: buka, pesanan cepat lunas, tutup kasir, setoran | ADM, MGR | Wajib | KSR-01 sampai KSR-03, KSR-06, KSR-07, KSR-08 | F-036 |
| F-071 | Cetak struk printer Bluetooth | ADM | Wajib | KSR-04 | F-070 |
| F-072 | Indikator pintar kasir (versi dasar) | ADM | Wajib | KSR-05, KSR-09 | F-070 |
| F-073 | Absensi swafoto dan lokasi | Semua internal | Wajib | ABS-01 sampai ABS-04, ABS-07 | F-015 |
| F-074 | Izin, sakit, cuti, lembur, koreksi, rekap | Semua internal, MGR | Wajib | ABS-05, ABS-06, ABS-08, ABS-09 | F-073 |
| F-075 | Checklist SOP harian | ADM, KPR, MGR | Wajib | SOP-01 sampai SOP-04 | F-015 |
| F-076 | Ringkasan Owner dan laporan harian, pembayaran | OWN, MGR | Wajib | LAP-01 sampai LAP-03, LAP-05 | F-036, F-053 |
| F-077 | Ekspor laporan PDF dan CSV | OWN, MGR | Wajib | LAP-06 | F-076 |
| F-078 | Web manajemen untuk semua modul inti | Semua internal | Wajib | WEB-01 sampai WEB-03 | F-034 |
| F-079 | Cadangan harian dan uji pemulihan | OWN | Wajib | NFR-07 | F-002 |
| F-080 | Server produksi, HTTPS, dan rilis APK | OWN | Wajib | NFR-03, NFR-13, NFR-14 | F-079 |
| F-081 | Animasi wajib dan intro logo | Semua | Wajib (intro: menunggu H1) | NFR-09 | F-006 |

### G5 Kelola usaha

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-090 | Data karyawan dan pengaturan penggajian | OWN, MGR | Penting | GAJ-01, GAJ-02 | F-074 |
| F-091 | Hitung gaji, peringatan kepatuhan | OWN, MGR | Penting | GAJ-03, GAJ-08, GAJ-09 | F-090 |
| F-092 | Alur periode gaji dan persetujuan | OWN, MGR | Penting | GAJ-04 | F-091 |
| F-093 | Slip gaji PDF dan akses karyawan | Semua internal | Penting | GAJ-05, GAJ-06, GAJ-07 | F-092 |
| F-094 | Master pendukung: bahan, pemasok, mesin, area, gudang | OWN, MGR | Penting | MST-10 | F-017 |
| F-095 | Mutasi dan saldo stok, stok kritis | MGR, KPR | Penting | STK-01, STK-02, STK-03, STK-06 | F-094 |
| F-096 | Permintaan bahan, PO, penerimaan, pencocokan tiga arah | MGR, KPR, OWN | Penting | STK-04 | F-095 |
| F-097 | Stok opname dan penyesuaian | MGR, OWN | Penting | STK-05, STK-07 | F-095 |
| F-098 | BOM dan HPP, laba per pesanan | OWN, MGR | Penting | HPP-01 sampai HPP-04, SPK-05 | F-096 |
| F-099 | Pengeluaran dan kas kecil | MGR, OWN | Penting | KAS-01 sampai KAS-04 | F-016 |
| F-100 | Impor data awal | OWN | Penting (menunggu M1) | MIG-01 sampai MIG-03 | F-034 |
| F-101 | Arsip desain untuk pesanan ulang | DSG, ADM | Penting | DSN-06 | F-051 |
| F-102 | Laporan sumber pelanggan dan alasan kalah | IKL, OWN | Penting | LAP-04 | F-031 |

### G6 Pelanggan dan pertumbuhan

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-110 | API katalog publik dan kalkulator di situs | PLG | Nanti | SIT-01 sampai SIT-04 | F-020 |
| F-111 | Kanal digital: daftar kanal, kode sumber, QR Maps, ulasan Google | IKL, ADM | Nanti | KNL-01 sampai KNL-05 | F-055 |
| F-112 | Aplikasi member pelanggan | PLG | Nanti (menunggu D5) | MBR-01 sampai MBR-05 | F-055 |
| F-113 | Kalender kapasitas produksi | KPR, ADM | Nanti | LNJ-01 | F-052 |
| F-114 | Pencatat waktu per SPK | DSG, PRD | Nanti | LNJ-02 | F-052 |
| F-115 | Kinerja karyawan | OWN, MGR | Nanti | LNJ-03 | F-074, F-114 |
| F-116 | Pustaka SOP dan kuis | Semua internal | Nanti | LNJ-04 | F-075 |
| F-117 | Pengingat garansi, perawatan, pesan ulang | ADM | Nanti | LNJ-05 | F-058 |
| F-118 | Jadwal servis mesin | KPR | Nanti | LNJ-06 | F-094 |
| F-119 | Survei kepuasan pelanggan | PLG, OWN | Nanti | LNJ-07 | F-055 |
| F-120 | Layanan korporat | ADM, OWN | Nanti (menunggu F3, G4, G5) | LNJ-08 | F-036 |
| F-121 | Paket Buka Usaha dan rujukan | ADM, PLG | Nanti (menunggu F5, F6) | LNJ-09 | F-034 |
| F-122 | Payment gateway | PLG, MGR | Nanti (menunggu F4) | LNJ-10 | F-036 |
| F-123 | Kampanye musiman | IKL | Nanti | LNJ-11 | F-021 |
| F-124 | WhatsApp Business Platform otomatis | ADM | Nanti (menunggu D3, F7) | NTF-06 | F-056 |
| F-125 | Kesiapan banyak cabang | OWN | Nanti | LNJ-12 | Semua inti |

---

# 13. Daftar task

Sumber: `docs/TASKS.md`

## Daftar Task Sistem DAD

Turunan dari `docs/PRD.md` dan `docs/FITUR.md` versi 1.0 (6 Desember 2026).

### Cara memakai

1. Kerjakan **satu task per sesi**, berurutan, mulai TASK-001. Jangan mulai task yang ketergantungannya belum di-merge.
2. Di awal sesi, ketik:
   ```text
   Kerjakan TASK-XXX dengan skill kerja-bertahap.
   ```
   Perintah ini sudah mencakup pemeriksaan awal (`scripts/cek-sesi.sh`), peta skill per tahap, membaca hanya bagian PRD yang dirujuk, dan pola laporan (N76).
3. Setelah pull request di-merge, centang task di tabel urutan di bawah, lalu jalankan `/clear`.
4. Task bertanda **[menunggu keputusan X]** tidak dikerjakan sebelum butir X diputuskan di `docs/keputusan-terbuka.md`. Lewati ke task berikutnya yang tidak tertahan.
5. **Alur per fitur: Frontend → Backend → Testing → Deploy** (keputusan Owner 7 Desember 2026). Baca `docs/alur-pengembangan.md`. Kolom **Tahap** di tabel urutan menunjukkan tahap setiap task. Task berlabel Campuran dikerjakan dengan urutan yang sama di dalam task.
6. TASK-001 sampai TASK-004 adalah **fondasi kualitas** (lingkungan, skill, pemeriksa kode, kerangka tes, GitHub Actions). Tidak ada task fitur sebelum keempatnya di-merge.
7. Bila task terasa terlalu besar untuk satu sesi, pecah menjadi TASK-XXXa, TASK-XXXb di berkas ini lewat pull request terpisah sebelum mengerjakannya.

### Kriteria baku

Setiap task menyertakan satu atau lebih blok ini di kriteria selesainya.

**KB-S (server):**
- [ ] Tes ditulis dulu dan gagal, lalu lulus setelah kode dibuat
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm audit --audit-level=high` lulus
- [ ] Jalur gagal (hak akses, validasi, aturan bisnis) punya tes
- [ ] Pesan galat dan teks berbahasa Indonesia; tidak ada angka bisnis ditulis mati

**KB-D (basis data):**
- [ ] Migrasi `up` dan `down` berjalan bersih di basis data kosong dan basis data berisi data uji
- [ ] Nama tabel dan kolom sesuai PRD 6.1; uang `BIGINT _rp`; persentase `INTEGER _bp`; status dengan `CHECK`
- [ ] Indeks untuk kolom yang dipakai mencari, menyaring, dan foreign key

**KB-A (Android):**
- [ ] `./gradlew ktlintCheck detekt testDebugUnitTest` lulus
- [ ] Tes ViewModel untuk keadaan memuat, berhasil, kosong, dan galat
- [ ] Teks dari `strings.xml` berbahasa Indonesia; uang memakai `Long`

**KB-L (layar, Android maupun web):**
- [ ] 8 keadaan komponen yang relevan dibuat (`docs/desain/komponen-dan-navigasi.md` bagian 1)
- [ ] 7 uji navigasi kembali lulus (bagian 3.3 dokumen yang sama); tes UI Compose atau Playwright untuk alur utama
- [ ] Warna, huruf, dan animasi sesuai `docs/desain/` dan sistem desain hasil TASK-005
- [ ] Diuji manual di HP asli dan tablet (Android) atau Chrome (web); tangkapan layar di pull request

**KB-F (tahap frontend):**
- [ ] Kontrak API modul ditulis atau diperbarui di `server/src/kontrak/`, data contoh lolos validasi skema
- [ ] Layar memakai data contoh lewat repositori palsu; bentuk data sama persis dengan kontrak
- [ ] Tangkapan layar HP dan tablet di pull request; Owner menyetujui tampilan sebelum backend dimulai
- [ ] Label `tahap:frontend`

**KB-K (tahap backend yang menyambungkan layar):**
- [ ] API memenuhi kontrak tanpa mengubah bentuknya (atau perubahan kontrak dijelaskan dan layar ikut diperbarui)
- [ ] Layar beralih dari data contoh ke API; repositori palsu tetap dipakai untuk tes
- [ ] Tes kontrak lulus; label `tahap:backend`

**KB-G (semua task):**
- [ ] GitHub Actions hijau di pull request
- [ ] Pull request berbahasa Indonesia menyebut kode task dan kode kebutuhan PRD

### Urutan kerja per fitur

**Jalur cepat POS (keputusan Owner 10 Desember 2026):** aplikasi Android dan kasir (POS) didahulukan. Urutan 13–32 hanya memuat task yang dibutuhkan kasir agar bisa dipakai di toko: layar kasir, katalog, struk, layar harga, login dan hak akses server, jejak audit, katalog dan harga server, kasir server, pelanggan dan catatan pesanan di kasir, antrean siap diambil, batal transaksi, laporan harian, testing, lalu deploy. Pelunasan pesanan proyek di kasir (TASK-118) menyusul setelah pencatatan pembayaran (TASK-036). Penawaran, pesanan proyek, desain, dan produksi menyusul sesudahnya.

Kerjakan dari atas ke bawah. Kolom **Tahap** mengikuti `docs/alur-pengembangan.md`: Frontend (layar dengan data contoh, disetujui Owner) → Backend (API dan basis data, sambungkan layar) → Testing → Deploy (staging, lalu produksi dengan persetujuan Owner). Campuran berarti kedua tahap dalam satu task, tetap berurutan frontend lalu backend.

| No | Task | Judul | Fitur | Tahap | Status |
|---|---|---|---|---|---|
| 1 | TASK-001 | Siapkan PC dan pasang semua skill | G0 · Fondasi | Fondasi | [x] |
| 2 | TASK-002 | Fondasi server Next.js | G0 · Fondasi | Fondasi | [x] |
| 3 | TASK-003 | Fondasi Android dua aplikasi | G0 · Fondasi | Fondasi | [x] |
| 4 | TASK-004 | GitHub Actions gerbang kualitas | G0 · Fondasi | Fondasi | [x] |
| 5 | TASK-009 | Kontrak API dan data contoh | G0 · Fondasi | Fondasi | [x] |
| 6 | TASK-005 | Sistem desain sekali jalan | G0 · Fondasi | Fondasi | [x] |
| 7 | TASK-006 | Komponen dasar Android | G0 · Fondasi | Fondasi | [x] |
| 8 | TASK-007 | Kerangka navigasi Android dan aturan kembali | G0 · Fondasi | Fondasi | [x] |
| 9 | TASK-008 | Kerangka web manajemen | G0 · Fondasi | Fondasi | [x] |
| 10 | TASK-017 | Login, PIN, dan sidik jari Android | G1 · Akun dan keamanan | Frontend | [x] Digabung (PR #13); tampilan I11 di PR #14 |
| 11 | TASK-018 | Layar pengguna, pengaturan, persetujuan (web) | G1 · Akun dan keamanan | Frontend | [x] PR #15 digabung |
| 12 | TASK-010 | Skema akun, peran, sesi | G1 · Akun dan keamanan | Backend | [x] PR #16 disetujui Owner dan digabung |
| 13 | TASK-071a | Layar kasir Android: buka kasir, produk, keranjang, bayar | Jalur cepat POS · G4 · Kasir | Frontend | [ ] tampilan disetujui Owner 10 Des 2026 (PR #26); uji HP asli dan tablet menyusul |
| 14 | TASK-071b | Layar kasir Android: kontrak API, draf Room, tutup kasir, indikator | Jalur cepat POS · G4 · Kasir | Frontend | [ ] tampilan disetujui Owner 10 Des 2026 (PR #26); uji HP asli dan tablet menyusul |
| 15 | TASK-022 | Layar katalog dan kalkulator Android | Jalur cepat POS · G1 · Katalog dan harga | Frontend | [ ] menunggu tinjauan Owner (data contoh, tersambung API) |
| 16 | TASK-072 | Cetak struk Bluetooth | Jalur cepat POS · G4 · Kasir | Frontend | [ ] menunggu tinjauan Owner dan uji di printer toko |
| 17 | TASK-023 | Layar master produk dan harga (web) | Jalur cepat POS · G1 · Katalog dan harga | Frontend | [x] frontend DEMO disetujui Owner 13 Desember 2026 (N30); backend di TASK-019 sampai TASK-021 |
| 18 | TASK-011 | Login, sesi, kunci gagal login, blokir jarak jauh | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [x] |
| 19 | TASK-012 | Verifikasi dua langkah | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [x] |
| 20 | TASK-013 | Pemeriksa hak akses per endpoint | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [x] |
| 21 | TASK-014 | Jejak audit append-only | Jalur cepat POS · G1 · Akun dan keamanan | Backend | [ ] menunggu tinjauan Owner |
| 22 | TASK-019 | Master satuan dan konversi | Jalur cepat POS · G1 · Katalog dan harga | Backend | [x] |
| 23 | TASK-020 | Master produk dan data awal P01–W06 | Jalur cepat POS · G1 · Katalog dan harga | Backend | [x] |
| 24 | TASK-021 | Daftar harga dan kalkulator harga | Jalur cepat POS · G1 · Katalog dan harga | Backend | [x] layar web tersambung untuk sumber `api`; halaman masuk web selesai di TASK-143 |
| 25 | TASK-070 | Kasir (server) | Jalur cepat POS · G4 · Kasir | Backend | [x] langkah 4 menunggu G6, G7 |
| 26 | TASK-114 | Pelanggan di kasir: nama dan nomor WhatsApp atau "Pelanggan umum" | Jalur cepat POS · G4 · Kasir | Campuran | [x] |
| 27 | TASK-115 | Catatan pesanan kasir: teks stempel, foto, dan file desain | Jalur cepat POS · G4 · Kasir | Campuran | [x] catatan teks dan wajib catatan; foto dan lampiran dipindah ke TASK-115b (N41) |
| 27b | TASK-115b | Foto dan lampiran pesanan kasir | Jalur cepat POS · G4 · Kasir | Campuran | [ ] menunggu TASK-050 |
| 28 | TASK-116 | Antrean pesanan kasir dan status siap diambil | Jalur cepat POS · G4 · Kasir | Campuran | [x] menunggu tinjauan Owner dan uji HP asli |
| 29 | TASK-117 | Batal (void) transaksi kasir dengan alasan dan persetujuan | Jalur cepat POS · G4 · Kasir | Campuran | [x] menunggu tinjauan Owner dan uji HP asli |
| 30 | TASK-119 | Laporan harian kasir untuk Owner | Jalur cepat POS · G4 · Kasir | Campuran | [x] menunggu tinjauan Owner dan uji HP asli |
| 31 | TASK-070a | Testing jalur cepat POS | Jalur cepat POS | Testing | [x] tes otomatis lulus; uji manual HP asli, tablet, dan printer menunggu Owner (`docs/uji/uat-jalur-cepat-pos.md`) |
| 32 | TASK-082 | Server staging, produksi, dan deploy otomatis | Jalur cepat POS · G4 · Server, cadangan, rilis | Deploy | [ ] menunggu D2 |
| 33 | TASK-083 | Rilis APK internal | Jalur cepat POS · G4 · Server, cadangan, rilis | Deploy | [ ] |
| 34 | TASK-015 | Pengaturan sistem dengan riwayat | G1 · Akun dan keamanan | Backend | [ ] menunggu tinjauan Owner |
| 35 | TASK-016 | Antrean persetujuan | G1 · Akun dan keamanan | Backend | [x] menunggu tinjauan Owner (N45 a, c, e) |
| 36 | TASK-025a | Layar pelanggan web | G1 · Pelanggan | Frontend | [x] frontend DEMO disetujui Owner 13 Desember 2026 (N33); backend di TASK-024 |
| 37 | TASK-025b | Layar pelanggan Android | G1 · Pelanggan | Frontend | [ ] menunggu tinjauan Owner (data contoh, tersambung API) |
| 38 | TASK-024 | Data pelanggan (server) | G1 · Pelanggan | Backend | [ ] menunggu tinjauan Owner (N34 sudah diputuskan) |
| 39 | TASK-029 | Testing gelombang G1 | G1 · Uji dan deploy G1 | Testing | [x] tes otomatis lulus, siap deploy; uji manual HP dan tablet menunggu Owner (`docs/uji/uat-g1.md`) |
| 40 | TASK-039 | Layar inquiry dan penawaran Android | G2 · Penawaran | Frontend | [x] menunggu persetujuan desain Owner |
| 41 | TASK-030 | Inquiry dan survei lokasi | G2 · Penawaran | Backend | [x] buat, ubah, tugaskan survei; hasil ukur dan foto ditunda (N48) |
| 42 | TASK-031 | Penawaran berversi, diskon, termin | G2 · Penawaran | Backend | [x] server, versi, diskon, termin, terjadwal (N49) |
| 43 | TASK-032 | PDF dokumen berkop | G2 · Penawaran | Backend | [x] PDF penawaran berkop, kanal di pengaturan (N50) |
| 44 | TASK-033 | Tautan pelanggan dan persetujuan penawaran | G2 · Penawaran | Backend | [x] |
| 45 | TASK-040 | Layar pesanan Android | G2 · Pesanan | Frontend | [x] menunggu persetujuan desain Owner (N52) |
| 46 | TASK-034 | Pesanan dua jalur dan mesin status | G2 · Pesanan | Backend | [x] (N53) |
| 47 | TASK-041 | Layar pembayaran dan verifikasi Android | G2 · Pembayaran | Frontend | [x] menunggu persetujuan desain Owner (N55) |
| 48 | TASK-042a | Layar penawaran dan pesanan (web) | G2 · Pembayaran | Frontend | [x] (N54) |
| 48b | TASK-042b | Layar pembayaran dan verifikasi (web) | G2 · Pembayaran | Frontend | [x] menunggu persetujuan desain Owner (N57) |
| 48c | TASK-042c | Formulir inquiry dan penawaran (web) | G2 · Pembayaran | Frontend | [x] (N56) |
| 49 | TASK-035 | Penomoran dokumen dan invoice | G2 · Pembayaran | Backend | [x] invoice per termin, DP otomatis, void lewat persetujuan (N58) |
| 50 | TASK-036 | Pencatatan pembayaran dan alokasi | G2 · Pembayaran | Backend | [x] |
| 51 | TASK-118 | Terima pelunasan pesanan proyek di kasir | G2 · Pembayaran | Campuran | [x] |
| 52 | TASK-037 | Verifikasi pembayaran dua orang | G2 · Pembayaran | Backend | [x] |
| 53 | TASK-038 | Pembalik, nota kredit, refund | G2 · Pembayaran | Backend | [x] |
| 54 | TASK-043 | Perubahan order dan pembatalan | G2 · Perubahan dan pembatalan | Campuran | [x] menunggu tinjauan Owner |
| 55 | TASK-049 | Testing gelombang G2 | G2 · Uji dan deploy G2 | Testing | [x] tes otomatis lulus, siap deploy; uji manual HP dan tablet menunggu Owner (`docs/uji/uat-g2.md`) |
| 55a | TASK-049a | Id penawaran di respons API (temuan T-G2-01) | G2 · Uji dan deploy G2 | Backend | [x] |
| 56 | TASK-055 | Layar desain Android | G3 · Desain | Frontend | [x] menunggu persetujuan desain Owner (N63) |
| 57 | TASK-050 | Penyimpanan berkas dan unggah file pelanggan | G3 · Desain | Backend | [x] menunggu angka batas unggah dari Owner (N69) |
| 58 | TASK-051 | Desain berversi dan jatah revisi | G3 · Desain | Backend | [x] |
| 59 | TASK-056 | Layar SPK dan antrean Android | G3 · Produksi | Frontend | [x] menunggu persetujuan desain Owner (N64) |
| 60 | TASK-052 | SPK dan antrean produksi (server) | G3 · Produksi | Backend | [x] server selesai; sambungan Android ke API menyusul (N70) |
| 61 | TASK-057 | Layar QC dan serah terima Android | G3 · QC dan serah terima | Frontend | [x] menunggu persetujuan desain Owner (N66) |
| 62 | TASK-053 | QC (server) | G3 · QC dan serah terima | Backend | [x] |
| 63 | TASK-054 | Serah terima dan instalasi (server) | G3 · QC dan serah terima | Backend | [x] |
| 64 | TASK-058 | Tautan status lengkap | G3 · Tautan status dan komunikasi | Campuran | [ ] frontend DEMO disetujui Owner 11 Desember 2026; backend inti selesai di TASK-058b; sisa: halaman status dan lacak lepas dari layout toko online agar bisa dibuka sebelum toko buka (N73 h, perlu Stitch), tombol keputusan desain, unduh invoice dan kuitansi, ajukan komplain, ulasan Google, testimoni, izin portofolio, ikon media sosial |
| 64a | TASK-058b | Tautan status dari basis data (server) | G3 · Tautan status dan komunikasi | Backend | [x] (N73) |
| 65 | TASK-059 | WhatsApp satu ketuk | G3 · Tautan status dan komunikasi | Campuran | [ ] |
| 66 | TASK-060 | Notifikasi internal dan push | G3 · Tautan status dan komunikasi | Campuran | [ ] |
| 67 | TASK-061 | Komplain dan garansi | G3 · Komplain, tutup pesanan, web | Campuran | [ ] |
| 68 | TASK-062 | Checklist tutup pesanan | G3 · Komplain, tutup pesanan, web | Backend | [ ] |
| 69 | TASK-063 | Layar alur kerja (web) | G3 · Komplain, tutup pesanan, web | Frontend | [ ] |
| 70 | TASK-069 | Testing gelombang G3 | G3 · Uji dan deploy G3 | Testing | [ ] |
| 71 | TASK-074 | Layar absensi Android | G4 · Absensi dan SOP | Frontend | [ ] UI DEMO di PR #98, menunggu uji perangkat dan tinjauan Owner |
| 72 | TASK-073 | Absensi (server) | G4 · Absensi dan SOP | Backend | [ ] |
| 73 | TASK-075 | Izin, cuti, lembur, koreksi, rekap | G4 · Absensi dan SOP | Campuran | [ ] |
| 74 | TASK-076 | Checklist SOP harian | G4 · Absensi dan SOP | Campuran | [ ] |
| 75 | TASK-077 | Ringkasan Owner dan laporan | G4 · Laporan | Campuran | [ ] |
| 76 | TASK-078 | Ekspor laporan dan uji rekonsiliasi | G4 · Laporan | Testing | [ ] |
| 77 | TASK-079 | Animasi wajib | G4 · Animasi | Frontend | [ ] |
| 78 | TASK-080 | Intro logo | G4 · Animasi | Frontend | [ ] menunggu H1 |
| 79 | TASK-081 | Cadangan harian dan uji pemulihan | G4 · Server, cadangan, rilis | Deploy | [ ] menunggu N5 |
| 80 | TASK-084 | UAT dan go-live | G4 · UAT dan go-live | Testing | [ ] |
| 81 | TASK-102 | Layar gaji dan stok Android dan web | G5 · Layar G5 | Frontend | [ ] |
| 82 | TASK-090 | Data karyawan dan pengaturan gaji | G5 · Gaji | Backend | [ ] |
| 83 | TASK-091 | Hitung gaji dan peringatan | G5 · Gaji | Backend | [ ] menunggu N4 |
| 84 | TASK-092 | Periode gaji dan persetujuan | G5 · Gaji | Backend | [ ] |
| 85 | TASK-093 | Slip gaji PDF | G5 · Gaji | Backend | [ ] |
| 86 | TASK-094 | Master pendukung | G5 · Stok dan biaya | Backend | [ ] |
| 87 | TASK-095 | Mutasi dan saldo stok | G5 · Stok dan biaya | Backend | [ ] |
| 88 | TASK-096 | Pembelian dan penerimaan barang | G5 · Stok dan biaya | Backend | [ ] |
| 89 | TASK-097 | Stok opname | G5 · Stok dan biaya | Backend | [ ] |
| 90 | TASK-098 | BOM, HPP, laba per pesanan | G5 · Stok dan biaya | Backend | [ ] |
| 91 | TASK-099 | Pengeluaran dan kas kecil | G5 · Stok dan biaya | Backend | [ ] |
| 92 | TASK-100 | Impor data awal | G5 · Data dan pemasaran | Backend | [ ] menunggu M1 |
| 93 | TASK-101 | Arsip desain dan laporan pemasaran | G5 · Data dan pemasaran | Campuran | [ ] |
| 94 | TASK-109 | Testing gelombang G5 | G5 · Uji dan deploy G5 | Testing | [ ] |
| 95 | TASK-110 | API katalog publik dan kalkulator situs | G6 · Situs, kanal, member, lanjutan | Backend | [ ] |
| 96 | TASK-111 | Kanal digital | G6 · Situs, kanal, member, lanjutan | Campuran | [ ] |
| 97 | TASK-112 | Aplikasi member | G6 · Situs, kanal, member, lanjutan | Campuran | [ ] menunggu D5 |
| 98 | TASK-113 | Fitur lanjutan | G6 · Situs, kanal, member, lanjutan | Campuran | [ ] |
| 99 | TASK-120 | Pindai QR nomor pesanan di kasir | G4 · Kasir | Campuran | [ ] |
| 100 | TASK-121 | Widget layar depan: omzet hari ini untuk Owner | G4 · Laporan | Campuran | [ ] |
| 101 | TASK-122 | Target bulanan dan perbandingan bulan lalu | G4 · Laporan | Campuran | [ ] |
| 102 | TASK-130 | Toko online pelanggan: beranda, katalog, detail, minta penawaran, keranjang, checkout, status bayar (data contoh DEMO) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 10 Des 2026 (PR #32); uji HP asli dan tablet menyusul |
| 103 | TASK-131 | Toko online: persetujuan penawaran, akun member, poin, Bantuan/FAQ (data contoh) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 11 Des 2026 (PR #32); uji HP asli dan tablet menyusul |
| 104 | TASK-132 | Panel staf toko: pesanan online, verifikasi pembayaran, kasus khusus, rekonsiliasi, checklist konfigurasi (web) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 11 Des 2026 (PR #32); uji HP asli dan tablet menyusul |
| 105 | TASK-133 | Panel member dan CRM: wizard aturan, profil, segmen, persetujuan, draf kampanye, funnel (web) | G7 · Toko online | Frontend | [ ] tampilan disetujui Owner 11 Des 2026 (PR #32 digabung); uji HP asli dan tablet menyusul |
| 106 | TASK-134 | Katalog toko dan pengaturan toko (server) | G7 · Toko online | Frontend → Backend | [x] frontend disetujui Owner 13 Des 2026; [x] backend (unggah foto dan QRIS menunggu TASK-050) |
| 107 | TASK-135 | Checkout online, unggah bukti, verifikasi, kasus khusus (server) | G7 · Toko online | Backend | [ ] |
| 108 | TASK-136 | Akun pelanggan dan persetujuan komunikasi (server) | G7 · Toko online | Backend | [ ] menunggu D5 |
| 109 | TASK-137 | Buku poin dan tier idempotent (server) | G7 · Toko online | Backend | [ ] menunggu T13 |
| 110 | TASK-138 | CRM: segmen, preferensi, draf kampanye, notifikasi akun, adapter kanal (server) | G7 · Toko online | Backend | [ ] menunggu T7, T9 |
| 111 | TASK-139 | Kiriman ke antrean kasir dan adapter POS eksternal idempotent (server) | G7 · Toko online | Backend | [ ] menunggu T8 |
| 112 | TASK-140 | Testing toko online: 10 kriteria penerimaan | G7 · Toko online | Testing | [ ] |
| 114 | TASK-142 | Bukti bayar lewat WhatsApp dan pencatatan oleh staf | G7 · Toko online | Frontend | [x] disetujui Owner 11 Desember 2026; backend bersama TASK-135 dan TASK-050 |
| 115 | TASK-143 | Halaman masuk web manajemen | G1 · Akun dan keamanan | Frontend → Backend | [x] frontend disetujui Owner 13 Des 2026; [x] backend |
| 113 | TASK-141 | Deploy toko: staging DEMO, produksi dengan izin Owner | G7 · Toko online | Deploy | [ ] D2 dan T2 diputuskan; menunggu G1 dan VPS |

---

### G0 Fondasi

#### TASK-001: Siapkan PC dan pasang semua skill
Fitur: F-001
Tujuan: Memastikan PC siap dan semua skill MVP terpasang sebelum kode pertama ditulis.
Skill: Kerja Bertahap, Superpowers
Berkas/area: `scripts/pasang-skill.ps1`, `scripts/pasang-skill.sh`, `docs/lingkungan.md` (baru)
Langkah:
1. Periksa semua alat di PRD 9.1 dengan perintah cek di tabel itu; catat versinya di `docs/lingkungan.md`.
2. Jalankan skrip `scripts/pasang-skill.ps1` (Windows) untuk memasang 4 plugin dan memeriksa 15 skill yang sudah disertakan di repositori.
3. Tutup dan buka ulang Claude Code; pastikan `/plugin` menampilkan 4 plugin dan semua skill di `docs/skill-pengembangan.md` terbaca (`/plugin` dan folder `.claude/skills/`).
4. Catat versi Android setiap HP tim dan tablet di `docs/lingkungan.md`; bila ada yang di bawah Android 8.0, laporkan ke Owner sebelum TASK-003.
5. Aktifkan perlindungan cabang `main` di GitHub (wajib pull request dan pemeriksaan hijau); bila belum bisa dari CLI, tulis langkahnya untuk Owner.
Kriteria selesai:
- [ ] Semua alat di PRD 9.1 lulus cek dan tercatat versinya
- [ ] Semua skill terpasang dan terbaca setelah Claude Code dibuka ulang
- [ ] Daftar versi Android perangkat tim tercatat
- [ ] KB-G
Bergantung pada: —

#### TASK-002: Fondasi server Next.js
Fitur: F-002
Tujuan: Kerangka server yang sudah punya pemeriksa kode, tes, dan basis data lokal sebelum ada fitur.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, DAD Postgres, Postgres Best Practices, Database Migrations
Berkas/area: `server/`, `docker-compose.yml`, `.env.example`
Langkah:
1. Buat aplikasi Next.js (App Router, TypeScript `strict`) di `server/` dengan struktur PRD 8.3.
2. Pasang ESLint (aturan ketat, larang `any`), Vitest, Zod, Kysely dengan migrator `up`/`down`.
3. `docker-compose.yml` untuk PostgreSQL lokal dan basis data tes terpisah.
4. Buat fungsi bantu: format galat seragam (PRD 8.4), pembungkus transaksi, dan konfigurasi dari variabel lingkungan yang divalidasi Zod.
5. Endpoint `GET /api/v1/kesehatan` yang memeriksa koneksi basis data.
6. Skrip npm: `lint`, `typecheck`, `test`, `db:migrasi`, `db:mundur`.
Kriteria selesai:
- [ ] `GET /api/v1/kesehatan` mengembalikan status basis data; tes integrasi lulus dengan PostgreSQL asli
- [ ] Migrasi contoh maju dan mundur berjalan
- [ ] Contoh respons galat sesuai format PRD 8.4 dengan pesan bahasa Indonesia
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-001

#### TASK-003: Fondasi Android dua aplikasi
Fitur: F-003
Tujuan: Proyek Android multi-modul dengan pemeriksa kode dan tes sebelum ada layar fitur.
Skill: Kerja Bertahap, Superpowers, Material 3, Android Skills
Berkas/area: `android/app-internal`, `android/app-member`, `android/core/*`
Langkah:
1. Buat proyek Gradle (Kotlin DSL, version catalog) dengan modul `app-internal`, `app-member`, `core:desain`, `core:jaringan`, `core:data`, `core:umum`.
2. Pasang Compose, Material 3, Hilt, Navigation Compose, kotlinx.serialization, klien HTTP, Room, WorkManager, DataStore.
3. Pasang ktlint dan detekt dengan konfigurasi ketat; JUnit dan tes UI Compose (dengan Robolectric agar bisa jalan di CI).
4. `minSdk` sesuai hasil TASK-001 (bawaan 26); `strings.xml` bahasa Indonesia; locale `id-ID` untuk format angka dan tanggal.
5. Fungsi bantu format rupiah (`Long` → `Rp1.250.000`) dan tanggal WIB beserta tesnya.
Kriteria selesai:
- [ ] Kedua aplikasi terpasang di emulator dan HP asli dengan layar sambutan berbahasa Indonesia
- [ ] Tes format rupiah dan tanggal lulus
- [ ] KB-A, KB-G
Bergantung pada: TASK-001

#### TASK-004: GitHub Actions gerbang kualitas
Fitur: F-004
Tujuan: Setiap pull request otomatis menjalankan semua gerbang kualitas.
Skill: Kerja Bertahap, Superpowers, ci-cd-and-automation
Berkas/area: `.github/workflows/server.yml`, `.github/workflows/android.yml`
Langkah:
1. Alur server: instal, lint, typecheck, migrasi maju dan mundur ke PostgreSQL layanan CI, tes, `npm audit --audit-level=high`.
2. Alur Android: ktlint, detekt, tes unit, tes UI Compose (Robolectric), build APK debug.
3. Jalankan hanya bila berkas di folder terkait berubah; simpan cache dependensi.
4. Buat pull request contoh yang sengaja melanggar lint untuk membuktikan alur gagal, lalu perbaiki.
Kriteria selesai:
- [ ] Pelanggaran lint dan tes gagal membuat pemeriksaan merah
- [ ] Pull request bersih menjadi hijau
- [ ] KB-G
Bergantung pada: TASK-002, TASK-003

#### TASK-009: Kontrak API dan data contoh
Fitur: F-002, F-003
Tujuan: Menyiapkan pola kontrak API agar setiap fitur bisa dibangun frontend dulu dengan data contoh (`docs/alur-pengembangan.md`).
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills
Berkas/area: `server/src/kontrak/`, `android/core/data/contoh/`, `server/src/contoh/`
Langkah:
1. Folder `server/src/kontrak/<modul>/` berisi skema Zod permintaan dan respons, kode galat, dan berkas data contoh JSON.
2. Skrip yang mengekspor kontrak menjadi OpenAPI dan menyalin data contoh ke `android/core/data/contoh/`.
3. Pola repositori palsu di Android (`Fake...Repository`) dan penyedia data contoh di web, dipilih lewat konfigurasi.
4. Tes kontrak: data contoh wajib lolos validasi skema; contoh modul `kesehatan`.
Kriteria selesai:
- [ ] Data contoh yang tidak sesuai skema membuat tes gagal
- [ ] Android dan web bisa beralih antara data contoh dan API lewat konfigurasi
- [ ] KB-S, KB-A, KB-G
Bergantung pada: TASK-004

#### TASK-005: Sistem desain sekali jalan
Fitur: F-005
Tujuan: Menghasilkan sistem desain resmi DAD satu kali dan menerapkannya sebagai tema Android dan web.
Skill: Kerja Bertahap, UI UX Pro Max, Material 3, Vercel React Best Practices
Berkas/area: `docs/desain/sistem-desain.md` (baru), `android/core/desain`, `server/src/gaya/`
Langkah:
1. Jalankan UI UX Pro Max **sekali** dengan masukan `docs/desain/arah-visual.md`, `docs/desain/komponen-dan-navigasi.md`, dan `docs/brand/`. Palet, aturan kontras, dan huruf di dokumen itu tidak boleh diganti.
2. Simpan hasil di `docs/desain/sistem-desain.md`: token warna (terang dan gelap), tipografi Plus Jakarta Sans dengan angka tabular, jarak, sudut, bayangan, efek kaca, durasi animasi.
3. Terapkan sebagai tema Material 3 di `core:desain` dan sebagai variabel CSS di web.
4. Tes kontras otomatis untuk setiap pasangan warna tulisan dan latar yang dipakai (minimal 4,5:1).
Kriteria selesai:
- [ ] `docs/desain/sistem-desain.md` tersimpan; sesi berikutnya cukup membaca berkas ini
- [ ] Tema Android dan web memakai token yang sama nilainya
- [ ] Tes kontras lulus; teal dan oranye tidak dipakai sebagai latar tulisan putih
- [ ] KB-A, KB-S, KB-G
Bergantung pada: TASK-009

#### TASK-006: Komponen dasar Android
Fitur: F-006
Tujuan: Komponen yang dipakai ulang di semua layar, lengkap dengan 8 keadaan.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/core/desain/komponen/`
Langkah:
1. Buat komponen dasar dari katalog `docs/desain/komponen-dan-navigasi.md` bagian 2.1–2.4: tombol, kolom isian (termasuk isian rupiah), kartu, chip status pesanan dengan 12 warna, daftar, kerangka memuat, keadaan kosong, keadaan galat, snackbar dengan Batalkan, dialog, bottom sheet.
2. Setiap komponen punya pratinjau (preview) untuk setiap keadaannya.
3. Area sentuh 48 dp dan label pembaca layar.
Kriteria selesai:
- [x] Setiap komponen punya 8 keadaan yang relevan dan tes UI-nya
- [x] Chip status menampilkan warna sesuai PRD 5.2
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus; uji di HP asli dan tablet serta tinjauan Owner belum)
Bergantung pada: TASK-005

#### TASK-007: Kerangka navigasi Android dan aturan kembali
Fitur: F-006
Tujuan: Navigasi aplikasi internal yang mematuhi semua aturan tombol kembali.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/app-internal/navigasi/`
Langkah:
1. Menu bawah per peran (Beranda, Pesanan, Kasir, Produksi, Lainnya; isi menyesuaikan peran) dan rel navigasi untuk tablet.
2. Riwayat per menu bawah, pemulihan posisi gulir dan saringan, dialog "Buang perubahan?", tekan dua kali untuk keluar di Beranda.
3. Tautan dalam (deep link) dari notifikasi membuka layar dengan induk logis.
4. Keadaan bertahan saat layar diputar atau aplikasi dimatikan sistem.
Kriteria selesai:
- [x] Ketujuh uji navigasi `komponen-dan-navigasi.md` bagian 3.3 punya tes UI dan lulus (enam uji Android di `app-internal/src/test/.../navigasi/`; uji web dicakup tes Playwright TASK-008)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus; uji di HP asli dan tablet, tinjauan Owner, dan keputusan N8 belum)
Bergantung pada: TASK-006

#### TASK-008: Kerangka web manajemen
Fitur: F-006, F-078
Tujuan: Tata letak web manajemen dengan komponen dasar dan URL per layar.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/`, `server/src/komponen/`
Langkah:
1. Tata letak dengan bilah samping per peran, header, dan area konten; responsif untuk layar komputer.
2. Komponen dasar web setara TASK-006 dengan 8 keadaan.
3. Setiap layar punya URL; saringan dan halaman tabel disimpan di URL agar tombol kembali dan muat ulang bekerja.
4. Tes Playwright untuk navigasi kembali dan muat ulang.
Kriteria selesai:
- [x] Tombol kembali dan muat ulang browser mempertahankan layar dan saringan (26 tes Playwright lulus)
- [ ] KB-S, KB-L, KB-G (ESLint, tsc, 137 tes unit, dan `npm audit` lulus; tinjauan Owner dan keputusan N7 belum)
Bergantung pada: TASK-005

---

### G1 Inti data

#### TASK-010: Skema akun, peran, sesi
Fitur: F-010, F-013
Tujuan: Tabel akses sebagai dasar semua modul.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/db/migrasi/`, `server/src/modul/akses/`
Langkah:
1. Migrasi `pengguna`, `peran`, `hak_akses`, `peran_pengguna`, `sesi`, `perangkat` (PRD 6.2) dengan `UNIQUE` nomor HP.
2. Data awal 8 peran dari PRD bagian 2 dan matriks hak akses awal per modul.
3. Akun awal Owner dibuat lewat skrip satu kali dengan kata sandi dari variabel lingkungan.
Kriteria selesai:
- [x] Nomor HP ganda ditolak basis data (juga bila ditulis `+628…` atau `628…`)
- [x] Akun tidak bisa dihapus bila punya riwayat (hanya dinonaktifkan); kontrak `pengguna` lebih ketat: akun tidak pernah dihapus
- [x] KB-S, KB-D, KB-G (ESLint, tsc, 534 tes dengan PostgreSQL asli, migrasi maju-mundur, dan `npm audit` lulus; GitHub Actions hijau di PR #16; disetujui Owner, keputusan N18 diputuskan 8 Desember 2026)
Bergantung pada: TASK-018

#### TASK-011: Login, sesi, kunci gagal login, blokir jarak jauh
Fitur: F-010, F-012
Tujuan: Masuk aman dengan sesi yang bisa dicabut.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices
Berkas/area: `server/src/modul/akses/`, `/api/v1/sesi`
Langkah:
1. Login nomor HP dan kata sandi (Argon2id); token sesi acak disimpan sebagai hash; cookie `httpOnly` untuk web dan header untuk Android.
2. Lima kali gagal berturut-turut mengunci 15 menit; tercatat di jejak audit (gunakan pencatat sementara bila TASK-014 belum ada, lalu sambungkan).
3. Owner memblokir akun dan mencabut semua sesinya.
Kriteria selesai:
- [ ] Sesi yang dicabut ditolak pada permintaan berikutnya (AKS-04)
- [ ] Penguncian setelah 5 kali gagal teruji (AKS-06)
- [ ] KB-S, KB-G
Bergantung pada: TASK-010

#### TASK-012: Verifikasi dua langkah
Fitur: F-011
Tujuan: TOTP wajib untuk Owner dan Manager.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/modul/akses/`
Langkah:
1. Pendaftaran TOTP dengan kode QR dan kode cadangan sekali pakai (disimpan sebagai hash).
2. Login peran `OWNER` dan `MANAGER` ditolak tanpa kode TOTP yang benar.
Kriteria selesai:
- [ ] Tes: tanpa kode ditolak, kode salah ditolak, kode benar diterima, kode cadangan hanya sekali (AKS-03)
- [ ] KB-S, KB-G
Bergantung pada: TASK-011

#### TASK-013: Pemeriksa hak akses per endpoint
Fitur: F-013
Tujuan: Setiap endpoint memeriksa peran di server dengan satu mekanisme.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices
Berkas/area: `server/src/modul/akses/izin.ts`
Langkah:
1. Fungsi pembungkus endpoint yang mewajibkan deklarasi hak akses; endpoint tanpa deklarasi gagal di tes.
2. Tes matriks: untuk setiap endpoint, setiap peran yang tidak berhak mendapat 403.
3. Aturan data milik sendiri (karyawan hanya melihat slip dan absensinya sendiri) disiapkan sebagai fungsi bantu.
Kriteria selesai:
- [ ] Tes yang memindai semua endpoint dan gagal bila ada endpoint tanpa deklarasi hak akses (AKS-05, R11)
- [ ] KB-S, KB-G
Bergantung pada: TASK-011

#### TASK-014: Jejak audit append-only
Fitur: F-014
Tujuan: Satu cara mencatat tindakan sensitif yang tidak bisa diubah siapa pun.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/audit/`
Langkah:
1. Tabel `jejak_audit` dengan pemicu yang menolak `UPDATE` dan `DELETE`.
2. Fungsi `catatAudit()` yang wajib dipanggil di dalam transaksi yang sama dengan tindakan.
3. Endpoint pencarian untuk Owner dan Manager (per orang, objek, rentang tanggal).
Kriteria selesai:
- [x] `UPDATE`/`DELETE` pada `jejak_audit` ditolak basis data (APV-04)
- [x] Bila tindakan gagal, catatan audit ikut batal (satu transaksi)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-013

#### TASK-015: Pengaturan sistem dengan riwayat
Fitur: F-015
Tujuan: Semua angka bisnis yang bisa berubah disimpan di pengaturan.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pengaturan/`
Langkah:
1. Tabel `pengaturan` (kunci, nilai bertipe, tanggal berlaku) dan `riwayat_pengaturan`.
2. Nilai awal dari keputusan Owner: persen DP 5000 bp, batas persetujuan Rp30.000, tindak lanjut 1 hari, jatah revisi cetak 3 dan desain 3D 2. Nilai yang belum diputuskan dibiarkan kosong.
3. Fungsi `ambilPengaturan(kunci, tanggal)` yang mengembalikan nilai yang berlaku pada tanggal transaksi.
4. Daftar pengaturan kosong untuk ringkasan Owner (PGT-03).
Kriteria selesai:
- [ ] Transaksi lama tetap memakai nilai lama setelah pengaturan diubah (PGT-02)
- [ ] Fitur yang membutuhkan pengaturan kosong menolak dengan pesan yang menyebut pengaturannya (PGT-03)
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-014

#### TASK-016: Antrean persetujuan
Fitur: F-016
Tujuan: Satu mekanisme persetujuan untuk diskon, harga, refund, void, pembatalan, dan lainnya.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/persetujuan/`
Langkah:
1. Tabel `persetujuan` dan `langkah_persetujuan` dengan `CHECK` pemohon ≠ penyetuju.
2. Jenis persetujuan dari `docs/workflow-tim.md` bagian 6 dan blueprint bagian 9; batas nominal dari pengaturan.
3. Pemanggil (misalnya penawaran) menunggu status `DISETUJUI` sebelum lanjut; notifikasi ke Owner disiapkan sebagai kejadian.
Kriteria selesai:
- [x] Pemohon tidak bisa menyetujui permintaannya sendiri (APV-02, R09): server dan `CHECK` basis data
- [x] Nilai di atas batas masuk antrean; di bawah batas tidak (APV-01)
- [x] KB-S, KB-D, KB-G
- [x] KB-K: layar web persetujuan dan pengaturan tersambung ke API; layar pengguna web menunggu endpoint kelola pengguna (N45 j)
Bergantung pada: TASK-015

#### TASK-017: Login, PIN, dan sidik jari Android
Fitur: F-010
Tujuan: Masuk ke aplikasi internal dengan aman dan cepat.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/akses/`, `android/core/jaringan/`
Langkah:
1. Layar login, pendaftaran PIN 6 angka, dan buka dengan BiometricPrompt.
2. Token disimpan terenkripsi; sesi dicabut membawa pengguna ke layar login dengan pesan jelas.
3. Layar TOTP untuk Owner dan Manager.
Kriteria selesai:
- [x] Alur login, PIN, sidik jari, dan sesi dicabut teruji (tes unit `PengelolaAkses`, 20 uji layar `GerbangAksesTest`, dan uji ujung ke ujung `UjiAksesAplikasiTest` di aplikasi internal)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus: ktlint, detekt, 217 tes unit, build debug; tangkapan layar emulator HP, tablet, dan mode gelap di `docs/tangkapan-layar/task-017/`; sidik jari dicoba di emulator dengan sidik jari terdaftar; uji di HP asli dan tablet serta tinjauan Owner belum)
- [x] KB-F (tahap frontend: data contoh sesuai kontrak `akses` di `server/src/kontrak/akses/`; disetujui Owner 8 Desember 2026 di PR #13. Keputusan N9–N15 dan D11–D12 tetap terbuka)
Bergantung pada: TASK-009, TASK-007

#### TASK-018: Layar pengguna, pengaturan, persetujuan (web)
Fitur: F-012, F-015, F-016
Tujuan: Owner mengelola akun, pengaturan, dan persetujuan dari komputer.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/pengguna`, `.../pengaturan`, `.../persetujuan`
Langkah:
1. Daftar dan formulir pengguna, peran, blokir, nonaktifkan.
2. Layar pengaturan dengan riwayat perubahan.
3. Antrean persetujuan dengan detail, setuju atau tolak dengan alasan.
Kriteria selesai:
- [ ] Pengguna dan Pengaturan hanya bisa dibuka Owner; antrean persetujuan hanya Owner, Manager, dan Admin (keputusan N16; tes Playwright)
- [ ] KB-S, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-017, TASK-008

#### TASK-019: Master satuan dan konversi
Fitur: F-017
Tujuan: Satuan resmi dan konversi terverifikasi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/satuan`
Langkah:
1. Tabel `satuan` dengan data awal semua kode di `02-master-satuan.md` bagian 2 ditambah `BLOK`.
2. Tabel `konversi_satuan` terikat bahan atau kemasan, pembilang dan penyebut bilangan bulat.
3. Endpoint baca untuk semua peran internal; ubah hanya Owner dan Manager.
Kriteria selesai:
- [x] Kode satuan ganda ditolak; konversi tanpa bahan atau kemasan ditolak (MST-01, MST-04)
- [x] KB-S, KB-D, KB-G

Catatan pelaksanaan (13 Desember 2026): migrasi 0011 (tabel `satuan`, `bahan` minimal, `konversi_satuan`), 0012 (19 satuan awal), 0013 (Manager MST KELOLA, N30); `GET /api/v1/master/satuan` untuk semua peran internal yang masuk. Satuan baru ditambahkan lewat migrasi setelah keputusan Owner (A3), bukan lewat layar, sehingga belum ada endpoint ubah satuan. Konversi dijaga di basis data (terikat acuan, pecahan bulat, nilai tidak bisa diubah); endpoint dan layar konversi dibuat bersama layar bahan di modul stok. Kemasan produk (misalnya 1 blok = 50 lembar) ditambahkan ke batasan acuan di TASK-020.
Bergantung pada: TASK-023

#### TASK-020: Master produk dan data awal P01–W06
Fitur: F-018
Tujuan: Katalog produk dua jalur dengan validasi aktivasi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/produk`
Langkah:
1. Tabel `kategori`, `produk`, `varian_produk` sesuai MST-02 (MOQ dan kelipatan terpisah; jalur `CETAK`/`PROYEK`; penanda "boleh kasir").
2. Data awal P01–P12 dan W01–W06 berstatus `DRAF` dengan MOQ dan durasi dari MST-06; tanpa harga.
3. Aktivasi lewat persetujuan Owner dan checklist validasi `02-master-satuan.md` bagian 9.
4. Hapus hanya bila belum dipakai transaksi; selain itu nonaktifkan.
Kriteria selesai:
- [x] Produk tanpa satuan jual atau MOQ tidak bisa diaktifkan (MST-03)
- [x] Data awal 18 produk terisi dengan nilai sesuai keputusan B1–B8
- [x] KB-S, KB-D, KB-G

Catatan pelaksanaan (13 Desember 2026): migrasi 0014 (kunci idempotensi, dipakai semua endpoint ubah berikutnya), 0015 (`produk`, `varian_produk`, `konfirmasi_produk`; konversi kini bisa terikat kemasan varian), 0016 (18 produk Draf tanpa harga + konversi 1 blok = 50 lembar, keputusan A4). Endpoint daftar, detail, ubah, konfirmasi checklist, dan status produk memakai aturan murni `src/modul/master/katalog.ts` yang sama dengan layar TASK-023. Kategori disimpan sebagai teks seperti kontrak dan layar; tabel `kategori` dibuat bila ada layar pengelolaan kategori. Langkah 4 (hapus): belum ada tabel transaksi, jadi belum ada endpoint hapus; produk dan varian hanya dinonaktifkan dan basis data menolak penghapusan yang masih dirujuk.
Bergantung pada: TASK-019

#### TASK-021: Daftar harga dan kalkulator harga
Fitur: F-019, F-020
Tujuan: Harga resmi dengan riwayat dan kalkulator yang menolak jumlah tidak sah.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/harga`
Langkah:
1. Tabel `daftar_harga` dan `item_daftar_harga` (per produk, varian, rentang jumlah); perubahan lewat persetujuan; harga lama tersimpan.
2. Fungsi kalkulator murni (tanpa basis data) untuk banner (luas), stiker (lembar), dan jumlah; validasi MOQ dan kelipatan (R14).
3. Pembulatan memakai pengaturan **[N4]**; sampai diputuskan, pakai nilai sementara "ke rupiah terdekat" yang ditandai jelas di pengaturan.
4. Produk tanpa harga ditandai "harga lewat penawaran" (MST-08).
Kriteria selesai:
- [x] Tes tabel contoh: banner 300 × 100 cm, stiker A3, kaos DTF 1 pcs (ditolak), nota 40 blok (diterima)
- [x] Tidak ada perhitungan uang dengan angka desimal
- [x] KB-S, KB-D, KB-G
- [x] KB-K untuk layar web TASK-023 (sumber `api`); layar Android TASK-022 memakai `PabrikRepositori.katalog()` (sumber `API` atau `CONTOH`)

Catatan pelaksanaan (13 Desember 2026): migrasi 0017 (`daftar_harga` tidak bisa dihapus dan tidak bisa diubah setelah diputuskan; `item_daftar_harga` append-only; pemohon bukan penyetuju kecuali harga langsung dari Owner, N30). Endpoint ajukan harga dan keputusan Owner. Kalkulator murni `src/modul/master/kalkulator.ts`: luas dalam cm² bilangan bulat, pembulatan sekali di akhir. Pembulatan sementara "ke rupiah terdekat, setengah ke atas" ditandai `PEMBULATAN_HARGA_SEMENTARA` sampai N4 diputuskan; belum dimasukkan ke tabel pengaturan karena kelompok dan layar pengaturannya belum ada, dipindah ke pengaturan setelah N4. Belum ada produk banner (bersatuan M2) di data awal, jadi tes banner memakai produk uji. Layar `/katalog` memakai layanan server saat `NEXT_PUBLIC_SUMBER_DATA=api`, dengan pelaku dari sesi login; data contoh tetap untuk tes dan tinjauan. Web manajemen belum punya halaman masuk, jadi mode `api` baru bisa dipakai setelah TASK-143.
Bergantung pada: TASK-020

#### TASK-022: Layar katalog dan kalkulator Android
Fitur: F-018, F-020
Tujuan: Tim melihat produk dan menghitung harga dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/katalog/`
Langkah:
1. Daftar produk dengan saring jalur dan kategori; detail produk dengan MOQ, durasi, varian.
2. Kalkulator dengan isian ukuran dan jumlah; pesan galat bila di bawah MOQ.
Kriteria selesai:
- [x] Harga yang tampil sama dengan hasil server untuk tabel contoh TASK-021: rumus `core/data/.../katalog/KalkulatorHarga.kt`, tes `KalkulatorHargaTest` memakai tabel yang sama dengan `kalkulator.test.ts`
- [x] KB-A, KB-L, KB-G: ktlint, detekt, tes unit dan tes antarmuka Compose lulus di lokal; GitHub Actions menunggu PR
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner): layar memakai kontrak `master` dan sudah tersambung ke `GET /api/v1/master/produk`; menunggu tinjauan Owner
Bergantung pada: TASK-071 (jalur cepat POS; semula TASK-016)

Catatan pengerjaan (13 Desember 2026): modul `android/fitur/katalog/`, dibuka dari menu Lainnya → Data → Katalog & harga (keputusan N36). Daftar disaring jalur, kategori, dan kata cari; detail menampilkan varian dengan MOQ dan kelipatan, daftar harga berlaku, dan kalkulator (ukuran untuk satuan M2, jumlah untuk yang lain) yang menolak jumlah di bawah MOQ. Nilai yang belum diberikan Owner tampil "Belum diatur". Belum diuji di HP dan tablet asli.

#### TASK-023: Layar master produk dan harga (web)
Fitur: F-018, F-019
Tujuan: Owner dan Manager mengelola produk, varian, harga, dan aktivasi.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/produk`
Langkah:
1. Tabel produk, formulir produk dan varian, checklist aktivasi.
2. Formulir harga yang mengirim permintaan persetujuan; riwayat harga.
Kriteria selesai:
- [x] Perubahan harga tidak berlaku sebelum disetujui Owner (MST-05): tes `src/modul/master/katalog.test.ts` dan `tes/e2e/katalog.spec.ts`
- [x] KB-S, KB-L, KB-G: GitHub Actions hijau di PR #34
- [x] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner): kontrak `src/kontrak/master`, layar `/katalog`; disetujui Owner 13 Desember 2026 bersama keputusan N30. Layar dipoles dengan Unslop Anything (laporan `.unslop-anything/visits/`)
Bergantung pada: TASK-022 (jalur cepat POS)

Catatan pengerjaan (13 Desember 2026): layar web dibuat lebih dulu daripada TASK-022 Android karena jalur toko butuh katalog. Data awal 18 produk ada di `server/src/modul/master/data-awal.ts` (MOQ dan durasi dari B1–B8 dan A4); nilai yang belum diberikan Owner tetap kosong dan tampil "Belum diatur". Tidak ada harga di data awal.

#### TASK-024: Data pelanggan (server)
Fitur: F-021
Tujuan: Data pelanggan minimal dengan izin dan perlindungan privasi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pelanggan`
Langkah:
1. Tabel `pelanggan`, `alamat_pelanggan`, `izin_pelanggan`, `saldo_pelanggan` (PLG-01, PLG-03).
2. Peringatan nomor WhatsApp ganda; normalisasi nomor ke format `62…`.
3. Anonimisasi atas permintaan (PLG-05); pembatasan kolom per peran (PLG-06).
Kriteria selesai:
- [x] Anonimisasi menghapus data pribadi tetapi transaksi tetap utuh
- [x] Peran `PRODUKSI` tidak menerima nomor HP pelanggan
- [ ] KB-S, KB-D, KB-G — KB-S dan KB-D lulus di lokal; KB-G menunggu GitHub Actions di pull request
- [ ] KB-K (tahap backend: layar TASK-025a dan TASK-025b tersambung ke API, tes kontrak lulus) — layar web TASK-025a dan layar Android TASK-025b tersambung, tes kontrak Android lulus; menunggu uji ujung ke ujung dengan server
Bergantung pada: TASK-025a

#### TASK-025a: Layar pelanggan web
Fitur: F-021
Tujuan: Ayura mengelola dan Ananda melihat pelanggan dari komputer (keputusan N33).
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, UI UX Pro Max (membaca `docs/desain/`), Unslop Anything
Berkas/area: `server/src/kontrak/pelanggan`, `server/src/app/(kelola)/pelanggan`
Langkah:
1. Kontrak API pelanggan dan data contoh (dipakai juga oleh TASK-025b dan dipenuhi TASK-024).
2. Daftar dengan pencarian nama atau nomor, detail dengan riwayat, formulir dengan izin terpisah dan sumber pelanggan.
3. Simpan titik lokasi dari tautan Google Maps yang ditempel.
Kriteria selesai:
- [x] Peringatan duplikat muncul saat nomor sudah ada (PLG-02)
- [ ] KB-S, KB-L, KB-G — lint, tsc, 1442 tes unit, audit, dan 113 tes Playwright lulus di lokal; menunggu GitHub Actions, tangkapan layar, dan uji manual di Chrome
- [x] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner 13 Desember 2026)
Bergantung pada: TASK-021

#### TASK-025b: Layar pelanggan Android
Fitur: F-021
Tujuan: Ayura mengelola dan Ananda melihat pelanggan dari HP (keputusan N33).
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pelanggan/`
Langkah:
1. Layar daftar, detail, dan formulir yang sama dengan TASK-025a, memakai kontrak `pelanggan` yang sudah ada.
2. Simpan titik lokasi dari tautan Google Maps yang ditempel.
Kriteria selesai:
- [x] Peringatan duplikat muncul saat nomor sudah ada (PLG-02)
- [ ] KB-A, KB-L, KB-G — ktlint, detekt, 315 tes unit dan Compose, dan assembleDebug lulus di lokal; menunggu GitHub Actions dan uji di HP asli dan tablet
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner) — tangkapan layar siap ditinjau; repositori API (`ApiPelangganRepository`) sudah tersambung ke endpoint TASK-024
Bergantung pada: TASK-025a

#### TASK-029: Testing gelombang G1
Fitur: semua fitur G1
Tujuan: Membuktikan seluruh fitur G1 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur akun, katalog, kalkulator, pelanggan (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U18, U19 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v0.1.0`.
Kriteria selesai:
- [x] Semua tes ujung ke ujung dan regresi lulus (`docs/uji/uat-g1.md`)
- [ ] Hasil uji manual HP dan tablet tercatat (daftar centang di `docs/uji/uat-g1.md`, menunggu Owner)
- [x] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy"): ditandai siap deploy
- [x] KB-G
Bergantung pada: TASK-024

---

### G2 Uang aman

#### TASK-030: Inquiry dan survei lokasi
Fitur: F-030
Tujuan: Brief pelanggan tercatat lengkap sebelum penawaran.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/penjualan/inquiry`
Langkah:
1. Tabel `inquiry` (butir brief SOP bagian 3, sumber pelanggan, daftar pertanyaan terbuka) dan `survei` (jadwal, petugas, hasil ukur, foto, titik Google Maps).
2. Endpoint buat, ubah, tugaskan survei ke Heru.
Kriteria selesai:
- [x] Inquiry tanpa pelanggan atau produk ditolak; survei hanya untuk item Jalur Proyek (PSN-10)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-039

#### TASK-031: Penawaran berversi, diskon, termin
Fitur: F-031
Tujuan: Penawaran lengkap sesuai SOP yang terkunci setelah dikirim.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/penjualan/penawaran`
Langkah:
1. Tabel `penawaran`, `versi_penawaran`, `item_penawaran` (salinan spesifikasi dan harga), `termin_penawaran`.
2. Status PRD 5.3; diskon atau harga custom di atas batas membuat permintaan persetujuan dan menahan pengiriman.
3. Termin Jalur Proyek wajib berjumlah 10.000 bp; Jalur Cetak memakai persen DP dari pengaturan.
4. Jatah revisi per item dari pengaturan; ketentuan pembatalan G2 tercantum.
5. Pekerjaan terjadwal: pengingat tindak lanjut setelah batas waktu; ubah ke `KEDALUWARSA` setelah masa berlaku (isian per penawaran sampai N2).
Kriteria selesai:
- [x] Versi terkirim tidak bisa diubah; perubahan membuat versi baru (PNW-04)
- [x] Penawaran gabungan cetak dan proyek bisa dibuat (PNW-02)
- [x] Termin yang totalnya bukan 100% ditolak (PNW-05)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-030

#### TASK-032: PDF dokumen berkop
Fitur: F-032
Tujuan: Penawaran (dan nanti invoice, kuitansi, slip) sebagai PDF berkop DAD.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/modul/dokumen/`
Langkah:
1. Templat kop: logo (PNG sementara sampai H1), alamat, WhatsApp, kode QR Google Maps, akun media sosial dari pengaturan.
2. Templat penawaran dengan semua butir PNW-01; huruf Plus Jakarta Sans dengan angka tabular.
3. Tes isi PDF (teks yang diekstrak) untuk butir wajib.
Kriteria selesai:
- [x] PDF memuat semua butir wajib PNW-01 dan ketentuan DP tidak dikembalikan
- [x] KB-S, KB-G
Bergantung pada: TASK-031

#### TASK-033: Tautan pelanggan dan persetujuan penawaran
Fitur: F-033
Tujuan: Pelanggan menyetujui atau menolak penawaran tanpa akun.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices
Berkas/area: `server/src/modul/tautan`, `server/src/app/(tautan)/p/[kode]/` (halaman di `/p/`, keputusan N51)
Langkah:
1. Tabel `tautan_pelanggan`: kode acak 128 bit, disimpan sebagai hash, bisa dicabut dan dibuat ulang.
2. Halaman penawaran ramah HP: rincian, termin, masa berlaku, tombol **Setuju** dan **Tolak** (dengan alasan).
3. Simpan versi, waktu, IP, perangkat saat setuju; pembatasan laju permintaan.
Kriteria selesai:
- [x] Kode salah atau dicabut menampilkan halaman tidak ditemukan tanpa membocorkan data
- [x] Persetujuan versi lama ditolak bila ada versi lebih baru
- [x] Rate limit teruji (TTS-06)
- [x] KB-S, KB-L, KB-G
- [x] KB-K (tahap backend: layar TASK-039 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-032

#### TASK-034: Pesanan dua jalur dan mesin status
Fitur: F-034
Tujuan: Pesanan dibuat dari penawaran yang disetujui dan hanya berpindah status lewat transisi sah.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pesanan`
Langkah:
1. Tabel `pesanan`, `item_pesanan` (salinan dari versi penawaran), `pekerjaan` per jalur.
2. Mesin status 12 status sesuai diagram PRD 5.2 sebagai tabel transisi; endpoint tindakan per transisi.
3. Status pesanan gabungan dihitung dari status pekerjaannya.
4. Penanda terlambat dihitung dari tenggat; daftar dengan saringan PSN-09.
Kriteria selesai:
- [x] Tes untuk setiap transisi sah dan contoh transisi tidak sah yang ditolak (PSN-02)
- [x] Masuk `PROSES_DESAIN`/`PRODUKSI` tanpa DP terverifikasi ditolak (PSN-04, R06)
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-040 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-040

#### TASK-035: Penomoran dokumen dan invoice
Fitur: F-035
Tujuan: Invoice DP, termin, dan pelunasan dengan nomor berurutan yang tidak bisa dipakai ulang.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/keuangan/invoice`
Langkah:
1. Tabel penghitung nomor per jenis dokumen per tahun dengan kunci baris (R13).
2. Tabel `invoice`, `item_invoice`; status PRD 5.3; invoice terbit tidak bisa diubah (pemicu basis data).
3. Invoice DP otomatis saat penawaran disetujui; nominal dari persen DP atau termin 1.
4. Void lewat persetujuan Owner; nomor lama tetap tercatat.
5. PDF invoice memakai templat TASK-032, hanya menampilkan rekening resmi (G1; bila kosong, invoice tidak bisa diterbitkan).
Kriteria selesai:
- [x] Penerbitan bersamaan tidak menghasilkan nomor ganda (tes konkurensi)
- [x] Invoice terbit tidak bisa diubah; void tanpa persetujuan ditolak (BYR-02)
- [x] KB-S, KB-D, KB-G
Bergantung pada: TASK-042b

#### TASK-036: Pencatatan pembayaran dan alokasi
Fitur: F-036
Tujuan: Ayura mencatat pembayaran dengan bukti; uang selalu terhubung ke invoice.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/keuangan/pembayaran`
Langkah:
1. Tabel `pembayaran`, `alokasi_pembayaran`, `dana_belum_teridentifikasi`; metode dari BYR-03.
2. Endpoint catat dengan header `Idempotency-Key`; status `MENUNGGU_VERIFIKASI`.
3. Alokasi ke beberapa invoice dengan total ≤ nominal (R16); kelebihan menjadi saldo pelanggan.
4. Fungsi saldo pesanan BYR-11 di server.
Kriteria selesai:
- [x] Permintaan ganda dengan kunci idempotensi sama hanya tercatat sekali
- [x] Alokasi melebihi nominal ditolak; kasus 3–7 `alur-pembayaran.md` teruji
- [x] KB-S, KB-D, KB-G
Catatan N59: unggah bukti dan penyambungan layar menyusul (TASK-037, TASK-038); dana belum teridentifikasi baru tersedia lewat API.
Bergantung pada: TASK-035

#### TASK-037: Verifikasi pembayaran dua orang
Fitur: F-036
Tujuan: Pembayaran sah hanya setelah diverifikasi orang lain dari mutasi.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Code Review
Berkas/area: `server/src/modul/keuangan/pembayaran`
Langkah:
1. Endpoint verifikasi dan tolak (dengan alasan) untuk Manager; Owner untuk pembayaran yang dicatat Manager.
2. `CHECK (diverifikasi_oleh <> dicatat_oleh)` dan pemeriksaan server (R07).
3. Verifikasi memperbarui status invoice dan memicu transisi pesanan (DP → `PROSES_DESAIN`; pelunasan → `SIAP_DISERAHKAN`).
4. Kuitansi PDF terbit otomatis.
Kriteria selesai:
- [x] Pencatat yang sama ditolak di server dan basis data (BYR-05, U05)
- [x] DP terverifikasi menaikkan status pesanan; DP kurang tidak (persetujuan Owner untuk DP kurang di TASK-043, N53(f))
- [x] KB-S, KB-D, KB-G
Catatan N61: tunai diverifikasi lewat tutup kasir; kuitansi `KWT` terbit untuk pesanan proyek dan PDF-nya di `GET /api/v1/pembayaran/{id}/kuitansi/pdf`; jalur `MENUNGGU_DP → PRODUKSI` menunggu keputusan Owner.
Catatan N39 dan N42: pesanan kasir QRIS atau transfer berstatus `MENUNGGU_PELUNASAN`; verifikasi mutasinya memindahkan pesanan ke status dari `statusSetelahMutasiTerverifikasi()` di `server/src/modul/kasir/antrean.ts`: `PRODUKSI` (masuk antre) bila `pesanan.perlu_dikerjakan`, selain itu `SIAP_DISERAHKAN`.
Bergantung pada: TASK-036

#### TASK-038: Pembalik, nota kredit, refund
Fitur: F-037
Tujuan: Semua koreksi uang lewat transaksi baru yang merujuk transaksi asal.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Code Review
Berkas/area: `server/src/modul/keuangan/koreksi`
Langkah:
1. Pembalik pembayaran (`DIBALIK`) dengan alasan dan `merujuk_id`; tidak ada endpoint ubah atau hapus pembayaran.
2. Nota kredit merujuk invoice asal; refund dengan alur BYR-10 (Owner menyetujui nominal, Manager mentransfer dan mengunggah bukti).
3. Refund tunai dari laci ditolak.
Kriteria selesai:
- [x] Setelah pembalik, saldo benar dan catatan asal tetap terlihat (U10)
- [x] Pemicu basis data menolak `UPDATE`/`DELETE` pada nilai pembayaran (R02)
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-041, TASK-042a, TASK-042b tersambung ke API, tes kontrak lulus); foto bukti menyusul TASK-050
Bergantung pada: TASK-037

Catatan N62: dikerjakan dua bagian. TASK-038a (server): migrasi 0035 (`alasan_pembalik`, tabel `refund` terkunci), endpoint pembalik, ajukan refund, rincian refund, catat transfer, nota kredit PDF, dan daftar pembayaran, dengan tes U10, R02, refund dua orang, dan kursor. TASK-038b: menyambungkan layar web `/pembayaran` dan Android fitur pembayaran ke API (KB-K). Unggah bukti menyusul di TASK-050.

#### TASK-039: Layar inquiry dan penawaran Android
Fitur: F-030, F-031
Tujuan: Ayura membuat inquiry dan penawaran dari HP lalu mengirimnya.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/penawaran/`
Langkah:
1. Formulir inquiry bertahap; pilih produk dari katalog dengan kalkulator; item custom.
2. Penawaran: item, diskon (menampilkan status persetujuan), termin, masa berlaku; pratinjau PDF.
3. Tombol kirim tautan (sementara salin tautan; WhatsApp satu ketuk di TASK-059).
Kriteria selesai:
- [ ] Formulir setengah jadi tersimpan sebagai draf saat kembali
- [ ] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-029

#### TASK-040: Layar pesanan Android
Fitur: F-034
Tujuan: Semua peran melihat pesanan yang menjadi bagiannya.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pesanan/`
Langkah:
1. Daftar dengan chip status, tanda terlambat, saringan PSN-09, tarik untuk segarkan.
2. Detail dengan garis waktu status, item per jalur, pembayaran, dan tindakan sesuai peran.
Kriteria selesai:
- [x] Posisi gulir dan saringan pulih saat kembali dari detail
- [x] Tindakan yang tidak diizinkan peran tidak tampil, dan server tetap menolak bila dipanggil (penolakan server diuji di TASK-034)
- [x] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-033

#### TASK-041: Layar pembayaran dan verifikasi Android
Fitur: F-036, F-037
Tujuan: Ayura mencatat pembayaran dan Ananda memverifikasi dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pembayaran/`
Langkah:
1. Formulir catat pembayaran dengan foto bukti (unggah lewat antrean WorkManager) dan kunci idempotensi.
2. Antrean "Menunggu verifikasi" untuk Ananda; verifikasi atau tolak dengan alasan; animasi tanda berhasil dan getar.
3. Layar pembalik dan refund sesuai peran.
Kriteria selesai:
- [x] Ketukan ganda tidak menghasilkan dua pembayaran
- [x] Unggahan yang gagal terkirim ulang otomatis
- [x] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner) — data contoh selesai, menunggu persetujuan Owner
Bergantung pada: TASK-034

#### TASK-042a: Layar penawaran dan pesanan (web)
Fitur: F-031, F-034
Tujuan: Penawaran dan pesanan bisa dikelola penuh dari web manajemen.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/penawaran`, `.../pesanan`
Langkah:
1. Tabel dengan saring, urut, cari, halaman; detail dan tindakan setara Android, memakai kontrak dan modul server yang sudah ada (TASK-031, TASK-034).
   Catatan: urutan daftar tetap terbaru diubah lebih dulu dengan halaman kursor; menyusun inquiry dan penawaran dari web dipindah ke TASK-042c (N54).
Kriteria selesai:
- [x] Alur U01 bagian penawaran (kirim, tautan, versi baru) dan pesanan (buat dari penawaran disetujui, tindakan status, catatan) bisa dijalankan dari web (tes Playwright `penawaran.spec.ts`, `pesanan.spec.ts`)
- [x] KB-S, KB-L, KB-G
- [x] KB-F (tahap frontend: data contoh sesuai kontrak; persetujuan Owner di PR)
Bergantung pada: TASK-040, TASK-034

#### TASK-042c: Formulir inquiry dan penawaran (web)
Fitur: F-030, F-031
Tujuan: Admin bisa mencatat inquiry dan menyusun atau mengubah draf penawaran dari web manajemen, setara layar Android TASK-039.
Skill: Kerja Bertahap, Vercel React Best Practices, Stitch (N46)
Berkas/area: `server/src/app/(kelola)/penawaran`
Langkah:
1. Rancang formulir inquiry dan penawaran (baris per jalur, biaya tambahan, diskon, termin, masa berlaku, ketentuan) di Stitch.
2. Sambungkan ke kontrak `buatInquiry`, `ubahInquiry`, `buatPenawaran`, `ubahPenawaran` yang sudah dipenuhi server (TASK-030, TASK-031).
Kriteria selesai:
- [x] Alur U01 dari inquiry sampai penawaran terkirim bisa dijalankan sepenuhnya dari web (tes Playwright)
- [x] Formulir lulus uji navigasi kembali dan dialog buang perubahan
- [x] KB-S, KB-L, KB-G, KB-F
Catatan: item baru dari web selalu custom dan harga yang diketik disimpan MANUAL; pencarian produk katalog di formulir web menunggu kontrak pencarian katalog (N56).
Bergantung pada: TASK-042a

#### TASK-042b: Layar pembayaran dan verifikasi (web)
Fitur: F-036
Tujuan: Pembayaran dicatat dan diverifikasi dari web manajemen.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/pembayaran`
Langkah:
1. Tabel pembayaran dengan saring, urut, cari, halaman; tindakan setara Android.
2. Layar verifikasi dengan tampilan bukti berdampingan dengan rincian.
   Catatan: urutan antrean tetap terlama lebih dulu dengan halaman kursor; cari ditambahkan ke kontrak daftar; foto bukti baru keterangannya sampai TASK-050 (N57).
Kriteria selesai:
- [x] Alur U01 bagian pembayaran bisa dijalankan sepenuhnya dari web (tes Playwright `tes/e2e/pembayaran.spec.ts`)
- [x] KB-S, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-041 (kontrak pembayaran), TASK-042a

#### TASK-043: Perubahan order dan pembatalan
Fitur: F-038
Tujuan: Perubahan setelah disetujui dan pembatalan berjalan terkendali.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/pesanan/perubahan`, layar Android dan web terkait
Langkah:
1. `permintaan_perubahan` dengan penilaian dampak, penawaran revisi, persetujuan pelanggan, dan persetujuan Owner bila kenaikan di atas batas.
2. Pembatalan dengan alasan, ringkasan biaya yang sudah keluar, persetujuan Owner (kecuali penawaran ditolak atau kedaluwarsa), DP tidak dikembalikan.
3. Tombol di Android dan web.
Dipecah (N65): **TASK-043a** pembatalan (langkah 2 dan 3 untuk pembatalan; selesai, menunggu tinjauan Owner) dan **TASK-043b** permintaan perubahan order (langkah 1 dan 3 untuk perubahan). TASK-043b dipecah lagi (N67): **TASK-043b-1** server (tabel `perubahan_order`, kontrak, endpoint, invoice selisih DP; selesai, menunggu tinjauan Owner) dan **TASK-043b-2** layar web dan Android (Stitch dulu; selesai, menunggu tinjauan Owner). Owner memutuskan setiap perubahan order perlu persetujuan Owner.
Kriteria selesai:
- [x] U13 lulus (TASK-043a: tes integrasi server, Playwright web, tes Compose Android)
- [x] Perubahan tanpa persetujuan pelanggan tidak mengubah spesifikasi produksi (TASK-043b-1: `server/tes/integrasi/perubahan-order.test.ts`)
- [x] KB-S, KB-A, KB-L, KB-G (TASK-043a lulus; TASK-043b-1 server lulus; TASK-043b-2 layar web dan Android lulus: Playwright `server/tes/e2e/perubahan.spec.ts`, tes Compose `TampilanPerubahanTest`, tes ViewModel `PerubahanOrderViewModelTest`)
Bergantung pada: TASK-041, TASK-042a, TASK-042b

#### TASK-049: Testing gelombang G2
Fitur: semua fitur G2
Tujuan: Membuktikan seluruh fitur G2 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur penawaran, pesanan, invoice, pembayaran, pembatalan (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U05–U10, U13 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v0.2.0`.
Kriteria selesai:
- [x] Semua tes ujung ke ujung dan regresi lulus (`docs/uji/uat-g2.md`)
- [ ] Hasil uji manual HP dan tablet tercatat (daftar uji siap, menunggu Owner)
- [x] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy"): **siap deploy**
- [x] KB-G
Bergantung pada: TASK-043

#### TASK-049a: Id penawaran di respons API (temuan T-G2-01)
Fitur: F-033, F-034, F-035
Tujuan: Klien yang hanya memakai API (Android) bisa membuat pesanan dan invoice dari penawaran.
Skill: Kerja Bertahap, Superpowers
Berkas/area: `server/src/kontrak/penawaran/`, `server/src/modul/penjualan/penawaran/`, `android/core/data/.../penawaran/`
Langkah:
1. Tambahkan `penawaranId` (id penawaran, bukan id versi) pada respons penawaran dan contoh kontrak.
2. Samakan model Android.
3. `server/tes/integrasi/uat-g2.test.ts` memakai `penawaranId` dari API, bukan `bacaKonteksPenawaran`.
Kriteria selesai:
- [x] Respons penawaran memuat `penawaranId` dan tes kontrak lulus
- [x] Tes UAT G2 memakai id dari API
Bergantung pada: TASK-049

---

### G3 Alur kerja

#### TASK-050: Penyimpanan berkas dan unggah file pelanggan
Fitur: F-050
Tujuan: File asli pelanggan dan foto kerja tersimpan aman.
Skill: Kerja Bertahap, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/berkas`, `server/src/modul/tautan/unggah.ts`, `server/src/app/(tautan)/u/[kode]`, migrasi 0039
Langkah:
1. Antarmuka `PenyimpananBerkas` dengan implementasi disk lokal (bisa diganti penyimpanan S3-compatible nanti).
2. Tabel `berkas` (pemilik objek, jenis, ukuran, hash); periksa jenis dan ukuran (batas dari pengaturan).
3. Halaman unggah di tautan pelanggan; unduh lewat URL bertanda tangan berumur pendek.
Kriteria selesai:
- [x] Jenis file berbahaya dan ukuran berlebih ditolak
- [x] File tidak bisa diakses tanpa hak atau tautan yang sah
- [x] KB-S, KB-D, KB-G
Catatan N69: jenis berkas ditentukan dari isinya; batas dari pengaturan toko bagian Unggahan (20 MB teknis selama Owner belum mengatur); tautan `/u/{kode}` satu aktif per pesanan; staf membuka berkas dengan hak DSN LIHAT, pelanggan lewat URL bertanda tangan 5 menit. Desain Stitch: `docs/desain/stitch/TASK-050.md`.
Bergantung pada: TASK-055

#### TASK-051: Desain berversi dan jatah revisi
Fitur: F-051
Tujuan: Persetujuan desain sah dan revisi terhitung.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/desain`
Langkah:
1. Tabel `versi_desain`, `catatan_revisi`; status PRD 5.3.
2. Kirim draf, setuju atau minta revisi di tautan; hitung revisi terhadap jatah; revisi berlebih memerlukan biaya tambahan yang disetujui pelanggan.
3. Persetujuan menyimpan versi, waktu, IP, perangkat; versi disetujui menjadi file final.
4. Checklist cek file siap cetak (DSN-05).
Kriteria selesai:
- [x] U11 lulus (revisi keempat produk cetak meminta biaya tambahan)
- [x] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-055 tersambung ke API, tes kontrak lulus) — respons server lulus skema kontrak `desain` dan `desain-pelanggan`; sambungan Android (pengganti repositori contoh desain) menyusul
Catatan N71 (15 Desember 2026): migrasi 0041 (`pekerjaan_desain`, `versi_desain`, `berkas_versi_desain`, `keputusan_desain`), keputusan pelanggan lewat tautan jenis DESAIN (`/d/{kode}`; halaman pelanggan di TASK-058), biaya revisi tambahan lewat alur perubahan order, `MULAI_PRODUKSI` dari tahap desain menunggu desain final.
Bergantung pada: TASK-050

#### TASK-052: SPK dan antrean produksi (server)
Fitur: F-052
Tujuan: SPK hanya terbit bila syarat terpenuhi dan progres tercatat.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/produksi`
Langkah:
1. Tabel `spk`, `tahap_spk`, `log_produksi`, `foto_progres`; syarat SPK-01.
2. Antrean cetak per tenggat; antrean proyek per tahap; tugaskan ke Bima atau Heru dan tim.
3. Tindakan hentikan dan minta klarifikasi (SPK-06).
Kriteria selesai:
- [x] SPK sebelum DP terverifikasi atau sebelum desain disetujui ditolak (U06)
- [x] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-056 tersambung ke API, tes kontrak lulus) — respons server lulus skema kontrak `spk`; sambungan Android (pengganti `FakeSpkRepository`) menyusul
Catatan N70 (15 Desember 2026): SPK terbit otomatis saat `MULAI_PRODUKSI` (DP terverifikasi wajib), migrasi 0040, tahap terakhir selesai memindahkan pekerjaan ke QC, foto progres disimpan di `berkas`.
Bergantung pada: TASK-056

#### TASK-053: QC (server)
Fitur: F-053
Tujuan: Pemeriksaan hasil dengan checklist dan foto sebelum ditagih lunas.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/qc`
Langkah:
1. `templat_qc`, `butir_templat_qc` dengan data awal butir SOP bagian 10 per jenis produk.
2. `pemeriksaan_qc`; pemeriksa sesuai jalur (QC-02); foto wajib untuk Jalur Proyek dan custom.
3. Hasil `PERBAIKAN` membuat SPK perbaikan; `TOLAK` membuat permintaan keputusan Manager atau Owner; `LULUS` menerbitkan invoice pelunasan atau langsung `SIAP_DISERAHKAN` bila saldo nol.
Kriteria selesai:
- [x] U12 lulus; QC Jalur Proyek tanpa foto ditolak (`server/tes/integrasi/qc.test.ts`)
- [x] KB-S, KB-D, KB-G
- Catatan (N72): `PERBAIKAN` memakai SPK yang sama tanpa dokumen SPK perbaikan terpisah; tindak lanjut `TOLAK` dan angka toleransi menunggu Owner; layar Android QC (TASK-057) belum tersambung ke API.
Bergantung pada: TASK-057

#### TASK-054: Serah terima dan instalasi (server)
Fitur: F-054
Tujuan: Barang hanya keluar setelah lunas, dengan bukti.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/serah-terima`
Langkah:
1. Tabel `serah_terima`, `item_serah_terima`, `log_instalasi`, `garansi`.
2. Pemeriksaan saldo nol (R08); cara ambil, ekspedisi dengan resi, atau instalasi; tanda tangan sebagai gambar.
3. Serah terima bertahap untuk pesanan gabungan; garansi mulai saat serah terima.
Kriteria selesai:
- [x] U07 lulus (saldo belum nol ditolak)
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-057 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-053
Catatan: keputusan N74. Lama garansi per produk, tempo yang disetujui Owner (G5), layar jadwal instalasi, dan penutupan pesanan (PSN-08) belum termasuk.

#### TASK-055: Layar desain Android
Fitur: F-051
Tujuan: Bima mengelola antrean desain dari HP atau tablet.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/desain/`
Langkah:
1. Antrean desain, unggah draf, lihat catatan revisi dan sisa jatah, tandai file final, checklist siap cetak.
Kriteria selesai:
- [x] Bima tidak melihat data pembayaran (kontrak desain tanpa data uang, dijaga tes kontrak server dan tes Android)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus: ktlint, detekt, 178 tes unit dan Compose; uji di HP asli dan tablet serta tinjauan Owner belum)
- [ ] KB-F (tahap frontend: kontrak dan data contoh sesuai, layar memakai repositori palsu; persetujuan Owner atas tampilan belum; keputusan N63)
Bergantung pada: TASK-049

#### TASK-056: Layar SPK dan antrean Android
Fitur: F-052
Tujuan: Pelaksana produksi memperbarui pekerjaan dan mengunggah foto progres.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/produksi/`
Langkah:
1. Antrean per peran, detail SPK, perbarui tahap, kendala, foto progres dengan CameraX lewat antrean unggah.
2. Tombol hentikan dan minta klarifikasi; tombol **Buka di Google Maps** untuk lokasi proyek.
Kriteria selesai:
- [x] Foto tetap terkirim setelah koneksi pulih (foto progres masuk antrean unggah WorkManager yang sama dengan foto bukti; dijaga tes `SpkRepositoryTest` dan `ProduksiViewModelTest`)
- [ ] KB-A, KB-L, KB-G (gerbang Android lulus: ktlint, detekt, 189 tes unit dan Compose; uji kamera di HP asli dan tablet serta tinjauan Owner belum)
- [ ] KB-F (tahap frontend: kontrak dan data contoh sesuai, layar memakai repositori palsu; persetujuan Owner atas tampilan belum; keputusan N64)
Bergantung pada: TASK-051

#### TASK-057: Layar QC dan serah terima Android
Fitur: F-053, F-054
Tujuan: Ayura dan Heru menjalankan QC dan serah terima dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/pascaproduksi/` (QC dan serah terima dalam satu modul, N66 k), `android/core/kamera/`
Langkah:
1. Checklist QC dengan foto wajib; hasil dan alasan.
2. Serah terima dengan tombol terkunci saat saldo belum nol (alasan ditampilkan), tanda tangan di layar, foto sebelum dan sesudah.
Kriteria selesai:
- [x] Tombol serah terima nonaktif dengan alasan saat saldo belum nol
- [x] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner) — data contoh sesuai kontrak sudah; menunggu persetujuan desain Owner (N66)
Bergantung pada: TASK-052

#### TASK-058: Tautan status lengkap
Fitur: F-055
Tujuan: Pelanggan melihat seluruh perjalanan pesanannya tanpa bertanya.
Skill: Kerja Bertahap, Vercel React Best Practices, Motion.dev Animations
Berkas/area: `server/src/app/s/[kode]/`
Langkah:
1. Semua bagian TTS-02: ringkasan, garis waktu (animasi garis progres), desain, foto progres, pembayaran dan unduhan, serah terima, bantuan.
2. Tidak menampilkan alamat lengkap (TTS-03); lokasi toko, ikon kanal, dan saat selesai tombol ulasan Google, testimoni, izin portofolio (TTS-05).
3. Status per item untuk pesanan gabungan.
Kriteria selesai:
- [x] Tes Playwright tampilan HP untuk setiap status pesanan (TASK-058b)
- [ ] KB-S, KB-L, KB-G
Bergantung pada: TASK-057

#### TASK-058b: Tautan status dari basis data (server)
Fitur: F-055
Tujuan: Halaman status pelanggan membaca data pesanan asli, bukan data contoh.
Skill: Kerja Bertahap, DAD Postgres, Database Migrations, Vercel React Best Practices
Berkas/area: `server/src/modul/status-pesanan/`, `server/src/app/api/v1/status/`, `server/src/app/api/v1/pesanan/[id]/tautan-status/`, `server/src/app/(toko)/toko/_data/repositori-status.ts`
Langkah:
1. Jenis tautan `STATUS` per pesanan (migrasi 0043); staf berhak kelola pesanan melihat dan membuat ulang tautan (TTS-01).
2. `GET /api/v1/status/{kode}` dan `POST /api/v1/status/lacak` dari basis data dengan pembatas laju per IP (TTS-06).
3. Halaman `/toko/status/{kode}` dan lacak memakai layanan yang sama saat sumber data `api`.
Kriteria selesai:
- [x] Tes integrasi: isi status tanpa data pribadi, dana hanya terverifikasi, status per item, desain, foto progres, lacak, pembatas laju, hak akses, audit
- [x] Tes Playwright tampilan HP untuk setiap status pesanan
- [x] KB-S, KB-G
Bergantung pada: TASK-058 (frontend), TASK-051, TASK-052

#### TASK-059: WhatsApp satu ketuk
Fitur: F-056
Tujuan: Pesan ke pelanggan terkirim dalam satu ketukan dan tercatat.
Skill: Kerja Bertahap, Material 3, Android Skills, Vercel React Best Practices
Berkas/area: `server/src/modul/komunikasi`, `android/core/umum/whatsapp`
Langkah:
1. Templat pesan per momen `workflow-pelanggan.md` bagian 3, bisa diubah Manager; variabel terisi otomatis.
2. Tombol **Kirim lewat WhatsApp** di Android dan web membuka `wa.me` dengan teks terisi; catat di `log_komunikasi`.
3. Antarmuka pengirim dipisah agar nanti bisa diganti WhatsApp Business Platform (NTF-06).
Kriteria selesai:
- [ ] Tautan `wa.me` terbentuk benar untuk nomor `62…` dan teks dengan karakter khusus
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-058

#### TASK-060: Notifikasi internal dan push
Fitur: F-057
Tujuan: Orang yang tepat tahu saat ada yang perlu dikerjakan.
Skill: Kerja Bertahap, Android Skills, Vercel React Best Practices
Berkas/area: `server/src/modul/notifikasi`, `android/fitur/notifikasi/`
Langkah:
1. Tabel `notifikasi`; kejadian di `workflow-tim.md` bagian 7 memicu notifikasi ke peran yang tertera.
2. Push lewat Firebase Cloud Messaging; tautan dalam ke layar terkait dengan induk logis.
3. Lencana dan daftar notifikasi; tandai dibaca.
Kriteria selesai:
- [ ] Tes: setiap kejadian menghasilkan notifikasi ke penerima yang benar saja
- [ ] Kembali dari layar yang dibuka lewat notifikasi menuju induk logis
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-059

#### TASK-061: Komplain dan garansi
Fitur: F-058
Tujuan: Keluhan pelanggan tertangani sampai tuntas dengan bukti.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Material 3, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/komplain`, `android/fitur/komplain/`
Langkah:
1. Tabel `komplain` dengan status PRD 5.3 dan klasifikasi KMP-02; masuk dari tautan status atau dicatat Ayura.
2. Tindakan oleh Manager, persetujuan Owner bila ada biaya; SPK perbaikan; tutup dengan bukti.
Kriteria selesai:
- [ ] Komplain tidak bisa ditutup tanpa bukti penyelesaian (KMP-04)
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-060

#### TASK-062: Checklist tutup pesanan
Fitur: F-059
Tujuan: Pesanan hanya ditutup bila semua dokumen dan saldo lengkap.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/pesanan/tutup`
Langkah:
1. Checklist SOP bagian 17 dihitung otomatis dari data; butir yang belum terpenuhi ditampilkan.
2. Hanya Manager yang bisa menutup; status `SELESAI`.
Kriteria selesai:
- [ ] Pesanan dengan butir belum lengkap tidak bisa ditutup (PSN-08)
- [ ] KB-S, KB-G
Bergantung pada: TASK-061

#### TASK-063: Layar alur kerja (web)
Fitur: F-051 sampai F-059
Tujuan: Desain, SPK, QC, serah terima, komplain, dan notifikasi tersedia di web manajemen.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/(kelola)/`
Langkah:
1. Layar setara Android untuk modul G3 dengan tabel dan saringan.
Kriteria selesai:
- [ ] U01–U03 bisa dijalankan dari web (tes Playwright)
- [ ] KB-S, KB-L, KB-G
Bergantung pada: TASK-062

#### TASK-069: Testing gelombang G3
Fitur: semua fitur G3
Tujuan: Membuktikan seluruh fitur G3 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur desain, SPK, QC, serah terima, tautan status, WhatsApp, komplain (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U01–U03, U06, U07, U11, U12 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v0.3.0`.
Kriteria selesai:
- [ ] Semua tes ujung ke ujung dan regresi lulus
- [ ] Hasil uji manual HP dan tablet tercatat
- [ ] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy")
- [ ] KB-G
Bergantung pada: TASK-063

---

### G4 Toko harian

#### TASK-070: Kasir (server)
Fitur: F-070
Tujuan: Transaksi tunai dan pesanan cepat tercatat tanpa celah.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/kasir`
Langkah:
1. `kasir_harian` dengan status PRD 5.3; transaksi tunai ditolak sebelum kasir dibuka.
2. Pesanan cepat untuk produk "boleh kasir": lunas di depan, tanpa penawaran dan DP (E3).
3. Tutup kasir: jumlah seharusnya, hasil hitung, selisih dengan alasan, verifikasi Manager (bukan pencatat).
4. `setoran_kas` dicocokkan dengan mutasi; pengeluaran dari laci ditolak (G6).
Kriteria selesai:
- [x] U04 dan U14 lulus di tingkat server (`server/tes/integrasi/kasir.test.ts`); uji di HP asli di TASK-070a
- [x] KB-S, KB-D, KB-G
- [x] KB-K (tahap backend: layar TASK-071, TASK-072 tersambung ke API, tes kontrak lulus)
- [ ] Langkah 4 (`setoran_kas`, pengeluaran laci) menunggu keputusan G6 dan G7 (N38 g)
Catatan jalur cepat POS: pesanan cepat dan pembayaran lunasnya dibuat di modul kasir dengan tabel yang nanti dipakai ulang oleh TASK-034 (pesanan), TASK-035 (penomoran), dan TASK-036 (pembayaran), bukan tabel terpisah yang harus dipindah.
Bergantung pada: TASK-072, TASK-014, TASK-021 (jalur cepat POS)

#### TASK-070a: Testing jalur cepat POS
Fitur: F-070, F-071, F-072
Tujuan: Kasir terbukti aman dipakai di toko sebelum deploy.
Skill: Kerja Bertahap, Superpowers
Berkas/area: tes ujung ke ujung server dan Android
Langkah:
1. Skenario UAT U04 (stempel di kasir) dan U14 (tutup kasir dengan selisih).
2. Jalur gagal: transaksi sebelum kasir dibuka, MOQ tidak terpenuhi, printer mati, internet putus saat bayar.
3. Uji manual di HP Android asli dan tablet toko dengan printer struk.
Kriteria selesai:
- [x] U04 dan U14 lulus ujung ke ujung (otomatis: `server/tes/integrasi/uat-jalur-cepat-pos.test.ts`; manual: `docs/uji/uat-jalur-cepat-pos.md`)
- [x] KB-G
Bergantung pada: TASK-070

#### TASK-114: Pelanggan di kasir
Fitur: F-070
Tujuan: Setiap transaksi kasir tahu siapa pelanggannya, untuk struk WhatsApp, riwayat, dan pesan ulang.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3, DAD Postgres
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`
Langkah:
1. Frontend: pilih pelanggan dari pencarian nama atau nomor WhatsApp, tambah pelanggan baru dalam satu lembar bawah, atau pilih "Pelanggan umum" tanpa data.
2. Backend: transaksi menyimpan rujukan pelanggan dan salinan nama serta nomor saat transaksi dibuat. Tabel pelanggan memakai tabel yang nanti dipakai TASK-024, bukan tabel terpisah.
3. Nomor WhatsApp hanya terlihat oleh peran yang berhak (`docs/workflow-pelanggan.md` bagian 8).
Kriteria selesai:
- [x] Transaksi tanpa pelanggan tetap bisa dengan "Pelanggan umum"
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N40)
Bergantung pada: TASK-070

#### TASK-115: Catatan pesanan kasir
Fitur: F-070
Tujuan: Isi stempel, nama di ID card, atau file desain tercatat di pesanan, tidak tercecer di chat.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`
Langkah:
1. Frontend: catatan per baris keranjang (teks stempel, ukuran huruf, warna tinta), foto dari kamera, dan lampiran file asli.
2. Backend: catatan dan lampiran tersimpan sebagai bagian salinan transaksi; berkas asli tanpa kompresi.
3. Produk yang wajib catatan (misalnya stempel) tidak bisa dibayar sebelum catatan terisi.
Kriteria selesai:
- [x] Catatan tampil di struk; di antrean produksi ditampilkan oleh TASK-116 dari `baris[].catatan`
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N41)
Catatan N41: foto dari kamera dan lampiran file asli dipindah ke TASK-115b karena butuh penyimpanan berkas TASK-050.
Bergantung pada: TASK-114

#### TASK-115b: Foto dan lampiran pesanan kasir
Fitur: F-070
Tujuan: Foto dari kamera dan file desain asli tersimpan bersama baris pesanan kasir, tanpa kompresi.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3, DAD Postgres
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`, `server/src/modul/berkas`
Langkah:
1. Frontend: tombol foto (kamera) dan lampiran file pada lembar catatan baris keranjang.
2. Backend: lampiran diunggah lewat penyimpanan berkas TASK-050 dan dirujuk dari baris pesanan; berkas asli tanpa kompresi.
Kriteria selesai:
- [ ] Lampiran terlihat di antrean pesanan kasir (layar TASK-116 sudah ada)
- [ ] KB-A, KB-L, KB-G, KB-F, KB-K
Bergantung pada: TASK-115, TASK-050

#### TASK-116: Antrean pesanan kasir dan status siap diambil
Fitur: F-070
Tujuan: Bima melihat pesanan kasir yang harus dicetak; Ayura tahu kapan barang siap diserahkan (`docs/workflow-tim.md` 4.1).
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Material 3
Berkas/area: `android/fitur/kasir/`, `android/app-internal/`, `server/src/modul/kasir`
Langkah:
1. Status pesanan kasir: dibayar → dikerjakan → diperiksa → siap diambil → diserahkan. Status mengikuti peran: Bima mengerjakan, Ayura memeriksa dan menyerahkan.
2. Nomor ambil pada struk; pencarian dengan nomor ambil di kasir.
3. Pesan WhatsApp "siap diambil" satu ketuk ke pelanggan yang punya nomor.
Kriteria selesai:
- [x] Serah terima tercatat dengan waktu dan petugas (`riwayat_tahap_pesanan` append-only dan jejak audit `PESANAN_DISERAHKAN`)
- [x] KB-A, KB-F, KB-K: ktlint, detekt, tes unit, tes antarmuka Compose; kontrak `kasir.antreanKasir` dan `kasir.ubahTahapAntreanKasir`; tes integrasi server
- [ ] KB-L: diuji di HP asli dan tablet; KB-G: GitHub Actions hijau dan tinjauan Owner
Catatan N39: pesanan kasir non-tunai baru boleh diserahkan setelah `SIAP_DISERAHKAN` (mutasi terverifikasi); serah terima memindahkannya ke `SELESAI`.
Catatan N42 (dikerjakan): produk ditandai "Perlu dikerjakan setelah dibayar di kasir" di master produk (bawaan tidak, Owner atau Manager mencentang per produk). Tunai berisi produk itu masuk antre (`PRODUKSI`); QRIS dan transfer `MENUNGGU_PELUNASAN` dengan tombol terkunci. Nomor ambil = bagian angka nomor pesanan (`PSN-2026-00012` → 12), tercetak besar di struk. Menu Produksi Android membuka antrean; layar kasir punya tombol Buka antrean. Kepala Produksi ditambahkan Owner 14 Desember 2026 (TASK-116b); Periklanan tidak mendapat antrean.
Bergantung pada: TASK-115

#### TASK-117: Batal (void) transaksi kasir
Fitur: F-070
Tujuan: Salah input bisa dikoreksi tanpa menghapus transaksi (aturan tidak ada tombol hapus).
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), DAD Postgres, Security and Hardening
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`
Langkah:
1. Void membuat transaksi pembalik yang merujuk transaksi asal, dengan alasan wajib.
2. Void perlu persetujuan: void oleh kasir disetujui Manager, void yang diajukan Manager disetujui Owner, Owner boleh menyetujui void siapa pun; pengaju tidak boleh menyetujui void-nya sendiri (N21, diputuskan 14 Desember 2026).
3. Uang tunai dikembalikan hanya untuk void di sesi kasir yang sama; refund setelah tutup kasir mengikuti `docs/alur-pembayaran.md` bagian 7 (tidak dari laci).
Kriteria selesai:
- [x] Transaksi asal tetap terlihat dengan tanda dibatalkan; tutup kasir menghitung void
- [x] Jejak audit mencatat siapa, kapan, alasan, dan penyetuju
- [x] KB-A, KB-L, KB-G, KB-F, KB-K
Bergantung pada: TASK-070, TASK-014

#### TASK-118: Terima pelunasan pesanan proyek di kasir
Fitur: F-070, F-036
Tujuan: Pelanggan pesanan besar yang datang ke toko bisa melunasi di kasir, dan sisa tagihan langsung terlihat.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), DAD Postgres
Berkas/area: `android/fitur/kasir/`, `server/src/modul/kasir`, `server/src/modul/pembayaran`
Langkah:
1. Cari pesanan dengan nomor pesanan atau nama pelanggan; tampilkan invoice terbuka dan sisa tagihan.
2. Pembayaran tunai masuk laci dan dialokasikan ke invoice; non-tunai menunggu verifikasi seperti biasa.
3. Pembayaran lebih menjadi saldo pelanggan (`docs/alur-pembayaran.md` bagian 6).
Kriteria selesai:
- [x] Tombol serah terima tetap terkunci sampai saldo nol (tes integrasi `pelunasan-kasir.test.ts`, tes tampilan `TampilanPelunasanTest`)
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N60; uji di HP asli dan tablet menunggu Owner)
Bergantung pada: TASK-036, TASK-070

#### TASK-119: Laporan harian kasir untuk Owner
Fitur: F-070
Tujuan: Owner melihat penjualan, metode bayar, selisih kas, dan void hari itu tanpa membuka setiap transaksi.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Data Visualization
Berkas/area: `server/src/modul/kasir`, web manajemen, `android/app-internal/`
Langkah:
1. Ringkasan per sesi kasir: jumlah transaksi, total per metode, produk terlaris, void, dan selisih tutup kasir.
2. Daftar non-tunai yang belum terverifikasi.
3. Ekspor ke spreadsheet.
Kriteria selesai:
- [x] Angka laporan sama dengan jumlah transaksi dan tutup kasir (tes integrasi `laporan-kasir.test.ts`)
- [x] KB-A, KB-L, KB-G, KB-F, KB-K (keputusan N44)
Bergantung pada: TASK-070, TASK-117

#### TASK-120: Pindai QR nomor pesanan di kasir
Fitur: F-070 (usulan Claude, disetujui Owner 10 Desember 2026)
Tujuan: Kasir menemukan pesanan dengan memindai QR di nota atau tautan status, tanpa mengetik nomor.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/kasir/`, nota dan tautan status
Langkah:
1. QR berisi nomor pesanan saja (bukan data pribadi) dicetak di nota dan tautan status.
2. Pindai dengan kamera di layar kasir; nomor tidak dikenal menampilkan pesan jelas.
3. Izin kamera diminta saat dipakai; tanpa izin, kasir tetap bisa mengetik nomor.
Kriteria selesai:
- [ ] QR rusak atau asing tidak membuka pesanan lain
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-116

#### TASK-121: Widget layar depan: omzet hari ini untuk Owner
Fitur: F-076 (usulan Claude, disetujui Owner 10 Desember 2026)
Tujuan: Owner melihat omzet dan DP menunggu verifikasi hari ini tanpa membuka aplikasi.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/app-internal/`
Langkah:
1. Widget (Jetpack Glance) hanya tampil untuk akun Owner yang masih masuk; keluar akun mengosongkan widget.
2. Angka diambil dari server berkala; saat luring tampil waktu pembaruan terakhir.
3. Pilihan menyembunyikan angka (privasi saat HP dilihat orang lain).
Kriteria selesai:
- [ ] Angka sama dengan laporan harian (TASK-119)
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-119

#### TASK-122: Target bulanan dan perbandingan bulan lalu
Fitur: F-076 (usulan Claude, disetujui Owner 10 Desember 2026)
Tujuan: Owner menetapkan target omzet bulanan dan melihat kemajuannya dibanding bulan lalu.
Skill: Kerja Bertahap, UI UX Pro Max (membaca `docs/desain/`), Data Visualization
Berkas/area: `server/src/modul/laporan`, web manajemen, `android/app-internal/`
Langkah:
1. Target diisi Owner di pengaturan (angka dari Owner, tidak diisi otomatis), tersimpan dengan riwayat.
2. Grafik kemajuan harian terhadap target dan terhadap bulan lalu.
Kriteria selesai:
- [ ] Angka sama dengan laporan pembayaran terverifikasi
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-119, TASK-015

#### TASK-071: Layar kasir Android
Dipecah (aturan 7): **TASK-071a** langkah 1 tanpa draf Room, langkah 2 tanpa tutup kasir, dan langkah 4, memakai data contoh di modul `fitur/kasir` (harga contoh, bukan harga resmi). **TASK-071b** sisanya: kontrak API kasir dan data contoh di `server/src/kontrak/kasir/`, draf keranjang di Room, tutup kasir, dan indikator KSR-05 (menunggu D4).
Fitur: F-070, F-072
Tujuan: Kasir cepat untuk Ayura, tanpa menunggu animasi.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/kasir/`
Langkah:
1. Buka kasir, keranjang dengan pencarian produk, varian, jumlah, validasi MOQ; draf keranjang di Room.
2. Pembayaran tunai atau non-tunai; tutup kasir.
3. Indikator dasar KSR-05: pesanan siap diambil, jatuh tempo hari ini, saldo pelanggan yang dilayani.
4. Tata letak tablet dua panel.
Kriteria selesai:
- [x] Keranjang selamat bila aplikasi ditutup; dialog konfirmasi saat kembali dari transaksi belum selesai
- [x] Tidak ada intro logo atau animasi penahan di layar kasir (KSR-09)
- [ ] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-017 (jalur cepat POS; semula TASK-069)

#### TASK-072: Cetak struk Bluetooth
Fitur: F-071
Tujuan: Struk tercetak dari printer Bluetooth yang sudah ada.
Skill: Kerja Bertahap, Android Skills
Berkas/area: `android/core/printer/`
Langkah:
1. Pemindaian dan pemasangan printer Bluetooth; izin Bluetooth sesuai versi Android.
2. Pembentuk perintah ESC/POS (teks, rata, garis, kode QR Google Maps) dengan tes unit atas byte yang dihasilkan.
3. Lebar kertas 58 atau 80 mm dipilih di pengaturan perangkat; cetak ulang struk.
4. Tautan struk lewat WhatsApp sebagai cadangan.
Kriteria selesai:
- [ ] Struk tercetak di printer toko (uji manual, foto di pull request): menunggu merek printer (D1) dan uji di toko
- [x] Gagal cetak menampilkan pesan dan pilihan cetak ulang, transaksi tetap tersimpan: tes `TampilanCetakStrukTest`
- [x] KB-A, KB-L, KB-G: ktlint, detekt, tes unit (byte ESC/POS di `core/printer`) dan tes antarmuka Compose lulus di lokal; GitHub Actions menunggu PR
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner): menunggu tinjauan Owner
Bergantung pada: TASK-071

Catatan pengerjaan (14 Desember 2026): modul `android/core/printer/` (perintah ESC/POS, tata letak struk 58/80 mm, printer Bluetooth SPP, penyimpan pilihan printer) dan tombol cetak di layar "Pembayaran tercatat". Kasir memilih printer yang sudah dipasangkan dan lebar kertas dari dialog "Printer struk"; gagal cetak menampilkan alasan, tombol "Cetak ulang", dan "Kirim struk lewat WhatsApp". Keputusan N37. Belum diuji di printer dan HP asli.

#### TASK-073: Absensi (server)
Fitur: F-073
Tujuan: Absen sah hanya di lokasi kerja, dengan privasi terjaga.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/absensi`
Langkah:
1. Tabel `karyawan` (dasar), `absensi`; jarak dihitung di server dari titik dan radius di pengaturan **[N3]**.
2. Absen proyek terhubung ke SPK survei atau instalasi.
3. Swafoto dan lokasi hanya untuk Manager dan Owner; akses tercatat di jejak audit.
4. Persetujuan pemberitahuan privasi tersimpan sebelum absen pertama.
Kriteria selesai:
- [ ] U15 lulus (di luar radius ditolak) dengan titik dan radius uji
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-074 tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-074

#### TASK-074: Layar absensi Android
Fitur: F-073
Tujuan: Absen cepat dari HP.
Skill: Kerja Bertahap, Material 3, Android Skills
Berkas/area: `android/fitur/absensi/`
Langkah:
1. Pemberitahuan privasi pertama kali; absen masuk dan pulang dengan CameraX dan lokasi sekali ambil.
2. Riwayat absensi milik sendiri.
Kriteria selesai:
- [ ] Lokasi tidak diambil di luar saat absen (tidak ada layanan latar belakang lokasi)
- [ ] KB-A, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-070

#### TASK-075: Izin, cuti, lembur, koreksi, rekap
Fitur: F-074
Tujuan: Pengajuan dan rekap kehadiran yang menjadi dasar gaji.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Material 3, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/`, `android/fitur/absensi/`, `server/src/app/(kelola)/absensi`
Langkah:
1. `pengajuan_izin`, `pengajuan_lembur` (sebelum jam lembur), `koreksi_absensi`; disetujui Manager.
2. Rekap bulanan per karyawan dan ekspor CSV.
3. Jam kerja dari pengaturan; peringatan bila jam normal mingguan di atas 40 jam **[N6]**.
Kriteria selesai:
- [ ] U16 lulus (lembur tanpa pengajuan tidak dihitung)
- [ ] KB-S, KB-D, KB-A, KB-L, KB-G
Bergantung pada: TASK-073

#### TASK-076: Checklist SOP harian
Fitur: F-075
Tujuan: SOP harian dijalankan dan terlihat.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Material 3, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sop`, `android/fitur/sop/`
Langkah:
1. `checklist_sop` dan `isian_checklist` dengan data awal tiga checklist `fitur-tambahan.md` bagian 3.
2. Butir wajib foto; pengingat untuk yang belum selesai; tutup toko diverifikasi Manager.
Kriteria selesai:
- [ ] Checklist dengan butir wajib foto tidak bisa diselesaikan tanpa foto
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-075

#### TASK-077: Ringkasan Owner dan laporan
Fitur: F-076
Tujuan: Owner dan Manager melihat kondisi usaha dalam satu layar.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, Material 3
Berkas/area: `server/src/modul/laporan`, `android/fitur/ringkasan/`, `server/src/app/(kelola)/ringkasan`
Langkah:
1. Kueri ringkasan LAP-01 (dengan indeks yang tepat), laporan harian SOP bagian 15, dan laporan pembayaran LAP-03.
2. Layar ringkasan dengan animasi angka odometer; pengaturan yang belum diisi tampil sebagai peringatan.
Kriteria selesai:
- [ ] Setiap angka bisa diketuk untuk melihat daftar transaksi sumbernya
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-076

#### TASK-078: Ekspor laporan dan uji rekonsiliasi
Fitur: F-077
Tujuan: Laporan bisa diekspor dan terbukti cocok dengan transaksi.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/laporan`
Langkah:
1. Ekspor PDF dan CSV.
2. Tes rekonsiliasi: total laporan sama dengan jumlah transaksi sumber pada data uji yang beragam (U21).
Kriteria selesai:
- [ ] Tes rekonsiliasi lulus
- [ ] KB-S, KB-G
Bergantung pada: TASK-077

#### TASK-079: Animasi wajib
Fitur: F-081
Tujuan: 11 animasi selain intro logo sesuai arah visual.
Skill: Kerja Bertahap, Material 3, Android Skills, Vercel React Best Practices, Motion.dev Animations
Berkas/area: `android/core/desain/animasi`, `server/src/gaya/`
Langkah:
1. Animasi 2–12 di `arah-visual.md` bagian 6 dengan durasi dari sistem desain.
2. Semua animasi mati bila pengaturan kurangi gerakan aktif.
Kriteria selesai:
- [ ] Tes: dengan kurangi gerakan aktif, tidak ada animasi berjalan
- [ ] KB-A, KB-S, KB-L, KB-G
Bergantung pada: TASK-078

#### TASK-080: Intro logo [menunggu keputusan H1]
Fitur: F-081
Tujuan: Intro logo dari berkas vektor asli.
Skill: Kerja Bertahap, Material 3
Berkas/area: `android/core/desain/animasi`
Langkah:
1. Pakai berkas vektor asli dari Owner; animasikan per bagian (ungu, teal, oranye). Dilarang menggambar ulang logo.
2. Sekali per hari, bisa dilewati satu ketukan, tidak tampil di kasir.
Kriteria selesai:
- [ ] Bentuk, warna, dan proporsi sama dengan berkas asli (perbandingan tangkapan layar)
- [ ] KB-A, KB-L, KB-G
Bergantung pada: TASK-079, keputusan H1

#### TASK-081: Cadangan harian dan uji pemulihan [menunggu keputusan N5]
Fitur: F-079
Tujuan: Data aman bila server rusak.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `scripts/cadangan/`, `docs/operasional/cadangan.md`
Langkah:
1. Skrip cadangan basis data (`pg_dump` terenkripsi) dan berkas, dikirim ke lokasi di luar server, disimpan minimal 30 hari.
2. Skrip pulihkan ke basis data uji; tes laporan cocok setelah pulih (U20).
3. Peringatan ke Owner bila cadangan gagal.
Kriteria selesai:
- [ ] Uji pemulihan tercatat berhasil
- [ ] KB-G
Bergantung pada: TASK-082, keputusan N5

#### TASK-082: Server staging, produksi, dan deploy otomatis [menunggu keputusan D2]
Fitur: F-080
Tujuan: Menyiapkan tahap deploy di `docs/alur-pengembangan.md`: staging otomatis setelah merge, produksi lewat rilis bertag dengan persetujuan Owner.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices, ci-cd-and-automation, observability-and-instrumentation, security-and-hardening
Berkas/area: `.github/workflows/deploy-staging.yml`, `.github/workflows/deploy-produksi.yml`, `docs/operasional/server.md`
Langkah:
1. Siapkan paket Hostinger yang diputuskan (kemungkinan VPS): Node.js, PostgreSQL, HTTPS, firewall, pengguna non-root. Staging dan produksi terpisah (basis data dan subdomain berbeda), staging hanya berisi data contoh.
2. GitHub Environment `staging` (otomatis) dan `produksi` (wajib persetujuan Surya); rahasia server disimpan di Environment, bukan di repositori.
3. Alur deploy staging setiap merge ke `main`: build, migrasi, jalankan ulang, cek `GET /api/v1/kesehatan`.
4. Alur deploy produksi dari tag `v*`: cadangan basis data dulu, migrasi, jalankan ulang, cek kesehatan, kembali ke rilis sebelumnya bila gagal.
5. Varian APK `staging` yang menunjuk server staging.
6. Catat biaya bulanan dan pastikan ≤ Rp500.000 (NFR-13).
Kriteria selesai:
- [ ] Merge ke `main` otomatis memperbarui staging; `GET /api/v1/kesehatan` hijau lewat HTTPS
- [ ] Deploy produksi tidak berjalan tanpa persetujuan Surya
- [ ] Uji kembali ke rilis sebelumnya berhasil
- [ ] KB-G
Bergantung pada: TASK-004, keputusan D2. **Kerjakan segera setelah D2 diputuskan**, boleh disisipkan di gelombang mana pun.

#### TASK-083: Rilis APK internal
Fitur: F-080
Tujuan: APK bertanda tangan untuk dibagikan ke HP tim.
Skill: Kerja Bertahap, Android Skills, observability-and-instrumentation
Berkas/area: `android/app-internal`, `docs/operasional/rilis-apk.md`
Langkah:
1. Kunci rilis dibuat dan dicadangkan aman (tidak di repositori); build rilis dengan R8.
2. Pemeriksaan versi minimum dari server; aplikasi lama diminta memperbarui.
3. Laporan crash diaktifkan.
Kriteria selesai:
- [ ] APK rilis terpasang di semua HP tim dan tablet
- [ ] KB-A, KB-G
Bergantung pada: TASK-082

#### TASK-084: UAT dan go-live
Fitur: semua fitur Wajib
Tujuan: Owner dan tim menguji dan menyetujui sistem sebelum dipakai resmi.
Skill: Kerja Bertahap, Superpowers, Security Audit, security-and-hardening, accessibility-engineering
Berkas/area: `docs/uat.md`
Langkah:
1. Buat `docs/uat.md` dari PRD 10.2 dengan kolom hasil, catatan, dan penguji.
2. Jalankan U01–U23 yang relevan bersama tim; setiap temuan menjadi task perbaikan.
3. Owner menyetujui master data, SOP, batas persetujuan, dan hasil UAT.
Kriteria selesai:
- [ ] Semua skenario relevan lulus dan disetujui Owner
- [ ] KB-G
Bergantung pada: TASK-083, TASK-081

---

### G5 Kelola usaha

#### TASK-090: Data karyawan dan pengaturan gaji
Fitur: F-090
Tujuan: Data karyawan dan semua tarif gaji bisa disetel Owner.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/gaji`
Langkah:
1. Lengkapi `karyawan` sesuai GAJ-01; peringatan upah di bawah UMK.
2. Pengaturan GAJ-02 dengan tanggal berlaku; UMK 2026 disimpan Rp3.229.958 (dibulatkan ke atas).
Kriteria selesai:
- [ ] Akhir training lebih dari 3 bulan ditolak
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-102

#### TASK-091: Hitung gaji dan peringatan [menunggu keputusan N4]
Fitur: F-091
Tujuan: Gaji dihitung tepat sesuai rumus dan aturan.
Skill: Kerja Bertahap, Superpowers
Berkas/area: `server/src/modul/sdm/gaji/hitung.ts`
Langkah:
1. Fungsi murni rumus `penggajian.md` bagian 4.3 dengan bilangan bulat; pembulatan dari pengaturan.
2. Tes tabel contoh: bulanan UMK penuh, 1 hari alpa, 3 jam lembur disetujui, pekerja harian, potongan melewati 50%.
3. Peringatan GAJ-08.
Kriteria selesai:
- [ ] Hasil tes sama dengan hitungan manual yang ditulis di tes (U17)
- [ ] KB-S, KB-G
Bergantung pada: TASK-090, keputusan N4

#### TASK-092: Periode gaji dan persetujuan
Fitur: F-092
Tujuan: Alur gaji dari tutup periode sampai dibayar.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/gaji`
Langkah:
1. `periode_gaji` dengan status PRD 5.3; tutup periode mengunci absensi dan lembur.
2. Draf otomatis, diperiksa Manager, disetujui Owner, pembayaran dicatat dengan bukti.
Kriteria selesai:
- [ ] Absensi periode tertutup tidak bisa diubah kecuali lewat koreksi yang disetujui
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-091

#### TASK-093: Slip gaji PDF
Fitur: F-093
Tujuan: Karyawan melihat dan mengunduh slip miliknya.
Skill: Kerja Bertahap, Vercel React Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/sdm/gaji/slip`
Langkah:
1. `slip_gaji`, `baris_slip_gaji`; slip terbit terkunci; slip koreksi merujuk slip asal.
2. PDF berisi semua butir `penggajian.md` bagian 4.5; setiap akses tercatat di jejak audit.
Kriteria selesai:
- [ ] Karyawan tidak bisa membuka slip orang lain (tes hak akses)
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-102 (gaji) tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-092

#### TASK-094: Master pendukung
Fitur: F-094
Tujuan: Data bahan, pemasok, mesin, area kerja, gudang, finishing.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/master/`
Langkah:
1. Tabel MST-10 dengan kode unik; nonaktifkan bila sudah dipakai.
Kriteria selesai:
- [ ] Kode ganda ditolak
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-093

#### TASK-095: Mutasi dan saldo stok
Fitur: F-095
Tujuan: Stok hanya berubah lewat mutasi yang tidak bisa diedit.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/stok`
Langkah:
1. `mutasi_stok`, `saldo_stok`; jenis mutasi STK-01; saldo dengan kunci baris.
2. Stok tersedia STK-02; tolak stok minus; peringatan stok kritis.
Kriteria selesai:
- [ ] U23 lulus; mutasi terposting tidak bisa diubah
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-094

#### TASK-096: Pembelian dan penerimaan barang
Fitur: F-096
Tujuan: Pembelian terkendali dengan pencocokan tiga arah.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/pembelian`
Langkah:
1. Permintaan bahan dari SPK; PO dengan status PRD 5.3 dan persetujuan di atas batas; penerimaan dengan hitung dan foto selisih.
2. Pencocokan PO, penerimaan, dan tagihan pemasok sebelum pembayaran pemasok.
Kriteria selesai:
- [ ] Penerimaan sebagian dan berlebih teruji
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-095

#### TASK-097: Stok opname
Fitur: F-097
Tujuan: Hitung fisik dan penyesuaian yang disetujui.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/stok/opname`
Langkah:
1. Hitung fisik, periksa ulang oleh orang berbeda, penyesuaian lewat persetujuan.
2. Nilai persediaan disembunyikan sampai A6 diputuskan.
Kriteria selesai:
- [ ] Penghitung dan pemeriksa ulang harus berbeda orang
- [ ] KB-S, KB-D, KB-G
Bergantung pada: TASK-096

#### TASK-098: BOM, HPP, laba per pesanan
Fitur: F-098
Tujuan: Biaya produk dan laba pesanan bisa dihitung.
Skill: Kerja Bertahap, Superpowers, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/biaya`
Langkah:
1. `versi_bom`, `baris_bom` dengan aktivasi lewat persetujuan; pencatatan bahan aktual per SPK (SPK-05).
2. Perhitungan HPP dan laba per pesanan (HPP-02, HPP-04).
Kriteria selesai:
- [ ] Satu produk uji dihitung ulang sama dengan hitungan manual (HPP-03)
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-102 (stok) tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-097

#### TASK-099: Pengeluaran dan kas kecil
Fitur: F-099
Tujuan: Semua uang keluar tercatat dan disetujui.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, PostgreSQL Table Design, Database Migrations
Berkas/area: `server/src/modul/keuangan/pengeluaran`
Langkah:
1. `pengeluaran`, `kategori_pengeluaran`; persetujuan di atas batas; bukti foto.
2. Rekonsiliasi kas dan rekening dengan selisih beralasan.
Kriteria selesai:
- [ ] Pengeluaran di atas batas tidak bisa dibayar sebelum disetujui
- [ ] KB-S, KB-D, KB-G
- [ ] KB-K (tahap backend: layar TASK-102 (pengeluaran) tersambung ke API, tes kontrak lulus)
Bergantung pada: TASK-098

#### TASK-100: Impor data awal [menunggu keputusan M1]
Fitur: F-100
Tujuan: Memindahkan data lama yang dipilih Owner.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices
Berkas/area: `server/src/modul/impor`, templat CSV di `docs/impor/`
Langkah:
1. Templat CSV per jenis data yang diputuskan M1; pratinjau, laporan baris gagal, impor idempoten.
Kriteria selesai:
- [ ] Impor dua kali tidak menggandakan data (MIG-02)
- [ ] KB-S, KB-G
Bergantung pada: TASK-084, keputusan M1

#### TASK-101: Arsip desain dan laporan pemasaran
Fitur: F-101, F-102
Tujuan: Pesanan ulang lebih cepat dan Bunga tahu kanal mana yang berhasil.
Skill: Kerja Bertahap, DAD Postgres, Postgres Best Practices, Vercel React Best Practices
Berkas/area: `server/src/modul/desain/arsip`, `server/src/modul/laporan/pemasaran`
Langkah:
1. Arsip desain per pelanggan dan tombol pesan ulang dari arsip.
2. Laporan sumber pelanggan per kanal dan alasan penawaran kalah.
Kriteria selesai:
- [ ] Pesan ulang dari arsip membuat inquiry baru dengan file final terlampir
- [ ] KB-S, KB-L, KB-G
Bergantung pada: TASK-084

#### TASK-102: Layar gaji dan stok Android dan web
Fitur: F-090 sampai F-099
Tujuan: Layar G5 dibuat lebih dulu dengan data contoh (tahap frontend), lalu disambungkan oleh task backend G5.
Skill: Kerja Bertahap, Material 3, Android Skills, Vercel React Best Practices
Berkas/area: `android/fitur/gaji/`, `android/fitur/stok/`, `server/src/app/(kelola)/`
Langkah:
1. Pecah menjadi TASK-102a (gaji), TASK-102b (stok dan pembelian), TASK-102c (pengeluaran) sebelum mulai.
2. Tulis kontrak API G5 dan data contohnya; bangun layar dengan data contoh.
Kriteria selesai:
- [ ] Ditetapkan di task pecahan
- [ ] KB-A, KB-S, KB-L, KB-G
- [ ] KB-F (tahap frontend: data contoh sesuai kontrak, disetujui Owner)
Bergantung pada: TASK-084

#### TASK-109: Testing gelombang G5
Fitur: semua fitur G5
Tujuan: Membuktikan seluruh fitur G5 benar dari ujung ke ujung, lalu menyiapkan deploy staging.
Skill: Kerja Bertahap, Superpowers, Vercel React Best Practices, Android Skills, security-and-hardening
Berkas/area: `server/tes/e2e/`, `android/app-internal/src/androidTest/`, `docs/uat.md`
Langkah:
1. Tes ujung ke ujung untuk alur gaji, stok, pembelian, HPP, pengeluaran (web: Playwright; Android: tes UI Compose terhadap server uji).
2. Tes jalur gagal per peran untuk semua endpoint gelombang ini.
3. Uji manual di HP Android asli dan tablet; hasil dicatat di `docs/uat.md`.
4. Jalankan skenario UAT U17, U20, U23 dan seluruh tes gelombang sebelumnya (regresi).
5. Perbaiki temuan sebagai task kecil terpisah; setelah semua lulus, beri tag rilis staging `v1.1.0`.
Kriteria selesai:
- [ ] Semua tes ujung ke ujung dan regresi lulus
- [ ] Hasil uji manual HP dan tablet tercatat
- [ ] Staging diperbarui (bila TASK-082 sudah ada; bila belum, ditandai "siap deploy")
- [ ] KB-G
Bergantung pada: TASK-099, TASK-101

---

### G6 Pelanggan dan pertumbuhan

#### TASK-110: API katalog publik dan kalkulator situs
Fitur: F-110
Tujuan: Angka di desainajadulu.com sama dengan sistem.
Skill: Kerja Bertahap, Vercel React Best Practices
Berkas/area: `server/src/app/api/v1/publik/`
Langkah:
1. Endpoint baca katalog aktif dan kalkulator tanpa login, dengan rate limit dan cache.
2. Panduan untuk menyambungkan situs yang sudah ada (repositori situs di luar repositori ini).
Kriteria selesai:
- [ ] Hanya produk `AKTIF` dengan harga disetujui yang keluar
- [ ] KB-S, KB-G
Bergantung pada: TASK-084

#### TASK-111: Kanal digital
Fitur: F-111
Tujuan: Google Maps dan semua media sosial muncul di semua tempat yang ditetapkan.
Skill: Kerja Bertahap, Vercel React Best Practices, Material 3
Berkas/area: `server/src/modul/kanal`
Langkah:
1. Daftar kanal di pengaturan; kode sumber dari tautan WhatsApp; QR Google Maps di dokumen; permintaan ulasan saat selesai.
Kriteria selesai:
- [ ] Semua tempat di `kanal-digital.md` bagian 2 menampilkan kanal dari pengaturan
- [ ] KB-S, KB-A, KB-L, KB-G
Bergantung pada: TASK-084

#### TASK-112: Aplikasi member [menunggu keputusan D5]
Fitur: F-112
Tujuan: Pelanggan memantau pesanan dari aplikasi.
Skill: Kerja Bertahap, Material 3, Android Skills, Security Audit (sebelum rilis)
Berkas/area: `android/app-member`
Langkah:
1. Pecah menjadi task kecil setelah D5 diputuskan (cara masuk, daftar pesanan, detail, riwayat, pesan ulang).
Kriteria selesai:
- [ ] Ditetapkan di task pecahan
Bergantung pada: TASK-111, keputusan D5

#### TASK-113: Fitur lanjutan
Fitur: F-113 sampai F-125
Tujuan: Fitur `LNJ` di PRD 4.29.
Skill: PRD Profesional (untuk merinci), lalu skill sesuai jenis task
Langkah:
1. Untuk setiap fitur, rinci dulu kebutuhan dan task dengan skill PRD Profesional, minta persetujuan Owner, lalu tambahkan task baru di berkas ini.
Bergantung pada: TASK-084 dan keputusan terkait

---

### G7 Toko online

Rincian, asumsi, dan blocker: `docs/toko-online.md`; keputusan: `docs/keputusan-terbuka.md` bagian T. Urutan relatif terhadap Jalur cepat POS menunggu T1.

#### TASK-130: Toko online pelanggan (data contoh DEMO)
Fitur: Toko online (permintaan Owner 10 Desember 2026)
Tujuan: Pelanggan bisa menelusuri katalog, meminta penawaran, mengisi keranjang, checkout transfer/QRIS, dan melihat status bayar, dengan data contoh berlabel DEMO.
Skill: Kerja Bertahap, Keputusan Mandiri, Vercel React Best Practices, Unslop Anything
Berkas/area: `server/src/kontrak/toko/`, `server/src/modul/toko/`, `server/src/app/(toko)/toko/`
Langkah:
1. Kontrak `toko`: beranda, katalog, detail, checkout, status pesanan, unggah bukti, permintaan penawaran; data contoh lolos skema.
2. Logika murni: syarat siap beli, keranjang terpisah (siap beli vs penawaran), syarat checkout, perpindahan status bayar (unggah bukti → `MENUNGGU_VERIFIKASI`, tidak pernah lunas), validasi berkas referensi.
3. Layar mobile-first: beranda, katalog dan pencarian dengan filter, detail, form minta penawaran, keranjang, checkout, status pesanan; keadaan memuat, kosong, galat, sukses, luring.
Kriteria selesai:
- [ ] Nilai yang belum diatur tampil "Belum diatur"; tidak ada rekening, QRIS, harga, atau testimoni karangan
- [ ] Unggah bukti tidak pernah menghasilkan status lunas (tes)
- [ ] KB-F, KB-L, KB-G

#### TASK-131: Persetujuan penawaran, akun member, poin, Bantuan (data contoh)
Langkah: layar penawaran (rincian, DP, sisa, masa berlaku, revisi), setujui/tolak; akun (profil, persetujuan komunikasi terpisah, riwayat, poin, tier, voucher, aturan); Bantuan/FAQ dari teks pengaturan.
Kriteria selesai: KB-F, KB-L, KB-G
Bergantung pada: TASK-130

#### TASK-132: Panel staf toko (web)
Langkah: daftar pesanan online dan permintaan penawaran; verifikasi dengan empat hasil (T10) dan konfirmasi; kasus kurang/lebih/ganda/batal/refund; catatan internal; riwayat status; nota; rekonsiliasi harian dan ekspor CSV; checklist konfigurasi sebelum produksi.
Kriteria selesai: KB-F, KB-L, KB-G
Bergantung pada: TASK-130

#### TASK-133: Panel member dan CRM (web)
Langkah: wizard aturan program; profil pelanggan terpadu; segmen dengan dasar yang terlihat; pusat persetujuan; draf kampanye (AI hanya menyarankan, manusia menyetujui); funnel terukur vs estimasi.
Kriteria selesai: KB-F, KB-L, KB-G

#### TASK-134: Katalog dan pengaturan toko (server)
Langkah: kolom jenis jual, aturan bayar per produk, opsi wajib, foto; endpoint publik katalog (hanya `AKTIF`); pengaturan toko dengan riwayat.
Kriteria selesai: KB-S, KB-D, KB-K, KB-G
Bergantung pada: TASK-020, TASK-021, TASK-015, TASK-130

Catatan pelaksanaan (13 Desember 2026, tahap frontend):
- Belum ada layar admin untuk pengaturan toko, jadi sesuai alur Frontend → Backend task ini dimulai dengan layar data contoh: kontrak `toko-pengaturan` (`/api/v1/staf/toko/pengaturan`, `/api/v1/staf/toko/produk`), logika murni `src/modul/toko/pengaturan-toko.ts`, layar `/toko-online/pengaturan`, `/toko-online/produk`, dan `/toko-online/produk/{kode}`.
- Hak mengikuti keputusan N31: pembayaran, checkout, cara jual, aturan bayar, dan harga tambahan opsi hanya Owner; identitas, kontak, pengambilan, unggahan, dan isi produk Owner dan Manager. Setiap perubahan wajib beralasan dan tercatat di riwayat.
- Semua nilai yang belum diberikan Owner bernilai `null` dan tampil "Belum diatur". Checkout mode produksi ditolak sampai rekening atau QRIS, WhatsApp, alamat, batas bayar, dan teks kebijakan (T6) terisi. DP tidak boleh di bawah `dp_persen`.
- Tahap backend (tabel, migrasi, endpoint, endpoint publik katalog hanya `AKTIF`, unggah foto dan QRIS) dikerjakan setelah Owner menyetujui tampilan.

Tampilan frontend disetujui Owner 13 Desember 2026 ("all task acc").

Catatan pelaksanaan (13 Desember 2026, tahap backend bagian 1: pengaturan dan produk toko untuk staf):
- Migrasi 0020 (semula 0018, dinomori ulang karena 0018 dan 0019 sudah dipakai TASK-024 dan TASK-070). `pengaturan_toko` menyimpan satu baris per bagian, berisi JSONB yang diperiksa skema kontrak; bagian CHECKOUT juga dijaga `CHECK` basis data. `riwayat_pengaturan_toko` append-only: menolak UPDATE, DELETE, dan TRUNCATE, dengan id `RPT-n` dari kolom identitas. `produk_toko` satu banding satu dengan `produk` (`RESTRICT`); aturan bayar DP disimpan dalam basis poin dengan `CHECK` kelengkapan. Foto, opsi, dan pilihan opsi diganti utuh setiap disimpan; harga tambahan disimpan sebagai `BIGINT` rupiah, `NULL` berarti belum diatur.
- Bagian pengaturan atau produk yang belum pernah disimpan tidak punya baris dan tampil dengan keadaan awal "Belum diatur". Tidak ada data awal yang ditanam lewat migrasi.
- Layanan `src/modul/toko/layanan-pengaturan-toko.ts` memakai aturan murni yang sama dengan layar data contoh. Setiap perubahan berjalan dalam satu transaksi, memakai kunci idempotensi, menulis riwayat (khusus pengaturan), dan mencatat jejak audit (`PENGATURAN_TOKO_DIUBAH`, `PRODUK_TOKO_ISI_DIUBAH`, `PRODUK_TOKO_PENJUALAN_DIUBAH`). Perubahan pengaturan diserialkan dengan kunci advisory transaksi.
- DP minimal dibaca dari pengaturan sistem `dp_persen`, bukan ditulis mati. Teks kebijakan (T6) belum ada di sistem (`KEBIJAKAN_TOKO_TERSEDIA = false`), jadi checkout produksi tetap tertutup sampai Owner mengisinya.
- Endpoint `GET`/`PUT /api/v1/staf/toko/pengaturan`, `GET /api/v1/staf/toko/produk`, dan `PUT /api/v1/staf/toko/produk/{kode}` hanya untuk Owner dan Manager. Bagian khusus Owner (N31) diperiksa di layanan.
- Layar `/toko-online/pengaturan` dan `/toko-online/produk` tersambung ke server pada sumber `api` (`repositori-pengaturan-toko-server.ts`).
- Diuji dengan tes integrasi `tes/integrasi/pengaturan-toko.test.ts` (10 tes): keadaan awal, hak N31, idempotensi, checkout produksi ditolak, riwayat tidak bisa diubah, harga tambahan bertahan saat isi diubah, produk belum aktif tidak bisa tampil, dan batasan basis data. Alur layar juga diuji manual pada sumber `api` dengan akun Owner dan Manager uji.
- Belum: endpoint publik katalog toko dari basis data (hanya `AKTIF`) di bagian 2. Unggah berkas foto dan gambar QRIS menunggu penyimpanan berkas (TASK-050); sampai itu tersedia, foto dan QRIS berupa alamat berkas.

Catatan pelaksanaan (14 Desember 2026, tahap backend bagian 2: katalog toko untuk pelanggan):
- Endpoint publik `GET /api/v1/toko/profil`, `GET /api/v1/toko/katalog`, dan `GET /api/v1/toko/katalog/{kode}` membaca basis data. Aturan murni ada di `src/modul/toko/katalog-publik.ts`, kueri di `layanan-katalog-publik.ts`.
- Produk tampil hanya bila `AKTIF` di katalog, ditandai tampil oleh staf, dan ringkasan serta deskripsinya terisi. Produk lain dijawab "tidak ditemukan", sama seperti kode yang tidak ada. Catatan izin foto dan data internal tidak ikut keluar.
- Harga hanya dari daftar harga yang disetujui dan berlaku hari ini. Keputusan mandiri: checkout memakai satu harga satuan, jadi harga hanya ditampilkan bila daftar harga berisi tepat satu tingkat untuk semua jumlah mulai 1. Harga bertingkat tidak diringkas menjadi satu angka. Produk dengan jumlah minimal pesanan (MOQ) di atas 1 belum bisa dibeli langsung karena kontrak checkout belum membawa jumlah minimal; pelanggan diarahkan ke penawaran. Dibuka kembali di TASK-135 bila checkout mendukung MOQ.
- Alasan "belum bisa dibeli" memakai bahasa pelanggan: harga belum diatur, harga bertingkat, jumlah minimal, aturan bayar belum diatur, harga pilihan belum diatur, dan pemesanan online ditutup.
- Halaman `/toko` memakai sumber `api` lewat `connection()` di dalam `Suspense`, sehingga build tidak butuh basis data. Bagian "Proyek custom" kini punya keadaan kosong seperti bagian "Siap dibeli".
- Diuji dengan tes integrasi `tes/integrasi/katalog-toko-publik.test.ts` (4 tes) dan tes unit `katalog-publik.test.ts`. Halaman `/toko`, detail produk, dan produk tersembunyi juga diperiksa manual pada sumber `api` dengan data uji.
- Belum: unggah berkas foto dan QRIS menunggu TASK-050. Keranjang, checkout, dan pesanan pelanggan masih data contoh sampai TASK-135.

#### TASK-135: Checkout, bukti, verifikasi (server)
Langkah: checkout idempotent membuat pesanan + invoice; unggah bukti ke penyimpanan berkas; verifikasi dua orang; kasus khusus lewat pembalik dan nota kredit; jejak audit.
Kriteria selesai: KB-S, KB-D, KB-K, KB-G
Bergantung pada: TASK-034 sampai TASK-038, TASK-050, TASK-132

#### TASK-136: Akun pelanggan dan persetujuan (server) [menunggu keputusan D5]
#### TASK-137: Buku poin dan tier (server) [menunggu keputusan T13]
#### TASK-138: CRM dan adapter kanal (server) [menunggu keputusan T7, T9]
#### TASK-139: Antrean kasir dan adapter POS eksternal (server) [menunggu keputusan T8]
Rincian langkah keempat task ini dipecah setelah keputusannya keluar.

#### TASK-140: Testing toko online
Langkah: Playwright dan tes integrasi untuk 10 kriteria penerimaan di `docs/toko-online.md` bagian 8.
Bergantung pada: TASK-134 sampai TASK-139

#### TASK-141: Deploy toko [menunggu keputusan D2, T2, G1]
Langkah: staging dengan data DEMO; produksi hanya dengan persetujuan Owner setelah Security Audit.
Bergantung pada: TASK-140

#### TASK-142: Bukti bayar lewat WhatsApp dan pencatatan oleh staf
Fitur: permintaan Owner 11 Desember 2026
Tujuan: Pelanggan cukup menekan satu tombol untuk mengirim bukti ke WhatsApp resmi DAD (0812-3491-5936) dengan pesan yang sudah berisi rincian pesanan; staf mencatat bukti itu agar tetap lewat verifikasi.
Berkas/area: `server/src/modul/komunikasi/whatsapp.ts`, halaman `/toko/pesanan/[nomor]`, panel `/toko-online/[nomor]`, kontrak `toko-staf` (`POST /api/v1/staf/toko/pesanan/{nomor}/bukti-whatsapp`, kolom `saluran`)
Langkah:
1. Pesan bukti dan pesan tanya terisi otomatis: nomor pesanan, nama, rincian barang, total, nominal yang ditagih, metode, isian jam bayar dan nama pengirim, tautan status. Nomor WhatsApp pelanggan tidak ditulis. Pesanan DEMO diberi tanda uji coba di baris pertama.
2. Staf (Owner, Manager, Admin) mencatat bukti dari WhatsApp; hasilnya "Menunggu verifikasi" atas nama pencatat. Pencatat tidak bisa memverifikasinya sendiri; tidak pernah langsung lunas.
Kriteria selesai:
- [x] Tes unit pesan dan pencatatan; tes e2e pelanggan dan staf
- [x] Tinjauan Owner atas isi pesan (copywriting) dan layar (11 Desember 2026)
- [ ] Backend: endpoint dipenuhi server (bersama TASK-135) dan foto bukti tersimpan (TASK-050)
Bergantung pada: TASK-130, TASK-132

#### TASK-143: Halaman masuk web manajemen
Fitur: F-010, F-011
Tujuan: Tim masuk ke web manajemen dengan akun sendiri, sehingga layar yang sudah tersambung ke server (mulai `/katalog`, TASK-021) bisa dipakai dengan data sungguhan.
Skill: Kerja Bertahap, UI UX Pro Max (hasil di `docs/desain/`), Unslop Anything, Vercel React Best Practices, Security Audit
Berkas/area: `server/src/app/(masuk)/`, `server/src/app/(kelola)/_umum/pelaku.ts`
Langkah:
1. Frontend: halaman masuk (nomor HP dan kata sandi), langkah verifikasi dua langkah, pesan galat dari kontrak akses; tangkapan layar untuk tinjauan Owner.
2. Backend: memakai `POST /api/v1/akses/masuk` dan cookie `httpOnly` yang sudah ada; tombol keluar; bilah samping dan `JagaAkses` membaca peran dari sesi saat sumber `api`, cookie peran contoh hanya untuk sumber `contoh`.
3. Tanpa sesi sah, semua halaman `(kelola)` mengarah ke halaman masuk.
Kriteria selesai:
- [x] Peran dan menu mengikuti sesi; tidak ada jalan membaca peran dari cookie contoh di sumber `api`
- [x] KB-F lalu KB-K, KB-S, KB-G
Bergantung pada: TASK-011, TASK-021
Catatan: task ini ditambahkan 13 Desember 2026 saat TASK-021, karena daftar task belum memuat halaman masuk web, padahal syarat KB-K (layar beralih ke API) membutuhkannya.

Catatan pelaksanaan (13 Desember 2026, tahap frontend):
- Halaman `/masuk` di grup rute `(masuk)`: nomor HP dan kata sandi, verifikasi dua langkah, dan pendaftaran aplikasi autentikator. Data contoh dari kontrak `akses`: Admin DEMO langsung masuk, Owner DEMO memakai kode 246810, Manager DEMO memperlihatkan langkah pendaftaran.
- Token sesi tidak pernah dikirim ke browser; aksi server yang memasang cookie. Di tahap frontend yang dipasang hanya cookie peran contoh; tahap backend memakai cookie sesi `httpOnly`.
- Parameter `lanjut` hanya menerima jalur di aplikasi ini (`tujuanSetelahMasuk`), agar halaman masuk tidak bisa dipakai mengalihkan ke situs lain. Nama perangkat untuk daftar sesi dibaca dari User-Agent (`namaPerangkatWeb`).
- Keputusan mandiri: pendaftaran autentikator di web memakai kunci penyiapan yang diketik dan tautan `otpauth://`, tanpa kode QR, agar tidak menambah dependensi. Kode QR bisa ditambahkan di tahap backend bila Owner menginginkannya.

Tampilan frontend disetujui Owner 13 Desember 2026 ("all task acc").

Catatan pelaksanaan (13 Desember 2026, tahap backend):
- Sumber `api`: halaman masuk memanggil layanan akses yang sama dengan `POST /api/v1/akses/*` (`repositori-masuk-server.ts`), jadi kunci 5 kali gagal, dua langkah Owner/Manager, dan jejak audit berlaku sama untuk web dan Android. Aksi server memasang cookie `dad_sesi` (`httpOnly`, `SameSite=Strict`, `Secure` di produksi, berlaku sampai sesi kedaluwarsa).
- Peran hanya dari sesi: `wajibPelaku()` dan `bacaPeran()` di `(kelola)/_umum/pelaku.ts` dipakai bilah samping, `JagaAkses`, Beranda, dan semua layar/aksi. Cookie peran contoh hanya dibaca pada sumber `contoh`; di sumber `api` cookie itu diabaikan (diuji: cookie `dad-peran-contoh=OWNER` tanpa sesi sah tetap dialihkan ke halaman masuk).
- Penjaga dua lapis: `src/proxy.ts` langsung mengalihkan halaman web manajemen tanpa cookie sesi ke `/masuk?lanjut=<asal>`; `wajibPelaku()` mengalihkan bila cookie ada tetapi sesi sudah kedaluwarsa, dicabut, atau palsu. Toko online, tautan status `/s/`, API, dan berkas statis tidak dijaga (`perluSesiWeb`).
- Tombol Keluar di header (nama dan peran pengguna di sebelahnya): mengakhiri sesi di server (tercatat `KELUAR` di jejak audit) lalu menghapus cookie, walau server gagal. Pada data contoh, pemilih peran contoh tetap ada di header.
- Diuji: tes integrasi `tes/integrasi/repositori-masuk-server.test.ts` (Admin langsung masuk, galat jadi pesan layar, Owner mendaftar dan memverifikasi TOTP), unit `perluSesiWeb`/`alamatMasuk`, e2e tombol keluar, dan uji manual sumber `api` dengan basis data tes (salah sandi, masuk, halaman tujuan, header, keluar, cookie palsu).
- Keputusan mandiri: `SameSite=Strict` disamakan dengan cookie API (TASK-011). Akibatnya, tautan ke web manajemen yang dibuka dari aplikasi lain (misalnya WhatsApp) meminta masuk lagi pada buka pertama; dipilih karena lebih aman terhadap CSRF (pemalsuan permintaan lintas situs).
- Catatan untuk rilis produksi: layar pengguna, pengaturan, persetujuan, member/CRM, panel toko, dan pengaturan toko masih memakai repositori contoh walau sumbernya `api`, sampai tahap backend masing-masing (mulai TASK-134). Rilis produksi baru diusulkan setelah layar-layar itu tersambung.

---

# 14. Keputusan terbuka

Sumber: `docs/keputusan-terbuka.md`

## Keputusan Terbuka

Daftar hal yang harus diputuskan Owner sebelum PRD dan pembangunan sistem. Diperbarui 6 Desember 2026.

### Ringkasan keputusan Owner, 6 Desember 2026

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

### A. Ketidakkonsistenan di dokumen internal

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

### B. Selisih situs desainajadulu.com dengan dokumen internal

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

### C. Ketidakkonsistenan di dalam situs

| No | Hal | Temuan | Status |
|---|---|---|---|
| C1 | Container booth | Halaman SEO: mulai Rp3,8 juta/m², minimal 6 m², produksi 7 hari. Beranda: 4–6 minggu. | Terbuka |
| C2 | Harga gerobak | Halaman SEO menulis mulai Rp1,8 juta; data produk di halaman yang sama Rp1.345.000. | Terbuka |
| C3 | Nomor telepon di footer | Ada nomor contoh "+621234567890" selain WhatsApp resmi. | Terbuka |
| C4 | Jam operasional | Situs: Senin–Sabtu 09.00–18.00. Direktori pihak ketiga: buka 24 jam. | Terbuka |

### D. Keputusan teknis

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

### E. Workflow tim

Rincian di `docs/workflow-tim.md`. Daftar status pesanan usulan di sana juga menjadi jawaban yang diajukan untuk A1 dan A2.

| No | Hal | Catatan | Status |
|---|---|---|---|
| E1 | Tim workshop | Jumlah, nama, dan siapa kepala produksi; tiap orang perlu akun sendiri. | **Diputuskan: kepala produksi workshop Heru (anggota lain perlu dikonfirmasi)** |
| E2 | Beban Ayura | Ayura memegang kasir, layanan pelanggan, SPK, QC, dan serah terima. Perlu dipertimbangkan QC atau serah terima workshop dipegang kepala produksi. | **Diputuskan: QC dan serah terima workshop dipegang kepala produksi** |
| E3 | Pesanan langsung di kasir | Produk cepat (stempel, ID card instan, sticker) dibayar lunas di depan, tanpa alur DP 50%. | **Diputuskan: pesanan cepat di kasir lunas di depan** |
| E4 | Batas revisi desain | Per jenis produk. Katalog workshop menyebut 2 kali revisi gratis untuk desain 3D. | **Diputuskan: printshop 3 kali revisi gratis; desain 3D tetap 2 kali sesuai katalog** |
| E5 | Batas waktu tindak lanjut | Berapa lama penawaran tanpa jawaban sebelum pengingat muncul. | **Diputuskan: pengingat follow up setelah 1 hari** |

### F. Workflow pelanggan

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

### G. Alur pembayaran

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

### H. Identitas merek

Rincian di `docs/brand/identitas-merek.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| H1 | Berkas logo asli dan kode warna resmi | Warna saat ini diambil dari gambar PNG. | Terbuka |
| H2 | Varian logo | Latar transparan, satu warna, ikon aplikasi. | Terbuka |
| H3 | Font resmi | Jenis huruf wordmark. | Terbuka |

### I. Arah visual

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

### J. Kanal digital

Rincian di `docs/kanal-digital.md`. Owner memutuskan Google Maps dan seluruh media sosial wajib ada di sistem (6 Desember 2026).

| No | Hal | Catatan | Status |
|---|---|---|---|
| J1 | Daftar kanal resmi | Konfirmasi kanal dari situs, tambah yang belum ada. | Terbuka |
| J2 | Profil Bisnis Google | Siapa pemilik dan pengelola akses. | Terbuka |
| J3 | Google Maps Platform berbayar | Peta tertanam dan pencarian alamat di tahap lanjutan. | Terbuka |
| J4 | Posting otomatis media sosial | Tahap lanjutan; syarat tiap kanal diperiksa dulu. | Terbuka |

### L. Absensi dan penggajian

Rincian di `docs/fitur-tambahan.md`. Owner menyetujui pembagian tahap fitur tambahan (6 Desember 2026).

| No | Hal | Catatan | Status |
|---|---|---|---|
| L1 | Cara hitung gaji | Bulanan, harian, atau campuran menurut status training dan tetap. | Terbuka |
| L2 | Jam kerja | Hari dan jam kerja, toleransi terlambat, shift, lembur. | Terbuka |
| L3 | Komponen gaji | Tunjangan, lembur, potongan, BPJS, PPh 21. | Terbuka |
| L4 | Riset aturan | Upah minimum Kota Tebing Tinggi, masa percobaan, BPJS, PPh 21. | **Selesai** 6 Desember 2026, lihat `docs/penggajian.md` |

Jawaban Owner 6 Desember 2026: gaji harian sesuai hadir; komponen lembur dan potongan telat atau tidak hadir; Senin–Sabtu 08.00–18.00; tanpa toleransi terlambat. Riset menemukan risiko hukum (R1–R7 di `docs/penggajian.md`), sehingga L1–L3 menunggu keputusan lanjutan L1a, L2a, L3a, L5, L6.

Catatan: situs menulis jam operasional 09.00–18.00, sedangkan jam kerja karyawan 08.00–18.00. Keduanya bisa berbeda (jam layanan dan jam kerja), tetapi perlu dikonfirmasi.

### M. Persiapan PRD

| No | Hal | Catatan | Status |
|---|---|---|---|
| M1 | Data awal | Jawaban saling bertentangan: memindahkan data lama sekaligus mulai dari nol. Perlu dipastikan data mana yang dipindahkan. | Terbuka |
| M2 | Target 1 bulan untuk semua fitur | Risiko tinggi tidak tercapai oleh satu pelaksana; PRD menyusun urutan bangun agar fitur terpenting siap lebih dulu. | Diputuskan Owner, dipantau |

### K. Model dua jalur

Rincian di `docs/model-dua-jalur.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| K1 | Model satu inti, dua jalur | Jalur Cetak dan Jalur Proyek dengan inti bersama, termasuk pesanan gabungan. | **Diputuskan: disetujui, termasuk pesanan gabungan** |

### N. Pertanyaan baru dari penyusunan PRD (6 Desember 2026)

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
| N28 | Layar pengaturan web belum memakai API dan pengaturan penggajian (TASK-015) | TASK-015 membuat API pengaturan sesuai kontrak (`GET /api/v1/pengaturan`, `PUT /api/v1/pengaturan/{kunci}`, `GET /api/v1/pengaturan/riwayat`), tetapi layar web `/pengaturan` masih memakai repositori contoh karena web manajemen belum punya login berbasis sesi (pelaku masih dari cookie peran contoh); menyambungkannya sekarang berarti melewati pemeriksaan sesi. Penyambungan dijadwalkan di KB-K TASK-016 ("layar TASK-017, TASK-018 tersambung ke API") setelah login web tersedia. Selain itu, PGT-01 menyebut pengaturan penggajian (GAJ-02), tetapi kontrak `pengaturan` belum memuat kuncinya; ditambahkan bersama task penggajian. | Layar pengaturan tersambung ke API di TASK-016 (N45 j); kunci penggajian masih menunggu task penggajian |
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
| N44 | Laporan harian kasir (TASK-119) | Diputuskan Claude: (a) Satu hari laporan = sesi kasir yang **dibuka** pada tanggal itu (WIB, 00.00–24.00 +07:00); transaksi ikut sesinya walau lewat tengah malam. (b) Akses mengikuti hak KSR SETUJUI: Owner dan Manager. Periklanan punya LAP baca tetapi tidak boleh melihat data uang, jadi tidak mendapat laporan ini. **Hak akses ini perlu konfirmasi Owner.** (c) Penjualan bersih tidak menghitung pembayaran yang dibalik (void) dan yang ditolak; void tercatat terpisah (jumlah disetujui, nilai, dan yang masih menunggu). Seharusnya di laci untuk sesi tertutup memakai salinan saat tutup kasir. (d) Produk terlaris diurutkan menurut nilai penjualan, lalu jumlah; paling banyak 10. (e) Ekspor CSV berpemisah koma dengan BOM UTF-8 agar terbuka rapi di Excel dan Google Sheets; sel yang diawali `= + - @` diberi tanda kutip tunggal untuk mencegah injeksi rumus; setiap ekspor tercatat di jejak audit `LAPORAN_KASIR_DIEKSPOR`. (f) Android membagikan CSV lewat FileProvider (folder cache `laporan/`, dibersihkan tiap ekspor). (g) CSV pada mode data contoh adalah pratinjau sederhana, bukan berkas server. | Diputuskan Claude 14 Desember 2026 |
| N45 | Aturan antrean persetujuan yang ditempuh (TASK-016; dari PR #23 yang ditutup, dipasang ulang di atas `main`) | `docs/workflow-tim.md` bagian 6 dan blueprint bagian 9 tidak merinci semuanya; yang ditempuh di `server/src/modul/persetujuan/aturan.ts` dan `ajukan.ts`: (a) hanya **diskon, perubahan order, dan PO** dibandingkan dengan batas `batas_persetujuan_owner` (A5, "di atas" sehingga tepat Rp30.000 tidak masuk antrean); kegiatan lain (perubahan harga, QC tolak, pembatalan dan refund, void, penyesuaian stok, BOM, perubahan pembayaran, data pemasok, write-off) **selalu** masuk antrean. PO memakai batas yang sama karena "limit PO" belum ditentukan. (b) Rute bawaan: Manager memeriksa lalu Owner menyetujui. (c) QC tolak tanpa biaya cukup diputuskan Manager; dengan biaya diteruskan ke Owner. (d) Permintaan dari Manager langsung ke Owner. (e) **Owner sebagai pemohon tidak masuk antrean** (tidak ada peran di atas Owner); tindakannya tetap tercatat di jejak audit modul pemanggil. (f) Nomor `APV-TTTT-NNNN` dari `penghitung_dokumen` yang sama dengan kasir (R13). (g) Satu objek hanya punya satu permintaan menunggu per jenis; persetujuan hanya berlaku untuk jenis dan objek yang sama (`pastikanDisetujui`). (h) Kejadian "Persetujuan dibutuhkan" untuk Owner ditulis ke tabel kotak keluar `kejadian` (migrasi 0026); pengirimannya dibuat di task notifikasi. (i) Void kasir (TASK-117, N43) tetap memakai `pengajuan_void_kasir` dan akan disatukan saat modul pemanggil berikutnya dibangun. (j) Layar web persetujuan dan pengaturan memakai API saat sumber data `api` (menutup N28 untuk pengaturan); layar pengguna web masih data contoh karena server belum punya endpoint buat, ubah, dan nonaktifkan pengguna. **Perlu konfirmasi Owner untuk (a), (c), dan (e).** | Menunggu konfirmasi Owner |
| N46 | Alat desain UI wajib | **Owner memutuskan 14 Desember 2026:** setiap desain UI (layar baru atau rancang ulang, Android dan web) wajib memakai **Stitch** dan **Stitch Agent** terbarunya. Diputuskan Claude cara menjalankannya: (a) Stitch dipanggil lewat server MCP `stitch` (`https://stitch.googleapis.com/mcp`); (b) prompt ke Stitch selalu menyertakan palet, font, dan aturan dari `docs/desain/arah-visual.md` dan `docs/brand/`, sehingga Stitch tidak mengganti identitas merek; (c) hasil per layar disimpan di `docs/desain/stitch/<task>.md` (tautan proyek Stitch, tangkapan layar, keputusan) dan menjadi bahan persetujuan Owner di tahap Frontend; (d) penerapan ke kode tetap memakai komponen yang sudah ada di `docs/desain/komponen-dan-navigasi.md`, lalu dipoles dengan Unslop Anything; (e) kunci API Stitch hanya di konfigurasi MCP lokal (`claude mcp add`) atau rahasia jaringan lingkungan, tidak pernah di repositori, commit, atau log; (f) bila alat Stitch tidak tersedia di sebuah sesi, desain layar **ditunda** dan dicatat di PR, tidak diganti alat lain diam-diam. Layar yang sudah selesai sebelum tanggal ini tidak dirancang ulang kecuali ada task. **Tambahan Owner 14 Desember 2026:** (g) aturan ini berlaku untuk **setiap agen AI** yang bekerja di repositori ini (Claude Code, Codex, Gemini, Copilot, dan lainnya) dan setiap alur kerja GitHub yang menghasilkan desain UI; pintunya `AGENTS.md` di akar repositori; (h) Owner mengizinkan kunci API Stitch disimpan di repositori privat, tetapi Claude tetap memilih tempat yang lebih aman dengan fungsi yang sama: rahasia GitHub Actions `STITCH_API_KEY` dan konfigurasi MCP lokal, karena berkas repositori ikut tersalin ke setiap klon, fork, dan riwayat git selamanya. |
| N47 | Layar inquiry dan penawaran Android (TASK-039) | Diputuskan Claude: (a) Kontrak `penawaran` (inquiry, penawaran berversi, kirim, versi baru) memakai galat baru `PENAWARAN_TERKUNCI` dan `PENAWARAN_SUDAH_DIUBAH` (409) untuk penguncian optimis lewat `versiData`; (b) **pajak ditunda**: penawaran belum memuat PPN sampai Owner memutuskan aturan pajak; (c) pembagian nominal termin dan diskon persen **sementara** dibulatkan ke bawah per rupiah dengan sisa ke termin terakhir, sampai aturan pembulatan N4 diputuskan; (d) harga baris selalu `MANUAL` (ditulis staf) sampai katalog punya harga disetujui yang bisa dicocokkan; (e) termin tidak punya persen bawaan; staf menulis pembagian sesuai kesepakatan, server menolak bila total bukan 100%; (f) setiap diskon di data contoh membuat persetujuan `DISKON` yang menunggu, dan kirim ditolak `PERSETUJUAN_BELUM_DISETUJUI` sampai disetujui; batas diskon tanpa persetujuan menunggu angka Owner; (g) "Pratinjau PDF" di desain Stitch diterapkan sebagai pratinjau dokumen di layar; PDF berkop dibuat server di TASK-032; (h) hak akses mengikuti migrasi 0005 (PNW: Owner dan Admin membuat dan mengubah, Manager hanya membaca); (i) draf inquiry tersimpan otomatis di penyimpanan privat HP dan dihapus setelah inquiry tersimpan di server; (j) tautan pelanggan disalin ke papan klip, bukan dikirim otomatis ke WhatsApp. |
| N48 | Inquiry dan survei lokasi di server (TASK-030) | Diputuskan Claude: (a) Kontrak inquiry ditambah `versi` (penguncian optimis), serta `status` dan `petugas` pada survei; endpoint baru `PUT /api/v1/inquiry/{id}` dan `POST /api/v1/inquiry/{id}/survei/petugas` dengan galat `INQUIRY_TERKUNCI` dan `INQUIRY_SUDAH_DIUBAH` (409); (b) inquiry hanya bisa diubah selama berstatus `INQUIRY`, item diganti seluruhnya; pelanggan tidak bisa diganti; (c) nomor `INQ-2026-0001` dari `penghitung_dokumen`; (d) produk katalog wajib `AKTIF`, variannya aktif, dan jalurnya sama dengan jalur item; item custom tetap boleh; (e) petugas survei harus akun aktif berperan **Kepala Produksi** (PSN-10, matriks 0005); penugasan mencatat kejadian `SURVEI_DITUGASKAN` untuk notifikasi NTF; (f) tautan lokasi survei harus Google Maps, titik disimpan bila tautan memuatnya; (g) jejak audit dan kunci idempotensi tanpa alamat survei dan isi kebutuhan; anonimisasi pelanggan (PLG-05) ikut mengganti alamat survei menjadi "Alamat dihapus" dan menghapus tautan, titik, dan catatannya; (h) **ditunda**: pencatatan hasil ukur dan foto survei oleh Kepala Produksi (kolom sudah ada; foto menunggu penyimpanan berkas TASK-050, layar menunggu task produksi), daftar inquiry, dan pembatalan inquiry; kolom penawaran di inquiry ditambahkan TASK-031. | Diputuskan Claude 14 Desember 2026 |
| N49 | Penawaran berversi di server (TASK-031) | Diputuskan Claude: (a) satu penawaran per inquiry (nomor `PNW-2026-0001`), isi disimpan per versi di `versi_penawaran` beserta salinan item, biaya tambahan, dan termin; `id` di API adalah id versi; (b) versi `DRAF` bisa diubah dengan penguncian optimis (`versiData`); kirim mengubah status menjadi `TERKIRIM`, membuat kode tautan acak untuk pelanggan, dan mengunci versi (pemicu basis data menolak perubahan isi dan anak versi yang bukan draf); perubahan sesudahnya lewat `versi-baru` yang menyalin versi terakhir; (c) termin wajib 100% di skema, server, dan pemicu basis data tertunda; nominal termin dibulatkan ke bawah, sisanya di termin terakhir; untuk Jalur Cetak persen DP dari pengaturan `dp_persen` diisi aplikasi sebagai bawaan, server tidak memaksakan; (d) diskon di atas `batas_persetujuan_owner` diajukan sebagai persetujuan `DISKON` (rujukan penawaran) dan menahan kirim (`PERSETUJUAN_BELUM_DISETUJUI`); selama permintaan menunggu, nominal diskon tidak bisa diubah; nominal yang sama memakai keputusan lama, termasuk di versi baru; diskon wajib lebih kecil dari subtotal; (e) harga manual belum diajukan sebagai `PERUBAHAN_HARGA` karena harga katalog yang bisa dicocokkan belum ada (N47d); (f) jatah revisi dicatat per versi (bukan per item): bawaan `revisi_gratis_printshop` untuk cetak, `revisi_gratis_desain_3d` untuk proyek, yang terkecil untuk gabungan; ketentuan pembatalan bawaan G2; (g) pekerjaan terjadwal `prosesPenawaranTerjadwal` menandai `KEDALUWARSA` setelah masa berlaku dan membuat satu pengingat `PENAWARAN_PERLU_TINDAK_LANJUT` untuk Admin setelah `tindak_lanjut_penawaran` hari; penjadwal harian dipasang di TASK-082; (h) inquiry menjadi `DITAWARKAN` dan `penawaranId` menunjuk versi terakhir; jejak audit tanpa data pribadi pelanggan. | Diputuskan Claude 14 Desember 2026 |
| N50 | PDF penawaran berkop (TASK-032) | Diputuskan Claude: (a) data kop disimpan sebagai pengaturan kelompok baru **Kanal dan kontak** (`kanal_alamat`, `kanal_whatsapp`, `kanal_google_maps`, `kanal_media_sosial`, migrasi 0029); nilai awal dari situs desainajadulu.com sesuai `docs/kanal-digital.md`, tetap menunggu konfirmasi J1 dan bisa diubah Owner di layar pengaturan; kanal tanpa nilai tidak dicetak; (b) PDF dibuat di server dengan pdf-lib, @pdf-lib/fontkit, dan qrcode (semua MIT); huruf Plus Jakarta Sans (OFL) ditanam sebagian; angka uang ditulis tabular dengan menyamakan lebar setiap digit karena pdf-lib tidak menjalankan fitur OpenType `tnum`; (c) logo memakai PNG sementara dari `docs/brand/` yang diperkecil sampai berkas asli H1 tersedia; (d) endpoint `GET /api/v1/penawaran/{id}/pdf` (PNW LIHAT) mengembalikan `application/pdf` dan berada di luar kontrak JSON; versi draf diberi tanda "DRAF - belum dikirim"; (e) bahan dan finishing ditulis di spesifikasi baris; **pajak tidak dicantumkan** sampai aturan pajak diputuskan (N47b); (f) tes mengekstrak teks PDF dengan unpdf (MIT, hanya pengembangan). | Diputuskan Claude 14 Desember 2026 |
| N51 | Tautan pelanggan dan persetujuan penawaran (TASK-033) | Diputuskan Claude: (a) tabel `tautan_pelanggan` (migrasi 0030) menyimpan kode acak 128 bit hanya sebagai **hash SHA-256** untuk pencarian, ditambah salinan AES-256-GCM dengan kunci server baru `KUNCI_TAUTAN_PELANGGAN` (32 byte base64, seperti kunci TOTP) agar staf bisa menyalin tautannya lagi; tanpa kunci, tautan hanya tampil sekali di respons yang membuatnya dan staf memakai `POST /api/v1/penawaran/{id}/tautan-baru`; kolom lama `versi_penawaran.kode_tautan` dipindah sebagai hash lalu dihapus; (b) satu tautan aktif per penawaran, menunjuk penawaran (bukan versi) sehingga pelanggan selalu melihat versi terkirim terbaru; tautan dicabut dengan alasan dan tidak pernah dihapus (pemicu); (c) halaman publik di `/p/{kode}` (bukan `/s/`, yang sudah dipakai tautan status pesanan), API publik `GET /api/v1/tautan/{kode}/penawaran`, `POST .../keputusan`, dan PDF `.../pdf`; tidak menampilkan id, alasan diskon, persetujuan internal, atau kontak pelanggan; (d) keputusan menyebut nomor versi; versi lama atau adanya versi lebih baru (termasuk draf yang sedang disusun, ditampilkan "Sedang diperbarui") ditolak `PENAWARAN_BERUBAH`; satu versi hanya diputuskan sekali; `keputusan_penawaran` append-only menyimpan waktu, IP (dari `X-Forwarded-For` yang ditimpa proksi balik), dan perangkat; status versi menjadi DISETUJUI/DITOLAK di transaksi yang sama, dengan jejak audit dan kejadian `PENAWARAN_DIPUTUSKAN_PELANGGAN` untuk Admin; (e) kode salah, rusak, atau dicabut selalu `TIDAK_DITEMUKAN` dengan pesan sama; batas teknis 10 kegagalan per IP per 15 menit, setelahnya semua permintaan IP itu `TERLALU_BANYAK_PERMINTAAN` (pembatas di memori satu proses, cukup untuk satu VPS); (f) halaman yang tidak ditemukan dirender dari dalam Suspense, jadi status HTTP-nya 200 dengan isi "Tautan tidak ditemukan" dan `noindex`; API tetap 404; (g) menyetujui belum membentuk pesanan; pesanan dari penawaran disetujui dibuat di TASK-034; tombol "Buat tautan baru" di layar staf menyusul bersama kirim WhatsApp (TASK-059). | Diputuskan Claude 14 Desember 2026 |
| N52 | Kontrak dan layar pesanan Android (TASK-040) | Diputuskan Claude: (a) satu endpoint tindakan `POST /api/v1/pesanan/{id}/tindakan` dengan kode (`MULAI_DESAIN`, `LULUS_QC`, `AJUKAN_PEMBATALAN`, dan lainnya sesuai PRD 5.2), kunci idempotensi, dan `versiData` untuk penguncian optimis; daftar tindakan **disaring server per peran** dan aplikasi tidak menambah tindakan sendiri; tindakan yang belum boleh (misalnya DP belum terverifikasi) tetap dikirim dengan `boleh: false` dan alasannya agar staf tahu sebabnya; (b) data uang (`pembayaran`, subtotal item) bernilai `null` untuk peran tanpa hak BYR, jadi Desainer dan Kepala Produksi tidak melihat harga; (c) daftar bawaan tidak memuat SELESAI dan DIBATALKAN; (d) galat baru `PESANAN_SUDAH_DIUBAH`, `TRANSISI_TIDAK_SAH`, `DP_BELUM_TERVERIFIKASI` (409); (e) endpoint `PUT /api/v1/pesanan/{id}/catatan` ditambahkan agar alur formulir ubah catatan (uji navigasi 3.3) tetap ada; teks formulir dipegang sebagai draf sampai server menerimanya; (f) status pesanan gabungan sementara = status pekerjaan paling awal di urutan PRD 5.2, ditetapkan ulang di TASK-034; (g) navigasi dan tautan notifikasi memakai **id** pesanan, bukan nomor tampilan; (h) tindakan maju untuk seluruh pesanan tampil di kartu kepala, tindakan per jalur di kartu jalurnya, pembatalan (butuh alasan) dan ubah catatan di lembar "Aksi pesanan"; tombol lembar aksi menempel di bawah layar; (i) data contoh bertanda DEMO (`PSN-DEMO-000x`) menggantikan data lama `CONTOH-00x`; nilai uang di data contoh hanya ilustrasi, bukan harga DAD. Penyimpangan dari rancangan Stitch dicatat di `docs/desain/stitch/TASK-040.md`. | Diputuskan Claude 14 Desember 2026 |
| N53 | Server pesanan dua jalur dan mesin status (TASK-034) | Diputuskan Claude: (a) pesanan dari penawaran dibuat staf lewat `POST /api/v1/penawaran/{id}/pesanan` (PSN KELOLA: Owner, Manager, Admin), bukan otomatis saat pelanggan menyetujui, sesuai workflow-tim tahap 4; judul dan tenggat ditulis staf, penanggung jawab bawaan pembuatnya; satu penawaran hanya menjadi satu pesanan; (b) baris, spesifikasi, ukuran, dan harga versi yang disetujui disalin ke `item_pesanan`; biaya tambahan dan diskon disalin sebagai jumlah, sehingga kontrak rincian bayar ditambah `biayaTambahanRp` dan `diskonRp` (total = baris + biaya - diskon); (c) **syarat DP = nominal termin pertama versi yang disetujui** (sejalan T16), jadi tidak bergantung pada pembulatan N4; DP dianggap terverifikasi bila jumlah pembayaran `TERVERIFIKASI` yang tidak dibalik mencapai syarat itu; bukti yang menunggu verifikasi tidak dihitung; (d) satu `pekerjaan` per jalur; status pesanan = status pekerjaan yang paling belum maju (urutan MENUNGGU_DP, PROSES_DESAIN, MENUNGGU_PERSETUJUAN_DESAIN, PRODUKSI, PERBAIKAN, QC, MENUNGGU_PELUNASAN, SIAP_DISERAHKAN, SELESAI); karena status gabungan bisa melompat (misalnya PRODUKSI ke PERBAIKAN), trigger transisi PRD 5.2 menjaga status **pekerjaan**, bukan status gabungan; (e) hak tindakan: mulai desain PSN atau DSN KELOLA; draf desain DSN; revisi desain DSN atau PSN (Admin mencatat jawaban pelanggan); mulai produksi, produksi selesai, dan perbaikan selesai SPK; lulus QC dan perlu perbaikan QC; masuk PROSES_DESAIN atau PRODUKSI (termasuk revisi) selalu memeriksa DP; (f) **tutup pesanan dan pengajuan pembatalan ditahan**: tampil dengan `boleh: false` dan ditolak server sampai checklist tutup (PSN-08, TASK-062) dan alur pembatalan dengan persetujuan Owner serta ringkasan biaya (PSN-07, TASK-043) tersedia; perpindahan MENUNGGU_PELUNASAN ke SIAP_DISERAHKAN dibuat bersama verifikasi pelunasan (TASK-037); loloskan DP kurang dengan persetujuan Owner (PSN-04) menyusul di TASK-043; (g) daftar dan detail hanya memuat pesanan dari penawaran; pesanan cepat kasir tetap di antrean kasir (TASK-116); (h) penanda terlambat: tenggat sebelum hari ini (WIB) dan status belum SELESAI atau DIBATALKAN; saringan tenggat "7 hari" mencakup hari ini sampai 7 hari ke depan; (i) jenis pembayaran di riwayat (DP, termin, pelunasan) dihitung dari urutan dana tercatat, karena tabel pembayaran belum punya jenis tagihan (menyusul invoice TASK-035); (j) halaman daftar 30 pesanan dengan kursor (waktu ubah dan id). | Diputuskan Claude 14 Desember 2026 |
| N54 | Layar penawaran dan pesanan web manajemen (TASK-042a) | Diputuskan Claude: (a) TASK-042 dipecah: **042a** penawaran dan pesanan (backend sudah ada dari TASK-031 sampai TASK-034), **042b** pembayaran (menunggu kontrak TASK-041), dan **042c** formulir inquiry dan penawaran di web; selama 042c belum selesai, inquiry dan penawaran disusun dari aplikasi Android (TASK-039); (b) endpoint baru `GET /api/v1/penawaran` (PNW LIHAT) mengembalikan **versi terbaru** tiap penawaran dengan status efektif yang sama dengan rincian (menunggu persetujuan internal dan kedaluwarsa dibaca dari data, N49), saringan status, jalur (termasuk gabungan), cari (nomor penawaran, nomor inquiry, nama pelanggan atau usaha), dan kursor 30 baris seperti daftar pesanan; baris memuat rujukan pesanan bila sudah dibuat; (c) web memanggil layanan server yang sama dengan API (tanpa lompatan HTTP) dan memeriksa hak yang sama: lihat PNW LIHAT; kirim, versi baru, ganti tautan PNW KELOLA; buat pesanan PSN KELOLA; rincian penawaran web ditambah daftar versi dan pesanan terkait dari fungsi server `bacaKonteksPenawaran`; (d) menu web mengikuti `menu-peran.ts` (N8): pesanan untuk Owner, Manager, Admin; penawaran untuk Owner dan Admin; Desainer mendapat "Tidak punya akses" walau API memberinya PSN LIHAT, karena Desainer bekerja dari antrean desain di Android; (e) daftar memakai halaman kursor ("Halaman berikutnya", "Ke halaman pertama") dan urutan tetap terbaru diubah lebih dulu, tanpa urut per kolom, karena kontrak daftar belum menyediakan urutan lain; saringan disimpan di URL (`status`, `jalur`, `pj`, `tenggat`, `terlambat=ya`, `cari`, `kursor`); (f) sumber data contoh menghitung tombol tindakan pesanan dengan mesin status server (`mesin-status.ts`) dan alasan kirim penawaran dengan `alasanTidakBisaDikirim`, agar layar contoh sama dengan layar tersambung; Unduh PDF nonaktif di data contoh; (g) tombol Buat pesanan tampil sejak penawaran terkirim (nonaktif "Menunggu jawaban pelanggan") dan aktif setelah disetujui; judul bawaan nama usaha dan nomor penawaran, penanggung jawab bawaan pembuatnya. Rancangan Stitch dan penyimpangannya: `docs/desain/stitch/TASK-042a.md`. | Diputuskan Claude 14 Desember 2026 |
| N55 | Kontrak dan layar pembayaran Android (TASK-041) | Diputuskan Claude: (a) foto bukti dikirim **terpisah sebagai berkas biner** sesudah pembayaran tercatat, lewat antrean WorkManager yang mengirim ulang otomatis saat sinyal kembali; server menyaring berkas sama dengan **hash SHA-256** sehingga kirim ulang tidak menambah bukti; foto diperkecil ke sisi 2000 px JPEG di HP; (b) **tunai hanya lewat kasir**: di formulir catat pembayaran, Tunai tampil nonaktif dengan alasan dari server agar uang tunai selalu masuk sesi kasir dan struk; (c) foto bukti **wajib di layar** untuk transfer dan QRIS (1–5 foto), tetapi tetap hanya pendukung: status tetap `MENUNGGU_VERIFIKASI` sampai orang lain memverifikasi dari mutasi rekening atau tutup kasir; (d) daftar "Cocokkan dulu" (nominal, tanggal, rekening resmi) wajib dicentang sebelum tombol Verifikasi aktif; ini **penjaga di layar saja**, server tetap pemeriksa akhir; (e) refund diajukan lewat antrean persetujuan jenis `PEMBATALAN_REFUND`, nominal diputuskan Owner, lalu transfer dicatat dengan foto bukti; tidak ada refund tunai; (f) layar pembayaran berada di graf Pesanan (tombol "Kelola pembayaran" di detail pesanan untuk Owner, Manager, Admin); antrean verifikasi di menu Lainnya untuk Owner dan Manager; (g) pratinjau gambar bukti (unduhan dengan sesi staf) menyusul di tahap backend, layar frontend menampilkan ukuran dan waktu unggah; (h) semua tombol tindakan berasal dari daftar `tindakan` server, aplikasi tidak menambah tindakan sendiri. **Menunggu konfirmasi Owner** (hak akses dan data pribadi): (i) siapa yang boleh **membalik** pembayaran terverifikasi; data contoh memberinya ke Owner dan Manager (hak BYR SETUJUI); (ii) apakah nomor rekening pelanggan untuk refund perlu disimpan di sistem; sementara **tidak disimpan**, hanya tanggal transfer, catatan, dan foto bukti. | Diputuskan Claude 14 Desember 2026; butir (i) dan (ii) menunggu Owner |
| N56 | Formulir inquiry dan penawaran web manajemen (TASK-042c) | Diputuskan Claude: (a) alamat baru di bawah modul Penawaran: `/penawaran/inquiry/baru`, `/penawaran/inquiry/[id]` (rincian), `/penawaran/inquiry/[id]/ubah`, `/penawaran/inquiry/[id]/susun`, dan `/penawaran/[id]/ubah`; `/penawaran/inquiry` dialihkan ke daftar penawaran karena belum ada kontrak daftar inquiry; (b) web memanggil fungsi server yang sama dengan `/api/v1/inquiry/*` dan `/api/v1/penawaran` (`buatInquiry`, `ubahInquiry`, `buatPenawaran`, `ubahPenawaran`) dengan hak yang sama: rincian PNW LIHAT, selebihnya PNW KELOLA; perangkat tercatat "Web manajemen" di jejak audit; (c) isian diperiksa di peramban dengan skema kontrak yang sama dengan server lalu dipetakan ke pesan Indonesia per kolom; pratinjau total dan termin memakai `hitungPenawaran` server sehingga angka di layar sama dengan yang tersimpan; (d) pelanggan dipilih lewat pencarian repositori pelanggan (hak pelanggan tetap berlaku, paling banyak 8 hasil, minimal 2 huruf); pelanggan baru tetap ditambahkan di menu Pelanggan; pelanggan tidak bisa diganti setelah inquiry tercatat (kontrak); (e) item baru dari web selalu custom (`kodeProduk` kosong) karena kontrak katalog per varian belum punya pencarian web; item katalog dari Android dibawa apa adanya saat diubah; harga yang diketik atau diubah di web disimpan `MANUAL`, harga yang tidak diubah mempertahankan sumbernya; (f) susun penawaran mengambil satu baris per item inquiry dengan harga kosong (wajib diisi), termin bawaan DP 50% dan pelunasan 50% mengikuti aturan DP 50% sebelum produksi (CLAUDE.md bagian 6) dan bisa diubah; jatah revisi dan ketentuan pembatalan kosong berarti bawaan server (pengaturan per jalur E4 dan G2); batas diskon tidak ditebak layar, persetujuan diajukan server; (g) "Ubah draf" hanya untuk versi terbaru berstatus draf atau menunggu persetujuan internal; penawaran terkirim diubah lewat "Buat versi baru" (N49); penguncian optimis memakai `versiData` dan galat `PENAWARAN_SUDAH_DIUBAH`/`INQUIRY_SUDAH_DIUBAH` tampil apa adanya; (h) data contoh: inquiry `detail-inquiry-berhasil.json` dipakai dengan nomor DEMO `INQ-2026-0032` karena nomor aslinya sudah dipakai penawaran contoh PNW-2026-0012; inquiry untuk penawaran contoh lain dirakit dari barisnya; data contoh tidak meniru pengajuan persetujuan diskon dan jatah revisi bawaan; (i) formulir memakai `useJagaPerubahan` (tombol kembali, tautan, tutup tab) dan kunci idempotensi satu per formulir. Rancangan Stitch dan penyimpangannya: `docs/desain/stitch/TASK-042c.md`. | Diputuskan Claude 14 Desember 2026 |
| N57 | Layar pembayaran dan verifikasi web manajemen (TASK-042b) | Diputuskan Claude: (a) kontrak `daftarPembayaran` ditambah kueri opsional **`cari`** (nomor pesanan atau nama pelanggan, tanpa beda huruf besar dan kecil, 1–100 huruf), karena kriteria TASK-042b meminta cari; tidak mengubah respons; (b) web memakai **data contoh kontrak TASK-041 berlabel DEMO** sampai server pembayaran tersedia (TASK-036 sampai TASK-038), juga saat sumber data `api`; pesanan contoh tanpa berkas keuangan sendiri dirakit dari daftar pesanan kontrak (satu DP terverifikasi sebesar total dikurangi sisa); (c) **foto bukti hanya keterangannya** (tipe dan ukuran) yang dikirim di tahap ini; pratinjau di formulir dibuat di browser saja, dan layar verifikasi menampilkan kotak DEMO "Pratinjau foto tampil setelah penyimpanan berkas tersedia" sampai TASK-050; pemilih berkas memakai tombol "Pilih foto" agar tidak tampil teks bawaan browser berbahasa Inggris; (d) aturan verifikasi sama dengan Android (N55): pencatat tidak boleh memverifikasi (R07), **pembayaran yang dicatat Manager hanya bisa diverifikasi Owner** (TASK-037 langkah 1), daftar "Cocokkan dulu" tiga butir dan sumber pencocokan wajib sebelum tombol Verifikasi aktif, tolak dan balik wajib beralasan minimal 5 huruf; semua tombol berasal dari daftar `tindakan` server; (e) alamat: `/pembayaran` (antrean, bawaan "Menunggu verifikasi", **terlama lebih dulu** tanpa urut per kolom agar tidak ada yang tertinggal; saringan status, metode, cari, kursor di URL), `/pembayaran/{id}` (foto bukti berdampingan dengan rincian), `/pesanan/{id}/pembayaran` (ringkasan dana, riwayat, catat pembayaran, ajukan refund; tautan "Kelola pembayaran" dari detail pesanan), `/pembayaran/refund/{id}` (tahapan, rincian, catat transfer refund oleh Owner atau Manager); semua memakai modul menu `pembayaran` (Owner, Manager, Admin); (f) aturan formulir web disalin dari `AturanPembayaran.kt` (metode tersedia, nominal di atas nol, tanggal tidak di masa depan menurut WIB, rekening resmi dan 1–5 foto untuk transfer dan QRIS, nominal cepat sisa tagihan dan kekurangan DP); (g) Stitch model bawaan dua kali habis waktu tanpa layar, jadi rancangan dibuat ulang dengan model Flash-Lite dan prompt ringkas (`docs/desain/stitch/TASK-042b.md`). Butir N55 (i) dan (ii) tetap menunggu Owner. | Diputuskan Claude 14 Desember 2026 |
| N58 | Penomoran dokumen dan invoice (TASK-035) | Diputuskan Claude: (a) **satu invoice untuk satu termin** versi penawaran yang disetujui; termin pertama berjenis `DP`, termin terakhir `PELUNASAN`, di antaranya `TERMIN`; nominal, rincian, total pekerjaan, dan termin sebelumnya **disalin** dari penawaran saat invoice dibuat, staf tidak mengetik nominal; satu invoice aktif per termin (setelah void boleh dibuat lagi); (b) **nomor `INV-TTTT-NNNN` diambil saat terbit**, bukan saat draf, dari `penghitung_dokumen` di transaksi yang sama, sehingga draf tidak memakai nomor dan nomor tidak terlompat; invoice yang di-void tetap menyimpan nomornya; (c) **invoice DP dibuat otomatis** di transaksi keputusan pelanggan (tautan penawaran) dari termin pertama, dan langsung terbit bila rekening resmi sudah diatur; bila rekening belum diatur (G1), invoice tetap draf dengan alasan "Rekening resmi belum diatur" dan staf menerbitkannya setelah Owner mengisi rekening; termin pertama bernominal nol tidak dibuatkan invoice; (d) invoice terbit **terkunci di basis data**: yang masih boleh berubah hanya status pembayaran (`TERBIT`, `SEBAGIAN_DIBAYAR`, `LUNAS`, diisi TASK-036) dan data void; invoice dan rinciannya tidak bisa dihapus; (e) **void**: draf dibatalkan langsung oleh staf BYR KELOLA (belum bernomor); invoice terbit dibatalkan langsung oleh Owner, peran lain mengajukan permintaan persetujuan `VOID` (Manager memeriksa, Owner menyetujui) lalu memanggil void lagi setelah disetujui; pemicu basis data menolak void lewat persetujuan yang belum disetujui; invoice yang sudah ada pembayarannya dikoreksi lewat refund atau nota kredit (TASK-038); (f) invoice terhubung ke penawaran; nomor pesanan ditampilkan bila staf sudah membuat pesanannya (pesanan dibuat sesudah persetujuan, TASK-034); (g) PDF invoice memakai templat TASK-032, mencetak rekening resmi salinan saat terbit saja, ketentuan pembatalan dari penawaran di invoice DP (BYR-12), dan kalimat bahwa pembayaran diakui setelah dana diverifikasi, bukan dari tangkapan layar; pajak belum dicantumkan (G4); (h) hak: lihat BYR LIHAT (Owner, Manager, Admin), buat, terbit, dan void BYR KELOLA. **Menunggu Owner**: (i) **batas waktu bayar** invoice DP otomatis; sementara kosong dan bisa diisi staf saat membuat draf atau menerbitkan, tanpa angka bawaan; bila Owner menetapkan jumlah hari, akan menjadi kunci pengaturan baru. | Diputuskan Claude 14 Desember 2026; butir (i) menunggu Owner |
| N59 | Pencatatan pembayaran, alokasi, dan dana belum teridentifikasi (TASK-036) | Diputuskan Claude: (a) **rekening tujuan** diambil dari pengaturan toko bagian Pembayaran (transfer bank dan QRIS) dengan id tetap `TRANSFER` dan `QRIS`; label rekening (bank, nomor tersamar, atas nama) **disalin** ke baris pembayaran saat dicatat; bila rekening belum diatur (G1) pencatatan ditolak dengan pesan "Rekening resmi belum diatur", tidak ada rekening contoh; (b) **tunai hanya diterima di kasir** (sesi kasir), endpoint catat menolak metode tunai; (c) pembayaran baru berstatus `MENUNGGU_VERIFIKASI` dan **tidak pernah langsung lunas**; tanggal bayar tidak boleh di masa depan; kunci idempotensi wajib; (d) **alokasi otomatis** ke invoice terbit pesanan yang sama, termin terkecil dulu, saat pembayaran dicatat dan saat invoice baru terbit; total alokasi per pembayaran dan per invoice dijaga pemicu basis data (R16); alokasi hanya ditambah, tidak diubah atau dihapus; urutan kunci pesanan → pembayaran → invoice untuk mencegah deadlock; (e) **kelebihan bayar** dihitung server (BYR-11) dan menjadi saldo pelanggan; status invoice (`SEBAGIAN_DIBAYAR`, `LUNAS`) dan tabel `saldo_pelanggan` diperbarui dari pembayaran **terverifikasi** saja, lewat fungsi yang dipanggil verifikasi di TASK-037; (f) **dana belum teridentifikasi** dicatat staf BYR KELOLA lalu dicocokkan ke satu atau beberapa pesanan dengan total ≤ sisa dana; setiap pesanan mendapat baris pembayaran sendiri yang merujuk dana dan tetap menunggu verifikasi; pencocokan memakai versi (penguncian optimis) dan kunci baris; pembayaran yang ditolak membebaskan sisa dana; belum ada layar, hanya kontrak dan endpoint; (g) unggah bukti, alasan tolak tersimpan, refund, dan alasan pembalik menyusul di TASK-037, TASK-038, dan TASK-050; layar web dan Android disambungkan di TASK-038 (KB-K); (h) hak: lihat BYR LIHAT (Owner, Manager, Admin), catat dan cocokkan BYR KELOLA; pencatat tidak boleh memverifikasi (R07), pembayaran yang dicatat Manager hanya diverifikasi Owner. | Diputuskan Claude 15 Desember 2026 |
| N60 | Pelunasan pesanan proyek di kasir (TASK-118) | Diputuskan Claude: (a) pelunasan hanya untuk pesanan bersumber penawaran (Jalur Proyek) yang belum selesai atau dibatalkan; cari dengan nomor pesanan atau nama pelanggan, paling banyak 20 hasil; (b) hak **KSR KELOLA** (Owner, Admin); Manager hanya melihat, sama dengan aturan kasir; (c) pembayaran wajib masuk **sesi kasir yang dibuka pengguna itu sendiri**; tanpa sesi terbuka tagihan tetap bisa dilihat, tombol Terima nonaktif dengan alasan; (d) pembayaran baru berstatus `MENUNGGU_VERIFIKASI` (tidak pernah langsung lunas) dan dialokasikan ke invoice terbit seperti N59; harus ada invoice terbuka, kalau belum ada kasir diminta meminta Admin menerbitkannya; kunci idempotensi wajib; (e) **tunai dihitung sudah diterima untuk serah terima** (perluasan N39): bila tunai menutup sisa tagihan, pekerjaan `MENUNGGU_PELUNASAN` pindah ke `SIAP_DISERAHKAN` dengan riwayat `LUNAS_DI_KASIR`; uangnya tetap diverifikasi saat tutup kasir; QRIS dan transfer menunggu verifikasi mutasi (TASK-037) sebelum serah terima; (f) **kelebihan bayar** hanya untuk pelanggan terdaftar dan menjadi saldo pelanggan setelah terverifikasi; pesanan tanpa pelanggan terdaftar menolak nominal di atas sisa; (g) verifikasi tutup kasir kini juga memperbarui status invoice dan saldo pelanggan untuk tunai yang diverifikasi; laporan harian dan ringkasan sesi menghitung transaksi dan uang dari pembayaran per sesi, sehingga pelunasan ikut terhitung; (h) tombol serah terima tetap terkunci dengan alasan sampai pencatatan serah terima ada (TASK-054); kuitansi dan struk pelunasan menyusul (TASK-037 dan sesudahnya). Desain: `docs/desain/stitch/TASK-118.md`. | Diputuskan Claude 15 Desember 2026 |
| N61 | Verifikasi pembayaran dua orang dan kuitansi (TASK-037) | Diputuskan Claude: (a) endpoint `POST /api/v1/pembayaran/{id}/verifikasi` untuk hak **BYR SETUJUI** (Owner, Manager); pencatat tidak boleh memutuskan pembayarannya sendiri (server `PENCATAT_TIDAK_BOLEH_VERIFIKASI` dan `CHECK pencatat_bukan_pemverifikasi`); pembayaran yang dicatat Manager hanya diputuskan Owner (`VERIFIKASI_PERLU_OWNER`); (b) QRIS dan transfer diverifikasi dari **mutasi rekening**; **tunai hanya lewat tutup kasir** (endpoint menolak tunai dan sumber `TUTUP_KASIR`), dan verifikasi tutup kasir kini mencatat sumber `TUTUP_KASIR`; (c) tolak wajib beralasan 5–300 karakter; keputusan, sumber, dan alasan terkunci di basis data (kolom baru migrasi 0034); koreksi lewat pembalik (TASK-038); sesudah ditolak, pembayaran lain dialokasikan ulang ke invoice yang terbuka lagi; (d) sesudah terverifikasi: status invoice dan saldo pelanggan disamakan; **pekerjaan `MENUNGGU_DP` pindah otomatis ke `PROSES_DESAIN`** bila DP terverifikasi mencapai syarat DP (riwayat `DP_TERVERIFIKASI`), sesuai `docs/alur-pembayaran.md` bagian 4 langkah 6 dan TASK-037; DP kurang tidak memindahkan (persetujuan Owner di TASK-043, N53(f)); pekerjaan `MENUNGGU_PELUNASAN` pindah ke `SIAP_DISERAHKAN` bila tagihan tertutup, tunai kasir yang menunggu tutup kasir ikut dihitung (N60; riwayat `PELUNASAN_TERVERIFIKASI`); pesanan kasir QRIS atau transfer pindah ke `PRODUKSI` (perlu dikerjakan) atau `SIAP_DISERAHKAN` (N42); perpindahan ini tercatat di jejak audit verifikasi, bukan di riwayat tahap antrean; QRIS kasir yang ditolak tetap `MENUNGGU_PELUNASAN`; (e) **kuitansi** bernomor `KWT-tahun-urut` dari `penghitung_dokumen` terbit sekali untuk pembayaran pesanan proyek yang terverifikasi (lewat endpoint ini maupun tutup kasir); PDF berkop dibuat dari data tersimpan saat diunduh di `GET /api/v1/pembayaran/{id}/kuitansi/pdf` (BYR LIHAT, di luar kontrak JSON seperti N50); penjualan kasir memakai struk, bukan kuitansi; (f) **perlu keputusan Owner:** PRD bagian 5.2 punya panah `MENUNGGU_DP → PRODUKSI` ("DP terverifikasi dan file final dari pelanggan"). Karena pekerjaan kini otomatis masuk `PROSES_DESAIN` saat DP terverifikasi, jalur langsung produksi itu tidak lagi terjangkau dari `MENUNGGU_DP`; sementara pesanan yang file-nya sudah final dilewatkan dari `PROSES_DESAIN`. Owner diminta memilih: tetap begini, atau pekerjaan berpenanda "file final" langsung ke `PRODUKSI`. **Owner memutuskan tetap begini** (15 Desember 2026): DP terverifikasi selalu masuk `PROSES_DESAIN`; pesanan dengan file final dilewatkan dari `PROSES_DESAIN` oleh desainer. | Diputuskan Claude 15 Desember 2026; butir (f) diputuskan Owner 15 Desember 2026 |
| N62 | Pembalik, refund, dan nota kredit (TASK-038) | Diputuskan Claude: (a) **pembalik** `POST /api/v1/pembayaran/{id}/pembalik` hanya Owner atau Manager (BYR SETUJUI), wajib beralasan 5–300 karakter, dengan `versiData` dan kunci idempotensi; hanya pembayaran **terverifikasi** pesanan proyek (bukan tunai dan bukan penjualan kasir: uang laci dikoreksi lewat void kasir, uang yang sudah diterima dikembalikan lewat refund transfer); pembayaran asal tidak diubah nilainya, koreksinya baris baru `DIBALIK` yang merujuknya dan menyimpan alasan di kolom terkunci `alasan_pembalik` (migrasi 0035, pemicu `jaga_pembayaran`); catatan asal tetap tampil bertanda dibalik dan kuitansinya bertanda "DIBATALKAN (DIBALIK)"; sesudahnya pembayaran lain dialokasikan ulang, status invoice dan saldo pelanggan disamakan; **status pesanan tidak mundur otomatis** (ditindaklanjuti Owner atau Manager, tercatat di audit); pembalik ditolak bila dana bersih sesudahnya lebih kecil dari refund yang masih berjalan atau sudah ditransfer; (b) **refund** `POST /api/v1/pesanan/{id}/refund` diajukan Admin atau Manager dan masuk antrean persetujuan `PEMBATALAN_REFUND` (pengajuan Admin: periksa Manager lalu setujui Owner; pengajuan Manager: Owner); status refund dibaca dari persetujuan dan data transfer, tidak disimpan sendiri; nominal yang disetujui sama dengan nominal usulan, Owner yang ingin nominal lain menolak dengan alasan lalu staf mengajukan ulang; (c) batas nominal: dana terverifikasi bersih dikurangi refund yang masih berjalan; tabel `refund` terkunci (tidak bisa dihapus, data pengajuan tidak bisa diubah, transfer hanya sekali dan hanya sesudah disetujui); (d) **transfer** `POST /api/v1/refund/{id}/transfer` dicatat Owner atau Manager dengan minimal satu foto bukti direncanakan; tidak ada refund tunai dari laci; **nota kredit** `NKR-tahun-urut` terbit di transaksi yang sama, merujuk invoice terbit terakhir pesanan (atau tanpa rujukan bila belum ada invoice terbit), PDF di `GET /api/v1/refund/{id}/nota-kredit/pdf` (BYR LIHAT, di luar kontrak JSON seperti N50); dana direfund mengurangi dana bersih pesanan dan saldo pelanggan; (e) `GET /api/v1/pembayaran` (BYR LIHAT): bawaan menunggu verifikasi, terlama dulu, kursor 50 baris, saringan status, metode, dan cari nomor pesanan atau nama pelanggan; ringkasan jumlah dan total untuk seluruh hasil; (f) unggah foto bukti pembayaran dan bukti refund menyusul di TASK-050 (penyimpanan berkas); nota kredit untuk koreksi turun lewat penawaran revisi (kasus 9) ikut perubahan order, bukan task ini; penyambungan layar web dan Android (KB-K) dikerjakan di TASK-038b: layar web `/pembayaran`, rincian pembayaran, refund, dan pembayaran pesanan memakai layanan server saat sumber data `api` (`repositori-pembayaran-server.ts`), dengan tautan unduh nota kredit untuk refund yang sudah ditransfer; Android sudah memakai endpoint yang sama lewat `ApiPembayaranRepository` (TASK-041). **Sampai TASK-050 selesai, foto bukti belum tersimpan di mode API**: web menampilkan "pembayaran tercatat, tetapi foto gagal dikirim" dengan alasannya, dan antrean unggah Android menandai foto ditolak server; pembayaran tetap tercatat dan diverifikasi dari mutasi rekening, bukan dari foto. Tautan kuitansi di web menyusul setelah kontrak memuat nomor kuitansi (penjualan kasir tidak punya kuitansi); (g) **perlu konfirmasi Owner:** (i) Owner tidak mengajukan refund sendiri, agar keputusan tetap dua orang (BYR-10); (ii) selama pesanan masih berjalan (belum selesai dan belum dibatalkan) hanya **kelebihan bayar** yang bisa direfund, sehingga tagihan pesanan yang sedang dikerjakan tidak terbuka lagi; refund DP saat pembatalan diajukan setelah pesanan dibatalkan dan diputuskan Owner sesuai syarat G2. **Owner menyetujui kedua butir (g)** (15 Desember 2026). | Diputuskan Claude 15 Desember 2026; butir (g) disetujui Owner 15 Desember 2026 |
| N63 | Layar desain Android (TASK-055) | Diputuskan Claude: (a) kontrak `server/src/kontrak/desain/` (6 endpoint: antrean, rincian, buat versi, unggah berkas, tindakan, cek siap cetak) **tanpa data uang sama sekali**; tes kontrak menolak kunci berakhiran `Rp` atau berawalan harga, nominal, pembayaran, biaya, sehingga desainer tidak melihat pembayaran (F-051); (b) status pekerjaan desain `DIKERJAKAN`, `MENUNGGU_PERSETUJUAN`, `REVISI_DIMINTA`, `DISETUJUI`, `FINAL`; antrean empat tab (Dikerjakan, Menunggu pelanggan, Revisi masuk, Cek siap cetak), desain final keluar dari antrean; (c) hak mengikuti matriks DSN migrasi 0005: Owner dan Desainer mengelola; Manager dan Admin hanya melihat (daftar `tindakan` kosong); peran lain ditolak; tombol hanya dari daftar `tindakan` server, yang belum boleh tampil nonaktif dengan alasannya; (d) **persetujuan dan permintaan revisi hanya oleh pelanggan lewat tautan status** (DSN-04, TASK-058); staf tidak bisa menyetujui atas nama pelanggan; pencatatan revisi oleh Admin dari WhatsApp belum ada dan menunggu TASK-058; (e) unggah draf dua langkah: versi dibuka dengan kunci idempotensi dan jumlah berkas direncanakan (1–10), lalu berkas dikirim satu per satu (JPG, PNG, WebP, PDF; batas teknis 20 MB sama dengan berkas toko); bila putus di tengah, unggah dilanjutkan ke versi yang sama dan kirim ke pelanggan terkunci sampai berkas lengkap; antrean unggah tahan mati (WorkManager) seperti foto bukti pembayaran belum dipakai untuk draf, karena draf diunggah desainer di tempat kerja; (f) revisi di atas jatah tidak bisa dimulai sebelum biaya tambahan disetujui pelanggan (`REVISI_MELEBIHI_JATAH`); jatah revisi berasal dari produk dan bila belum diatur ditampilkan apa adanya, angka jatah tidak dikarang; (g) cek siap cetak hanya untuk Jalur Cetak; butirnya (ukuran, resolusi, mode warna, batas potong) dikirim server dan wajib dicentang semua; angka dpi dan bleed tidak ditulis di aplikasi; (h) menu Produksi Android kini berupa **pusat produksi** berisi Antrean desain (DSN LIHAT) dan Antrean pesanan kasir (N42b); SPK dan QC menyusul di TASK-056 dan TASK-057; Manager tetap tanpa menu Produksi (N8). Desain: `docs/desain/stitch/TASK-055.md`. | Diputuskan Claude 15 Desember 2026 |
| N64 | Layar SPK dan antrean Android (TASK-056) | Diputuskan Claude: (a) kontrak `server/src/kontrak/spk/` (7 endpoint: antrean, rincian, perbarui tahap, catat kendala, unggah foto progres, minta klarifikasi, jawab klarifikasi) **tanpa data uang**; tes kontrak menolak kunci uang; (b) status SPK `SIAP_DIKERJAKAN`, `DIKERJAKAN`, `TERTAHAN`, `SELESAI`; tahap kerja berurutan (`BELUM`, `DIKERJAKAN`, `SELESAI`), hanya satu tahap aktif dan tahap berikut baru bisa dimulai setelah tahap sebelumnya selesai; (c) **antrean per peran** berupa tab yang dikirim server (`tabTersedia`): Desainer hanya Jalur Cetak, Kepala produksi dan Produksi hanya Jalur Proyek, Owner, Manager, dan Admin keduanya; tab Tertahan untuk semua; Produksi membuka saringan "Hanya pekerjaan saya" sejak awal; antrean diurutkan yang terlambat dulu lalu tenggat; (d) hak: Owner, Admin, Desainer, Kepala produksi, Produksi mengelola; Manager hanya melihat dan tetap tanpa menu Produksi (N8), rute SPK tetap menerima Manager bila dibuka dari tautan; tombol hanya dari daftar `tindakan` server, yang belum boleh tampil nonaktif dengan alasannya; (e) **Hentikan dan minta klarifikasi** menahan SPK (`TERTAHAN`): perubahan tahap ditolak (`SPK_TERTAHAN`), tetapi kendala dan foto progres tetap boleh; klarifikasi hanya dijawab Owner, Admin, atau Kepala produksi, lalu SPK kembali ke status sebelumnya; alasan dan catatan 5–500 huruf; perubahan bersamaan ditolak dengan `SPK_SUDAH_DIUBAH` (penguncian optimis `versiData`); (f) foto progres memakai **antrean unggah WorkManager yang sama** dengan foto bukti pembayaran (jenis baru `PROGRES_SPK` dengan `tahapId`), sehingga foto tetap terkirim setelah koneksi pulih; foto dikompres di HP (sisi terpanjang 2000 piksel, JPEG mutu 85); batas teknis 20 MB sama dengan berkas toko; foto sama tidak tercatat dua kali; (g) kamera memakai **CameraX 1.7.0** (stabil), izin kamera diminta saat dibutuhkan; bila ditolak atau HP tanpa kamera, foto dipilih dari galeri; (h) **Buka di Google Maps** memakai titik lokasi bila ada, bila belum ditandai memakai pencarian alamat dengan keterangan di layar; lokasi hanya untuk Jalur Proyek; (i) di luar cakupan: penerbitan SPK (SPK-01) ada di TASK-052, dan pencatatan bahan aktual, output, dan sisa ke stok (SPK-05) menyusul bersama modul STK; (j) menu Produksi Android kini berisi Antrean desain, **Antrean SPK**, dan Antrean pesanan kasir; QC dan serah terima menyusul di TASK-057. Desain: `docs/desain/stitch/TASK-056.md`. | Diputuskan Claude 15 Desember 2026 |
| N65 | Pembatalan pesanan dengan persetujuan Owner (TASK-043a) | Diputuskan Claude: (a) TASK-043 dipecah: **TASK-043a pembatalan** (PSN-07, U13) dan **TASK-043b permintaan perubahan order** (PSN-06); (b) endpoint `GET/POST /api/v1/pesanan/{id}/pembatalan` dan `POST /api/v1/pesanan/{id}/pembatalan/jalankan`, hak **PSN KELOLA** (Owner, Manager, Admin); tindakan umum `AJUKAN_PEMBATALAN` di `/tindakan` kini ditolak dan diarahkan ke formulir agar alasan dan biaya tercatat; (c) alur dua langkah seperti void invoice: Admin atau Manager **mengajukan** (alasan 5–500 huruf, biaya yang sudah keluar opsional dan **diisi manual** karena modul biaya belum ada, catatan biaya opsional) → masuk antrean persetujuan `PEMBATALAN_REFUND` (Admin: periksa Manager lalu setujui Owner; Manager: Owner) → setelah disetujui pengaju **menjalankan**; Owner membatalkan langsung (tercatat di jejak audit, N29); pesanan yang penawarannya ditolak atau kedaluwarsa juga langsung, sesuai TASK-043 langkah 2; (d) yang dibatalkan: semua pekerjaan aktif dan pesanan menjadi `DIBATALKAN` dengan riwayat beralasan; tabel `pembatalan_pesanan` (migrasi 0036) tidak bisa dihapus, data pengajuan terkunci, satu pembatalan per pesanan, dan dijalankan hanya setelah persetujuannya disetujui (pemicu basis data); ringkasan dana disimpan sebagai salinan saat diajukan; (e) **pembatalan hanya sampai tahap produksi**: status pesanan `PENAWARAN_TERKIRIM`, `MENUNGGU_DP`, `PROSES_DESAIN`, `PRODUKSI` (daftar `TINDAKAN_SAH` yang sudah ada); pesanan gabungan ditolak bila salah satu pekerjaan aktifnya sudah lewat produksi (QC dan seterusnya); (f) **dipilih Claude untuk melindungi ringkasan dana:** pembatalan ditolak selama masih ada pembayaran `MENUNGGU_VERIFIKASI`; staf diminta memverifikasi atau menolaknya dulu; (g) **DP tidak dikembalikan (G2)**: layar menampilkan "DP tidak dikembalikan" = min(dana terverifikasi bersih, syarat DP) dan "kelebihan di atas DP"; pembatalan **tidak pernah membuat refund**; kelebihan di atas DP diajukan lewat refund biasa (N62) setelah pesanan dibatalkan; invoice yang belum dibayar tidak di-void otomatis (lewat void invoice bila perlu); (h) **perlu keputusan Owner (data bertentangan):** batas refund N62 untuk pesanan `DIBATALKAN` adalah seluruh dana terverifikasi bersih, sedangkan G2 menyatakan DP tidak dikembalikan. Batas tidak diubah diam-diam: Owner tetap pemutus setiap refund. Owner diminta memilih: (i) batas refund pesanan dibatalkan = dana di atas DP saja, atau (ii) tetap seluruh dana dengan keputusan Owner per kasus (misalnya kebijakan khusus); (i) layar web `/pesanan/{id}/pembatalan` dan layar Android "Batalkan pesanan" dibuka dari tindakan pembatalan di detail pesanan; tombol batal di dialog bertuliskan "Kembali" agar tidak tertukar dengan "Batalkan pesanan"; tombol bahaya publik `TombolBahaya` ditambahkan ke `core/desain`. Desain: `docs/desain/stitch/TASK-043a.md`. | Diputuskan Claude 15 Desember 2026; butir (h) menunggu Owner |
| N66 | Layar QC dan serah terima Android (TASK-057) | Diputuskan Claude: (a) kontrak `server/src/kontrak/qc/` (4 endpoint: antrean, rincian, unggah foto bukti, simpan hasil) dan `server/src/kontrak/serah-terima/` (4 endpoint: antrean, rincian, unggah foto, serahkan) **tanpa nominal uang**: serah terima hanya membawa `pembayaran.lunas` dan `pembayaran.tempoDisetujui`; (b) hak: Owner, Admin, Kepala produksi mencatat QC dan serah terima; Manager hanya melihat (tetap tanpa menu Produksi, N8); Kepala produksi hanya melihat Jalur Proyek, Owner, Manager, Admin kedua jalur; (c) status QC `MENUNGGU`, `PERBAIKAN`, `MENUNGGU_KEPUTUSAN`, `LULUS`, `DITOLAK`; checklist per kelompok SOP bagian 10 (ukuran, bahan, warna, finishing, konstruksi, fungsi, jumlah, kebersihan dan kemasan); butir tidak sesuai wajib catatan; hasil QC-03: **Lulus** hanya bila semua butir sesuai, **Perbaikan** wajib alasan dan penanggung jawab, **Tolak** wajib alasan lalu menunggu keputusan Manager; keputusan Manager atas hasil tolak (perbaiki, buat ulang, terima dengan catatan) menyusul di modul persetujuan (TASK-053); (d) **foto bukti QC wajib untuk Jalur Proyek** (QC-04), minimal satu foto di putaran berjalan sebelum hasil disimpan; foto QC dan serah terima **dikirim langsung**, bukan lewat antrean unggah WorkManager seperti foto progres SPK (N64 f), karena penyimpanan hasil merujuk foto yang sudah diterima server; (e) serah terima **terkunci** selama saldo belum lunas dan tempo belum disetujui Owner, sesuai aturan bisnis; tombol Serahkan tampil nonaktif dengan alasan dari server; batas tempo tidak ditulis di aplikasi (menunggu G5); (f) cara serah terima: Ambil di toko, Ekspedisi (wajib nomor resi, kurir boleh kosong), **Instalasi hanya Jalur Proyek** dan wajib foto sesudah; foto sebelum dan sesudah hanya untuk Jalur Proyek; (g) penyerahan **boleh bertahap per item** (SRT-04): jumlah per item 1 sampai sisa, status `SEBAGIAN` sampai semua item habis; (h) **tanda tangan pelanggan digambar di layar** dan dikirim sebagai PNG base64 (lebar paling besar 600 piksel, batas teknis 400.000 karakter); nama penerima wajib; kondisi Baik atau Ada catatan (catatan minimal 5 huruf); (i) **garansi instalasi mulai hari serah terima**; lamanya mengikuti produk di server, tidak ditulis di aplikasi; (j) penguncian optimis `versiData` (`QC_SUDAH_DIUBAH`, `SERAH_TERIMA_SUDAH_DIUBAH`) dan kunci idempotensi; (k) kamera CameraX dipindah ke modul bersama `core/kamera` agar dipakai SPK, QC, dan serah terima; layar QC dan serah terima digabung di satu modul `fitur/pascaproduksi` (bukan `fitur/qc` dan `fitur/serah-terima` seperti tertulis di TASKS) agar komponen bersama tidak disalin; (l) menu Produksi Android kini berisi Antrean desain, Antrean SPK, **Antrean QC**, **Serah terima**, dan Antrean pesanan kasir; (m) di luar cakupan: invoice pelunasan otomatis saat QC lulus (QC-05) dan aturan server di TASK-053/TASK-054. Desain: `docs/desain/stitch/TASK-057.md`. | Diputuskan Claude 15 Desember 2026 |
| N67 | Permintaan perubahan order (TASK-043b) | **Diputuskan Owner 15 Desember 2026:** (a) **setiap perubahan order wajib disetujui Owner**, berapa pun selisih harganya (batas Rp30.000 di N6 tidak berlaku untuk perubahan order); jenis persetujuan `PERUBAHAN_ORDER` kini tidak berbatas (`JENIS_BERBATAS` hanya DISKON dan PO); (b) **produksi tetap memakai spesifikasi lama** sampai perubahan disetujui pelanggan dan Owner lalu diterapkan; (c) DP saat harga naik: "ikuti sistem". **Ditafsirkan Claude dan dikonfirmasi Owner:** termin versi revisi menentukan syarat DP baru; kekurangannya ditagih lewat invoice DP baru berketerangan "(selisih setelah perubahan order)" sebesar syarat DP baru dikurangi invoice DP yang sudah terbit; bila harga turun tidak ada invoice baru, dan kelebihan bayar lewat refund dan nota kredit yang sudah ada (N62); pesanan `MENUNGGU_DP` yang dananya sudah memenuhi DP baru otomatis lanjut ke desain. **Diputuskan Claude:** (d) alur: Admin/Manager **mencatat** permintaan (5–1000 huruf) → Admin, Manager, Desainer (pekerjaan cetak), atau Kepala Produksi (pekerjaan proyek) **menilai dampak** bahan, jadwal, dan pekerjaan berjalan (tanpa melihat uang bila perannya tidak punya BYR LIHAT) → **revisi penawaran** dibuat dari versi pesanan, disunting di halaman penawaran, lalu dikirim ke pelanggan lewat tautan yang sama → setelah pelanggan setuju, Admin/Manager **mengajukan ke Owner** (antrean persetujuan: periksa Manager lalu setujui Owner) → **diterapkan**: item pesanan versi baru ditambahkan, item versi lama tidak dihapus tetapi tidak lagi dihitung (salinan tetap utuh), total, biaya tambahan, diskon, dan syarat DP pesanan diganti dari versi revisi; Owner yang mencatat sendiri boleh langsung menerapkan (tercatat di jejak audit, N29); (e) tabel `perubahan_order` (migrasi 0037, nomor `PRB-YYYY-NNNN`) tidak bisa dihapus; satu permintaan terbuka per pesanan; pemicu basis data menjaga urutan langkah, mengunci penilaian dan revisi, dan menolak penerapan sebelum versi revisi disetujui pelanggan dan persetujuan Owner disetujui; total dan syarat DP pesanan hanya bisa berubah lewat penerapan perubahan; (f) perubahan hanya sampai tahap produksi (`MENUNGGU_DP`, `PROSES_DESAIN`, `PRODUKSI`) dan ditolak bila salah satu pekerjaan sudah lewat produksi; **jalur (cetak/proyek) tidak boleh berubah** lewat perubahan order: perlu pembatalan dan pesanan baru; penerapan ditolak selama masih ada invoice draf dari versi lama; (g) penawaran yang sudah menjadi pesanan tidak bisa dibuat versi barunya langsung dari halaman penawaran; versi baru hanya lewat permintaan perubahan; pelanggan di tautan hanya melihat revisi dari perubahan yang terbuka; (h) draf revisi dari permintaan yang dibatalkan dipakai ulang oleh permintaan berikutnya; (i) belum ada notifikasi kejadian untuk perubahan order (jenis kejadian masih terbatas); dicatat untuk tahap notifikasi; (j) layar web dan Android dikerjakan di TASK-043b-2. | Diputuskan Owner 15 Desember 2026 (a–c); tafsiran butir (c) dikonfirmasi Owner 15 Desember 2026 |
| N68 | Hasil layar wajib sama dengan rancangan Stitch | **Owner menegaskan 15 Desember 2026:** desain UI wajib memakai Google Stitch untuk ke depannya (memperketat N46). Temuan: pada TASK-043b-2 rancangan sudah dibuat di Stitch, tetapi layar web dan Android yang dibangun menyimpang jauh (tahapan, ikon kartu, kotak dampak, tabel uang dan riwayat, ikon tombol) sehingga hasilnya seperti tidak memakai Stitch; diperbaiki di PR #89. Aturan yang berlaku mulai sekarang: (a) layar Compose dan Next.js **wajib mengikuti tata letak, urutan kartu, komponen, ikon, dan kerapatan** rancangan Stitch; (b) penyimpangan hanya boleh karena data yang tidak ada di kontrak, aturan bisnis (misalnya angka rekaan Stitch), aksesibilitas, atau batas komponen, dan **wajib dicatat** di tabel "Yang diambil dan yang diubah" berkas `docs/desain/stitch/TASK-XXX.md`; (c) setiap PR yang menambah atau mengubah layar **wajib melampirkan gambar perbandingan berdampingan** rancangan Stitch dan hasil (`docs/desain/stitch/TASK-XXX/banding-*.webp`); (d) PR layar tidak digabung sebelum perbandingan itu diperiksa dan selisihnya dijelaskan. | Ditegaskan Owner |
| N69 | Penyimpanan berkas dan unggah file pelanggan (TASK-050) | Diputuskan Claude: (a) **satu modul `server/src/modul/berkas`** dengan antarmuka `PenyimpananBerkas` dan implementasi disk lokal (`FOLDER_BERKAS`, bawaan `data/berkas`); penyimpanan S3-compatible cukup memenuhi antarmuka yang sama. (b) Tabel **`berkas`** (migrasi 0039) append-only: pemilik objek, jenis (`FILE_PELANGGAN` dulu; draf desain, foto kerja, dan bukti bayar ditambah task pemakainya), nama asli yang dirapikan, tipe hasil deteksi isi, ukuran, hash SHA-256, kunci simpan buatan server `tahun/bulan/uuid` (nama pelanggan tidak pernah menjadi jalur disk), dan pengunggah (staf, atau tautan beserta IP dan perangkat). (c) **Jenis berkas ditentukan dari isi** (tanda tangan biner JPEG, PNG, WEBP, PDF) dan ekstensi nama wajib cocok; HTML, SVG, skrip, program, dan arsip selalu ditolak `BERKAS_TIDAK_DIDUKUNG`. Format kerja desainer (AI, PSD, CDR) tidak diterima lewat tautan karena tidak bisa dipratinjau dan diperiksa; bila Owner ingin menerimanya, itu keputusan terpisah. (d) **Batas** jumlah, ukuran, dan jenis diambil dari pengaturan toko bagian Unggahan (satu sumber untuk toko online dan tautan unggah); selama ukuran belum diatur Owner, berlaku batas teknis 20 MB per berkas yang sudah ada di modul toko; jumlah berlaku per pesanan. Isi lebih besar ditolak sebelum dibaca seluruhnya. (e) **Tautan unggah** `/u/{kode}` memakai tabel `tautan_pelanggan` jenis baru `UNGGAH_BERKAS` (kode acak, hash, salinan terenkripsi, pembatas laju per IP seperti N51); satu tautan aktif per pesanan, membuat tautan baru mencabut yang lama; unggahan ditutup saat pesanan selesai atau batal atau jumlah berkas penuh (`UNGGAHAN_DITUTUP`). Halaman tanpa nominal uang. (f) **Hak akses** mengikuti matriks yang ada: membuat tautan butuh PSN KELOLA (Owner, Manager, Admin); melihat daftar dan isi berkas butuh DSN LIHAT (Owner, Manager, Admin, Desainer); Produksi tidak bisa. (g) **Unduhan**: staf lewat `/api/v1/berkas/{id}` dengan sesi; pelanggan lewat URL bertanda tangan HMAC berumur 5 menit `/api/v1/berkas/unduh?t=…` (`KUNCI_URL_BERKAS`, atau kunci acak per proses bila tidak diatur). Respons berkas memakai `nosniff`, CSP `sandbox`, `no-store`, dan `noindex`. (h) Unggahan pelanggan tercatat di jejak audit (`BERKAS_DIUNGGAH_PELANGGAN`), pembuatan tautan juga (`TAUTAN_UNGGAH_DIBUAT`). (i) Migrasi diberi nomor 0039: 0037 dipakai TASK-043b (sudah di-merge) dan 0038 dipakai PR #88 (master operasional, agen lain). Rancangan Stitch: `docs/desain/stitch/TASK-050.md`. **Menunggu Owner:** angka ukuran maksimal per berkas dan jumlah berkas per pesanan di Pengaturan toko bagian Unggahan; folder cadangan berkas mengikuti N5. | Diputuskan Claude 15 Desember 2026 |
| N70 | SPK dan antrean produksi di server (TASK-052) | Diputuskan Claude: (a) **SPK terbit otomatis** di transaksi yang sama dengan tindakan pesanan `MULAI_PRODUKSI`. Tindakan itu hanya sah setelah desain disetujui atau dengan file final dari pelanggan, dan ditolak bila DP belum terverifikasi, sehingga syarat SPK-01 dijaga satu pintu (U06). Tidak ada tombol "Terbitkan SPK" terpisah. (b) Migrasi 0040: tabel `spk` (satu per pekerjaan, nomor `SPK-tahun-urut` dari penghitung dokumen), `penanggung_jawab_spk`, `tahap_spk`, `log_produksi`, dan `foto_progres`. Isi `foto_progres` disimpan di tabel `berkas` jenis `FOTO_PROGRES_SPK`. Salinan spesifikasi, tenggat, dan lokasi terkunci trigger. SPK tidak bisa dihapus. Log, penanggung jawab, dan foto bersifat append-only. (c) **Spesifikasi** disalin dari baris pesanan pekerjaan itu tanpa harga: jumlah, satuan, ukuran, spesifikasi, catatan. Lokasi Jalur Proyek diambil dari alamat pasang pertama pelanggan. Penanggung jawab diambil dari penanggung jawab pekerjaan, lalu pesanan, lalu pelaku. (d) **Tahap bawaan** (bukan angka bisnis, bisa disetel per produk nanti): Cetak "Persiapan file dan bahan, Cetak, Finishing"; Proyek "Persiapan bahan, Pengerjaan, Finishing". Pemasangan dicatat di serah terima (N66). (e) Tahap terakhir selesai berarti SPK selesai, dan pekerjaan pindah ke QC di transaksi yang sama (riwayat `SELESAI_PRODUKSI`). Tombol "Produksi selesai" di pesanan kini tampil nonaktif dengan alasannya. (f) Kendala dan foto tidak menaikkan `versiData`, agar kiriman antrean unggah HP tidak membuat tombol tahap tertolak. Foto yang sama (hash sama) tidak berlipat. (g) File final dan foto dibuka lewat `/api/v1/spk/{id}/berkas/{berkasId}` dan `/api/v1/spk/{id}/foto/{fotoId}` dengan hak SPK LIHAT dan jalur sesuai peran, sehingga Produksi tanpa hak desain tetap bisa membuka file kerjanya. Untuk sementara file final berisi file asli pelanggan (TASK-050); desain final berversi menyusul TASK-051. (h) SPK dari pekerjaan yang dibatalkan keluar dari antrean dan hanya bisa dilihat. (i) Sambungan layar Android TASK-056 ke API sungguhan (pengganti `FakeSpkRepository`) menyusul di task Android tersendiri. | Diputuskan |
| N71 | Desain berversi dan jatah revisi di server (TASK-051) | Diputuskan Claude: (a) **satu pekerjaan desain per pekerjaan pesanan** (`pekerjaan_desain`, migrasi 0041) dibuat otomatis saat pekerjaan masuk `PROSES_DESAIN` (tombol Mulai desain atau DP terverifikasi otomatis, N61); desainernya penanggung jawab pekerjaan, atau desainer yang membuat versi pertama. (b) **Versi draf** (`versi_desain`) dengan 1–10 berkas yang direncanakan; berkas diunggah satu per satu (jenis `DRAF_DESAIN`, hash ganda tidak berlipat) dan draf baru bisa dikirim setelah semua berkas masuk; versi terkirim dan berkasnya dikunci trigger. (c) **Keputusan pelanggan hanya lewat tautan desain** (jenis tautan `DESAIN`, alamat `/d/{kode}`, satu tautan aktif per pesanan; API publik `GET/POST /api/v1/tautan/{kode}/desain[/keputusan]`, halaman pelanggan di TASK-058). Keputusan menyimpan versi, waktu, IP, dan perangkat (`keputusan_desain`, append-only); keputusan atas versi lama ditolak `DESAIN_BERUBAH`. Tindakan pesanan `KIRIM_DRAF_DESAIN` dan `MINTA_REVISI_DESAIN` **ditahan** agar tidak ada jalan pintas. (d) **Jatah revisi** dibaca dari versi penawaran yang berlaku (`jatah_revisi`; kosong berarti tanpa batas); revisi yang melebihi jatah tetap tercatat tetapi **tidak bisa dimulai** (`REVISI_MELEBIHI_JATAH`) sampai biaya tambahan disetujui pelanggan dan Owner lewat **alur perubahan order** yang sudah ada (N67), yang menerbitkan versi penawaran baru dengan jatah lebih besar. Tidak ada angka biaya revisi yang dikarang. (e) **Cek siap cetak** (DSN-05) wajib untuk Jalur Cetak setelah disetujui: butir ukuran, resolusi, mode warna, batas potong (label saja; angka dpi dan bleed menunggu Owner); setelah lengkap desain menjadi `FINAL` dan versi disetujui menjadi file final. Jalur Proyek langsung `FINAL` saat disetujui. (f) `MULAI_PRODUKSI` dari `MENUNGGU_PERSETUJUAN_DESAIN` hanya sah bila desain pekerjaan itu `FINAL`. (g) Perbaikan sampingan: salinan item SPK kini hanya memuat item yang berlaku (item yang diganti perubahan order tidak ikut). (h) Android TASK-055 belum tersambung ke API (KB-K menyusul). | Diputuskan |
| N72 | QC server: checklist, foto bukti, hasil, dan invoice pelunasan (TASK-053) | Diputuskan Claude: (a) **pemeriksaan QC terbit otomatis** saat pekerjaan masuk QC (tahap SPK terakhir selesai), satu baris per pekerjaan (`pemeriksaan_qc`, migrasi 0042); `SELESAI_PERBAIKAN` membuka **putaran baru** pada baris yang sama, riwayat hasil per putaran append-only (`hasil_qc`, `butir_qc`, `foto_qc`). (b) **Templat checklist** bawaan per jalur (6 butir cetak, 8 butir proyek dari kelompok SOP bagian 10), bisa khusus per produk; butir berisi label saja, acuan diambil dari salinan spesifikasi SPK, **tanpa angka toleransi** (angka toleransi menunggu Owner). (c) **Pemeriksa bawaan** Admin untuk cetak dan Kepala produksi untuk proyek (QC-02); Kepala produksi hanya melihat Jalur Proyek; Manager hanya melihat; Desainer dan Produksi tidak punya akses QC (hak dari migrasi 0005, tidak diubah). (d) **Foto bukti wajib** untuk Jalur Proyek dan pekerjaan berisi item custom (tanpa produk katalog), minimal satu foto per putaran; foto sama (hash sama) tidak berlipat. (e) **LULUS** memindahkan pekerjaan ke `MENUNGGU_PELUNASAN` atau `SIAP_DISERAHKAN` sesuai sisa tagihan; saat seluruh pesanan menunggu pelunasan, **invoice termin terakhir dibuat otomatis** (diterbitkan bila rekening resmi sudah diisi, selain itu tetap draf). (f) **PERBAIKAN** memindahkan pekerjaan ke `PERBAIKAN` dengan alasan dan penanggung jawab dari tim jalur; perbaikan dikerjakan pada SPK yang sama, **tanpa dokumen SPK perbaikan terpisah**. (g) **TOLAK** membuat permintaan persetujuan `QC_TOLAK` (Manager; Owner langsung) dan pekerjaan tetap di QC; QC tampil `MENUNGGU_KEPUTUSAN`, lalu `DITOLAK` setelah diputuskan. (h) Tombol pesanan `LULUS_QC` dan `PERLU_PERBAIKAN` ditahan; hasil hanya dari menu QC. **Terbuka untuk Owner:** tindak lanjut setelah QC ditolak (perbaiki ulang, buat ulang dengan biaya, atau terima dengan potongan), angka toleransi per butir, dan perlu tidaknya dokumen SPK perbaikan terpisah. Layar Android QC (TASK-057) belum tersambung ke API. | Diputuskan |
| N73 | Tautan status pesanan dari basis data (TASK-058 backend) | Diputuskan Claude: (a) jenis tautan baru `STATUS` di `tautan_pelanggan` (migrasi 0043), satu tautan aktif per pesanan, alamat pendek `/s/{kode}` diteruskan ke `/toko/status/{kode}`; kode acak 128 bit disimpan sebagai hash, salinan terenkripsi bila `KUNCI_TAUTAN_PELANGGAN` diatur (sama dengan tautan penawaran, unggah, dan desain). (b) Staf berhak **kelola pesanan** (Owner, Manager, Admin, Kasir) melihat (`GET`) dan membuat ulang (`POST /api/v1/pesanan/{id}/tautan-status`) tautan; membuat ulang mencabut tautan lama dan tercatat di jejak audit. Melihat tautan pun butuh hak kelola karena halaman status memuat angka uang, sedangkan peran produksi tidak boleh melihat uang. Tombol salin tautan di layar staf menyusul di TASK-059 (WhatsApp satu ketuk). (c) **Lacak** (N29 c): bila tautan aktif bisa dibuka, kode yang sama dikembalikan agar tautan yang sudah dikirim tetap berlaku; bila belum ada atau server tanpa kunci, sistem membuat tautan baru (pelaku kosong di jejak audit, sumber `LACAK_PELANGGAN`) dan mencabut yang lama. Pembatas: 5 lacak gagal atau 10 kode salah per 15 menit per IP; jawaban gagal selalu sama. (d) Isi dari data asli: status dan riwayat pesanan, status per item dari pekerjaannya, desain (ringkasan semua pekerjaan desain, sisa revisi terkecil dari jatah penawaran), foto progres SPK dengan alamat unduh bertanda 5 menit, pembayaran hanya dari dana bersih terverifikasi, kontak dari pengaturan kanal (`kanal_whatsapp`, `kanal_google_maps`; format tak dikenal tidak ditampilkan). Tanpa nama, nomor, atau alamat pelanggan (TTS-03). (e) `serahTerima` boleh kosong dan tampil "Dikabari tim saat siap" sampai data serah terima ada (TASK-054). (f) Cakupan: pesanan dari penawaran (Jalur Cetak, Jalur Proyek, gabungan). Pesanan kasir dan pesanan toko online belum punya tautan status; menyusul bersama task server masing-masing. (g) Data contoh mendapat satu pesanan `[DEMO]` untuk setiap status agar tampilan HP setiap status diuji Playwright. (h) **Temuan:** halaman `/toko/status/{kode}` ada di dalam layout toko online, yang pada sumber `api` menutup semua halaman `/toko/*` selama profil toko belum mode PRODUKSI. Jadi tautan status pesanan asli baru bisa dibuka setelah toko online dibuka. Memisahkan halaman status dan lacak dari layout toko mengubah tata letak, sehingga dikerjakan sebagai task kecil terpisah dengan rancangan Stitch (sisa TASK-058). | Diputuskan Claude 16 Desember 2026 |
| N74 | Serah terima dan instalasi di server (TASK-054) | Diputuskan Claude: (a) migrasi 0044: `serah_terima` (satu per pekerjaan, status `MENUNGGU`, `SEBAGIAN`, `SELESAI`), `penyerahan` (satu baris per kali serah: cara, resi, kurir, kondisi, penerima, tanda tangan), `item_serah_terima` (jumlah per item per penyerahan), `foto_serah_terima`, `log_instalasi` (salinan lokasi dan jadwal saat instalasi), dan `garansi`. Semua append-only dengan pemicu; total jumlah per item dijaga pemicu agar tidak melebihi jumlah pesanan; berkas jenis baru `FOTO_SERAH_TERIMA` dan `TANDA_TANGAN`; hak `DELETE`/`TRUNCATE` dicabut dari role aplikasi. Nama `penyerahan` ditambahkan di samping empat tabel yang disebut TASKS agar satu kali serah (dengan tanda tangan dan resinya) tercatat utuh. (b) **Serah terima dibuat otomatis saat pekerjaan lulus QC**, baik masih menunggu pelunasan maupun langsung siap diserahkan; pekerjaan lama yang sudah lulus QC diisi oleh migrasi. Penanggung jawab: akun Admin aktif tertua untuk Jalur Cetak, Kepala produksi untuk Jalur Proyek (SRT-05). (c) **Kunci SRT-01 (U07)**: `lunas` dihitung dari saldo pesanan (dana terverifikasi dikurangi refund) sama dengan nol; server menolak `SERAH_TERIMA_TERKUNCI` selama belum lunas. **Tempo yang disetujui Owner belum punya mekanisme (G5), jadi `tempoDisetujui` selalu `false`** dan pesanan belum lunas tetap terkunci. Penyerahan juga mensyaratkan pekerjaan berstatus Siap diserahkan, yang dipindah otomatis oleh verifikasi pelunasan. (d) Hak mengikuti matriks SRT: Owner, Admin, Kepala produksi, dan Produksi (instalasi) mencatat; Manager hanya melihat; Kepala produksi dan Produksi hanya Jalur Proyek. (e) Penyerahan bertahap per item sampai sisa (SRT-04); foto dipakai sekali; foto sebelum dan sesudah hanya untuk instalasi Jalur Proyek; instalasi wajib minimal satu foto sesudah. Tanda tangan PNG diperiksa isinya, disimpan sebagai berkas, dan dibuka lewat `/api/v1/serah-terima/{id}/tanda-tangan/{penyerahanId}` dengan hak SRT LIHAT; isinya tidak masuk jejak audit. (f) **Garansi**: baris garansi dibuat hari serah terima bila versi penawaran mencantumkan teks garansi; teksnya disalin. **Lama garansi per produk belum ada datanya, jadi tanggal berakhir dibiarkan kosong** (tidak dihitung dari angka karangan) sampai Owner menetapkan lama garansi per produk. (g) Selesainya serah terima **tidak menutup pesanan**: status Selesai tetap lewat checklist tutup pesanan PSN-08 yang belum dibuat. (h) Jadwal instalasi sudah ada kolomnya tetapi belum ada layar atau endpoint untuk mengisinya, jadi untuk sementara kosong. (i) Tautan status pelanggan kini menampilkan cara serah terima dari penyerahan terakhir (ambil, kirim dengan resi, pasang) atau jadwal instalasi, tanpa nama penerima dan tanda tangan. (j) Aplikasi Android TASK-057 sudah memakai `ApiSerahTerimaRepository` saat sumber data API, sehingga tidak ada perubahan Android; repositori palsu tetap dipakai tes. (k) Temuan: migrasi QC 0042 tidak mencabut hak `DELETE`/`TRUNCATE` role aplikasi untuk tabel QC (pemicu tetap menolak `DELETE`); dicatat untuk task perbaikan kecil terpisah. | Diputuskan Claude 16 Desember 2026 |
| N75 | Dua skill buatan proyek: Tulisan Antarmuka dan Uji E2E DAD | Disetujui Owner 20 Desember 2026 ("boleh") atas usulan menutup dua celah fondasi skill. (a) `.claude/skills/tulisan-antarmuka/`: istilah baku, pola teks komponen, format uang/tanggal/jam, pesan WhatsApp dan privasi; (b) `.claude/skills/uji-e2e-dad/`: pola Playwright di `server/tes/e2e/`. Dibuat sendiri, tanpa repo luar, jadi tanpa risiko lisensi dan tanpa skrip asing. Diputuskan Claude: label status yang belum seragam di kode (`Menunggu Pembayaran` vs `Menunggu verifikasi`) tidak diubah tanpa task tersendiri; tes e2e belum masuk CI dan dicatat sebagai pekerjaan lanjutan | Diputuskan |
| N76 | Satu kesatuan kerja skill dan plugin | Disetujui Owner 20 Desember 2026 (mode rencana). (a) Peta skill per tahap hanya di `.claude/skills/kerja-bertahap/SKILL.md`, ditambah Langkah 0 pemeriksaan awal `scripts/cek-sesi.sh` (baca-saja); (b) skrip penyiapan lingkungan cloud "system" memasang 4 plugin (Superpowers, UI UX Pro Max, Material 3, Android Skills) dan MCP Stitch setiap sesi baru, gagal pasang tidak menghentikan sesi; (c) kunci Stitch hanya sebagai rahasia jaringan `stitch.googleapis.com` header `X-Goog-Api-Key`, tidak di repositori atau skrip; (d) perintah pembuka sesi cukup `Kerjakan TASK-XXX dengan skill kerja-bertahap.`; (e) UI UX Pro Max tidak dijalankan ulang | Diputuskan |
| N77 | Pasang Ruflo penuh | Diputuskan Owner 20 Desember 2026: `npx ruflo@3.88.0 init` dijalankan penuh, membatalkan catatan "tidak dipakai" sebelumnya. Diputuskan Claude untuk mengurangi risiko: (a) versi dikunci 3.88.0; (b) agen paralel dibatasi 4 (bawaan 15); (c) `CLAUDE.md` dan `AGENTS.md` DAD tidak diubah Ruflo (sudah diperiksa); (d) aturan pakai ditambahkan di `CLAUDE.md` bagian 4. Dampak yang perlu dipantau Owner: pemakaian token per sesi naik karena sekitar 200 perintah dan 23 skill tambahan ikut dimuat; bila batas pemakaian cepat habis, kembalikan dengan `git revert` commit pemasangan | Diputuskan |

### T. Toko online (10 Desember 2026)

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

### Estimasi Workshop di website publik

Sumber yang dibandingkan adalah [situs DAD](https://www.desainajadulu.com/) dan [katalog Workshop](bisnis/01-katalog-workshop.md). Mohon Owner mengesahkan durasi serta kapan penghitungan dimulai. Sementara itu, empat kartu berikut mengarahkan pelanggan untuk meminta jadwal lewat WhatsApp tanpa menjanjikan durasi.

| Kode | Layanan | Website | Katalog internal |
|---|---|---|---|
| W01 | Desain 3D | 3–7 hari kerja | 14 hari kerja |
| W03 | Container booth | 4–6 minggu | 2–3 minggu |
| W04 | Furnitur kafe dan bar | 2–4 minggu | 2–3 minggu |
| W06 | Penataan interior kafe | 3–8 minggu | 3–4 minggu |

W02 tetap menampilkan estimasi 2–3 minggu setelah kebutuhan dan penawaran disepakati. W05 memerlukan konsultasi. Angka Printshop masih merupakan acuan website lama. Belum ada perubahan pada aturan produksi dan transaksi.
