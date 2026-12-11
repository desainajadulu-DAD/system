# Toko Online DAD: Analisis, Asumsi, Blocker, dan Rencana Kerja

**Versi:** 0.1 (draf, menunggu tinjauan Owner)
**Tanggal:** 10 Desember 2026
**Terkait:** `docs/alur-pembayaran.md`, `docs/workflow-pelanggan.md`, `docs/model-dua-jalur.md`, `docs/PRD.md` (BYR, MBR, KNL), `docs/keputusan-terbuka.md` bagian T

Dokumen ini menerjemahkan permintaan Owner (10 Desember 2026) tentang toko online mobile-first, panel verifikasi pembayaran, member dan poin, serta CRM berbasis persetujuan ke dalam sistem DAD yang sudah berjalan. Tidak ada angka bisnis baru di dokumen ini: setiap angka yang belum diberikan Owner menjadi kolom pengaturan yang tampil **"Belum diatur"**.

---

## 1. Kondisi proyek saat ini (hasil pemeriksaan)

| Bagian | Keadaan | Dampak ke toko online |
|---|---|---|
| Server `server/` (Next.js 16, Kysely, PostgreSQL) | Fondasi, akun, sesi, dua langkah, pemeriksa hak akses sudah ada; jejak audit, katalog, harga, pesanan, pembayaran belum dibangun | Toko memakai server dan basis data yang sama (satu sumber kebenaran). Backend toko bergantung pada TASK-014, 020, 021, 034–037, 050 |
| Kontrak API `server/src/kontrak/` | Pola Zod + data contoh JSON + ekspor OpenAPI sudah baku | Toko memakai pola yang sama: modul kontrak `toko` |
| Sistem desain `docs/desain/`, `server/src/gaya/token.css` | Ungu `#784FAF`, teal `#28AAB1`, jingga `#F29F21`, Plus Jakarta Sans, latar putih (I11) | Sama persis dengan permintaan Owner; tidak perlu UI UX Pro Max lagi |
| Komponen web `server/src/komponen/` | Tombol, kolom, kartu, chip status, dialog, snackbar, keadaan kosong/galat/memuat | Dipakai ulang di toko |
| POS | **POS DAD adalah kasir di sistem ini** (Jalur cepat POS, TASK-070 dan TASK-116) | Pesanan online yang lunas/DP terverifikasi masuk ke antrean kasir internal. Adapter POS eksternal hanya dibuat bila Owner menyebut sistem lain (T10) |
| Katalog | Workshop W01–W06 ada (`docs/bisnis/01-katalog-workshop.md`), **tanpa harga**. Katalog Printshop belum diunggah (A8) | Saat ini tidak ada satu pun produk yang memenuhi syarat "siap beli". Semua item tampil sebagai "Minta Penawaran" sampai harga dan opsi wajib diisi |
| Rekening dan QRIS | Metode diputuskan, nama akun belum (G1) | Checkout publik tertutup sampai G1 diisi |
| Hosting | Belum diputuskan (D2) | Belum bisa terbit di internet; pengembangan dan demo lokal tetap jalan |

## 2. Prinsip yang dikunci

1. **Satu pesanan, satu nomor** di toko online, catatan pembayaran, kasir, dan antrean kerja. Nomor dari penomoran dokumen (TASK-035).
2. **Bukti unggahan bukan bukti dana masuk.** Unggahan pelanggan hanya mengubah pembayaran menjadi `MENUNGGU_VERIFIKASI`. Status lunas hanya dari staf yang mencocokkan mutasi rekening atau dasbor merchant QRIS.
3. **Pencatat ≠ pemverifikasi** (aturan yang sudah ada). Unggahan pelanggan dicatat atas nama "Pelanggan (toko online)", sehingga staf mana pun yang berhak boleh memverifikasi, kecuali staf yang mengunggah atas nama pelanggan.
4. **Harga dihitung server**, tidak pernah dikirim browser. Transaksi menyimpan salinan (snapshot) nama, opsi, dan harga.
5. **Idempotensi**: checkout, unggah bukti, verifikasi, kiriman ke kasir, dan penerbitan poin membawa kunci unik sehingga kiriman ulang tidak membuat catatan ganda.
6. **Tidak ada koneksi palsu.** Integrasi (POS eksternal, WhatsApp API, email, QRIS dinamis) berstatus "Belum dikonfigurasi" sampai diuji nyata.
7. **Data DEMO selalu berlabel "DEMO"** dan tidak pernah tersimpan sebagai produk, transaksi, pelanggan, atau ulasan nyata.

## 3. Pemetaan permintaan Owner ke sistem yang ada

### 3.1 Jenis katalog

| Jenis | Syarat tampil "Beli" | Bila syarat belum lengkap |
|---|---|---|
| `SIAP_BELI` | Produk `AKTIF`, harga disetujui, semua opsi wajib berharga, aturan bayar (penuh atau DP) terisi, dan metode bayar toko terisi | Tombol "Beli" diganti "Minta Penawaran"; panel staf menampilkan kolom yang kurang |
| `PENAWARAN` | Selalu lewat form permintaan proyek (brief + referensi) | — |

### 3.2 Status pesanan

Toko tidak menambah status pesanan baru. Label pelanggan dipetakan ke 12 status PRD 5.2:

| Label di permintaan Owner | Status sistem |
|---|---|
| Menunggu brief, menunggu penawaran | `INQUIRY` |
| Menunggu persetujuan pelanggan | `PENAWARAN_TERKIRIM` |
| Menunggu pembayaran | `MENUNGGU_DP` (label "Menunggu Pembayaran" bila aturan bayar = penuh) |
| DP terverifikasi, antrean desain | `PROSES_DESAIN` |
| Menunggu persetujuan desain | `MENUNGGU_PERSETUJUAN_DESAIN` |
| Produksi, pemeriksaan kualitas | `PRODUKSI`, `QC` (`PERBAIKAN` bila gagal QC) |
| DP terverifikasi — sisa pembayaran | `MENUNGGU_PELUNASAN` |
| Siap diambil/dikirim, selesai | `SIAP_DISERAHKAN`, `SELESAI` |
| Dibatalkan, refund | `DIBATALKAN` + catatan refund (`docs/alur-pembayaran.md` bagian 7) |

Pesanan siap beli Jalur Cetak masuk antrean kasir (TASK-116: dibayar → dikerjakan → diperiksa → siap diambil → diserahkan) setelah pembayaran terverifikasi.

### 3.3 Hasil verifikasi pembayaran

| Pilihan staf | Status pembayaran | Akibat |
|---|---|---|
| Terverifikasi | `TERVERIFIKASI` | Pesanan naik status; kiriman ke antrean kasir/kerja; poin dijadwalkan sesuai aturan |
| Nominal Tidak Cocok | `DITOLAK`, alasan `NOMINAL_TIDAK_COCOK` | Kasus kurang/lebih bayar dibuka (alur-pembayaran 6.3–6.5) |
| Belum Masuk | `DITOLAK`, alasan `BELUM_MASUK` | Pelanggan diberi tahu; boleh unggah ulang |
| Perlu Pemeriksaan | tetap `MENUNGGU_VERIFIKASI` + tanda `perluPemeriksaan` | Masuk daftar periksa Owner/Manager |

Setiap pilihan wajib mencatat metode, nominal terverifikasi, referensi aman (tanpa PIN/OTP/kata sandi), waktu, dan akun staf; semuanya masuk jejak audit.

Rincian yang dikunci di TASK-132 (frontend panel staf, data contoh):

- **Nominal Tidak Cocok tidak menambah dana terverifikasi.** Sistem membuka kasus kurang/lebih bayar berisi selisihnya. Penyelesaian sementara: pelanggan mentransfer kekurangan dan mengunggah bukti baru, lalu staf memverifikasi kedua transfer bersama dengan menyebut kedua baris mutasi di referensi. Pencatatan dana sebagian menyusul bersama modul pembayaran (TASK-036) dan sambungan toko (TASK-135).
- **Pelunasan online setelah DP belum bisa diunggah pelanggan** (`bolehUnggahBukti` menolak setelah DP terverifikasi). Celah ini ditutup di TASK-135; sementara pelunasan lewat kasir.
- **Antrean kasir** diisi sekali per pembayaran terverifikasi dengan kunci kiriman `nomor:idPembayaran`, sehingga kiriman ulang tidak membuat antrean ganda. POS eksternal tetap tertulis "belum dikonfigurasi" (T8).
- **Refund** selalu menunggu Owner dan dibayar ke rekening atas nama pelanggan, bukan dari laci kasir. Kasus pembatalan mengingatkan aturan G2 (DP tidak dikembalikan bila pelanggan membatalkan).
- **Rekonsiliasi harian** menjumlahkan dana terverifikasi per metode menurut tanggal WIB; ekspor CSV dijaga dari injeksi rumus spreadsheet. Selisih dicatat sebagai kasus, tidak diubah di layar rekonsiliasi.
- **Checklist produksi** menahan mode DEMO sampai semua butir wajib terpenuhi dan Owner menyetujui.

## 4. Arsitektur

```mermaid
flowchart LR
    P[Pelanggan<br/>browser HP] -->|/toko| T[Toko online<br/>Next.js grup rute toko]
    S[Staf] -->|/kelola| K[Web manajemen]
    A[Kasir Android] --> API
    T --> API[API /api/v1/toko + modul inti]
    K --> API
    API --> DB[(PostgreSQL)]
    API --> F[Penyimpanan berkas<br/>TASK-050]
    API -.->|adapter, belum dikonfigurasi| X[POS eksternal / WhatsApp API / email]
```

- Toko berada di `server/src/app/(toko)/toko/` dengan tata letak sendiri (tanpa bilah samping staf). Alamat publik (subdomain atau jalur di situs) menunggu T2.
- Modul logika murni di `server/src/modul/toko/` (keranjang, syarat checkout, status bayar) dites tanpa basis data.
- Kontrak `server/src/kontrak/toko/` menjadi patokan layar dan endpoint.

## 5. Member, poin, dan CRM

- **Aturan program** (poin per nilai transaksi, nilai tukar, minimum transaksi, kategori dikecualikan, plafon pemakaian, masa berlaku, ambang dan benefit tier, aturan gabung voucher) seluruhnya kolom pengaturan bertanggal berlaku. Selama wizard belum diisi Owner, program **nonaktif** dan halaman member menampilkan "Program member belum diatur".
- **Buku poin append-only**: setiap baris punya kunci unik `(pesanan, jenis_peristiwa)`; batal/refund membuat baris pembalik, tidak mengedit.
- **Persetujuan komunikasi** disimpan terpisah: transaksional (wajib untuk pesanan) dan promosi (opt-in sendiri), masing-masing dengan waktu, sumber, dan teks persetujuan yang ditampilkan saat itu.
- **Kampanye** hanya terkirim lewat kanal resmi yang sudah dikonfigurasi dan diuji; selain itu tersimpan sebagai draf. Draf buatan AI wajib disetujui manusia.
- **Funnel**: metrik terukur (dari peristiwa server) dipisah dari estimasi dan diberi label.

Rincian yang dikunci di TASK-133 (frontend panel member dan CRM, data contoh):

- **Akses (T9):** Owner dan Manager. Aturan program dan persetujuan kampanye hanya Owner; Manager menyusun draf.
- **Wizard aturan** empat langkah (perolehan poin, penukaran, tier, tinjau). Isian kosong tetap "Belum diatur"; tombol aktifkan terkunci sampai semua isian wajib dan tanggal berlaku terisi. Tier boleh kosong.
- **Segmen** memakai dasar tertulis tanpa angka ambang: belum belanja, sekali, berulang, penawaran belum diputuskan, pernah menolak penawaran, setuju promosi. Segmen "lama tidak belanja" menunggu angka hari dari Owner.
- **Kampanye**: penerima dihitung ulang setiap dibaca dan hanya pelanggan yang setuju di kanal itu (email wajib ada untuk kanal email). Draf tanpa penerima tidak bisa disetujui. Status hanya Draf dan Disetujui; pengiriman menunggu kanal resmi (T7, TASK-138).
- **Saran AI** saat ini templat DEMO tanpa angka harga atau diskon, selalu membawa peringatan, dan tidak tersimpan sampai staf menyimpannya sebagai draf.
- **Funnel** per bulan: tahap terukur, estimasi, dan belum diukur dipisah; persentase antartahap hanya dihitung di antara dua tahap terukur. Kunjungan toko belum diukur karena analitik pengunjung belum dipasang.

## 6. Asumsi kerja (bisa dikoreksi Owner)

1. Toko online hanya menerima **transfer bank dan QRIS statis** atas nama usaha. E-wallet dan tunai tetap dipakai di kasir toko fisik, tidak di checkout online.
2. Ketentuan DP **dibuat bisa diatur per produk/jenis pekerjaan**, dengan nilai awal untuk Jalur Proyek mengikuti keputusan yang sudah ada (DP 50%, A2/SOP). Produk siap beli belum punya aturan bayar sampai Owner mengisinya.
3. Aturan "DP tidak dikembalikan bila pelanggan membatalkan" (G2) berlaku juga untuk pesanan online dan wajib tampil di checkout dan penawaran.
4. Pelanggan boleh checkout **tanpa akun** (nomor WhatsApp wajib); akun member opsional.
5. Peran "petugas verifikasi" = Manager (Ananda) sesuai alur yang ada; "CRM marketer" adalah peran baru yang menunggu persetujuan Owner (T9).

## 7. Blocker yang membutuhkan input Owner

Lihat `docs/keputusan-terbuka.md` bagian T. Ringkasnya:

| Kode | Yang dibutuhkan | Yang tertahan |
|---|---|---|
| G1 | Rekening bank dan QRIS merchant resmi | Checkout publik |
| A8, T3 | Daftar produk siap beli: harga, opsi wajib, foto berizin, aturan bayar | Tombol "Beli" |
| T4 | Batas waktu pembayaran, masa berlaku penawaran, ketentuan revisi | Teks checkout dan penawaran |
| T5 | Area dan biaya pengiriman, atau hanya ambil di tempat | Pilihan pengiriman |
| T6 | Teks kebijakan pembatalan, refund, privasi, retensi data | Halaman Bantuan, persetujuan syarat |
| D5, F6 | Angka program member (poin, tier, voucher) dan cara masuk akun | Program member aktif |
| T7 | Kanal WhatsApp/email resmi untuk notifikasi dan kampanye (WhatsApp Business API berbayar atau tidak) | Pengiriman otomatis |
| T8 | Apakah ada POS lain selain kasir sistem DAD | Adapter POS eksternal |
| D2 | Penyedia, ukuran, dan biaya VPS (jenis sudah diputuskan: VPS sendiri) | Staging dan produksi |

## 8. Rencana kerja

Task G7 di `docs/TASKS.md` (TASK-130 sampai TASK-141), mengikuti alur Frontend → Backend → Testing → Deploy. Tahap frontend memakai data contoh berlabel DEMO dan bisa dikerjakan sekarang; tahap backend menunggu task inti yang menjadi ketergantungannya.

### Kriteria penerimaan → task

| No | Kriteria Owner | Diuji di |
|---|---|---|
| 1–3 | Transfer/QRIS tetap menunggu verifikasi; unggah bukti tidak pernah lunas | TASK-130 (logika dan layar), TASK-135, TASK-140 |
| 4 | Proyek custom: penawaran → setuju → DP → antrean kerja | TASK-131, TASK-135, TASK-140 |
| 5 | Kurang, lebih, ganda, batal, refund dengan jejak audit | TASK-132, TASK-135, TASK-140 |
| 6 | Event berulang tidak membuat transaksi kasir atau poin ganda | TASK-137, TASK-139, TASK-140 |
| 7 | Poin hanya setelah syarat terpenuhi dan dikoreksi saat batal/refund | TASK-137 |
| 8 | Kampanye tidak terkirim tanpa persetujuan | TASK-138 |
| 9 | Harga, opsi, DP, program member, izin staf diubah tanpa kode | TASK-132, TASK-133, TASK-134 |
| 10 | Integrasi POS eksternal tidak aktif sebelum uji nyata | TASK-139 |

## 9. Jalur menuju toko siap operasional (keputusan T1, 11 Desember 2026)

Owner meminta toko online dilanjutkan sampai siap operasional. Tampilan (TASK-130 sampai TASK-133) sudah disetujui dan digabung (PR #32). Sisa pekerjaan, berurutan; setiap task satu pull request yang ditinjau Owner:

| Urutan | Task | Isi | Butuh dari Owner |
|---|---|---|---|
| 1 | TASK-015 | Pengaturan sistem dengan riwayat (server): tempat semua angka dan teks toko | — |
| 2 | TASK-019, TASK-020, TASK-021 | Satuan, master produk, daftar harga (server) | Harga dan opsi produk siap beli (T3) untuk diisi lewat layar |
| 3 | TASK-134 | Katalog dan pengaturan toko (server); layar toko memakai API | Rekening dan QRIS resmi (G1) diisi lewat pengaturan |
| 4 | TASK-034 sampai TASK-038 | Pesanan dan status, nomor dokumen dan invoice, pencatatan, verifikasi dua orang, pembalik dan refund | — |
| 5 | TASK-050 | Penyimpanan berkas (bukti bayar, desain) | — |
| 6 | TASK-135 | Checkout, unggah bukti, verifikasi, kasus khusus (server); panel staf memakai API | Batas waktu bayar dan ketentuan (T4), teks kebijakan (T6) |
| 7 | TASK-139 | Kiriman ke antrean kasir DAD; adapter POS eksternal hanya bila T8 menyebut POS lain | T8 |
| 8 | TASK-140 | Testing 10 kriteria penerimaan, uji HP asli | Uji coba oleh tim |
| 9 | TASK-082, TASK-141 | VPS staging dan produksi, cadangan, rute desainajadulu.com/toko | Persetujuan biaya VPS, akses DNS/situs, izin rilis produksi |

Akun member dan poin (TASK-136, TASK-137) serta kampanye (TASK-138) tidak menghalangi toko beroperasi: pelanggan memantau pesanan lewat tautan status. Ketiganya menyusul setelah D5, T13, dan T7 diputuskan.

Toko tetap mode DEMO dan checkout publik tertutup sampai checklist produksi (TASK-132) terpenuhi: rekening/QRIS resmi, kontak dan alamat, batas waktu bayar, teks kebijakan, tanpa data DEMO, hosting, dan persetujuan Owner.

