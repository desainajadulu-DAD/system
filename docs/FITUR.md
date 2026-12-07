# Daftar Fitur Sistem DAD

Turunan dari `docs/PRD.md` versi 1.0 (6 Desember 2026). Kode kebutuhan rinci ada di PRD bagian 4; urutan kerja ada di `docs/TASKS.md`.

**Prioritas:**

- **Wajib**: harus ada sebelum go-live (gelombang G0–G4, target 1 bulan).
- **Penting**: dibangun segera setelah go-live (G5, bulan kedua).
- **Nanti**: dibangun setelah sistem inti stabil atau setelah keputusan Owner (G6 dan fitur lanjutan).

**Peran:** OWN = Owner (Surya), MGR = Manager (Ananda), ADM = Admin (Ayura), DSG = Desainer (Bima), IKL = Periklanan (Bunga), KPR = Kepala Produksi (Heru), PRD = Produksi (tim workshop), PLG = Pelanggan.

## G0 Fondasi

| Kode | Fitur | Peran | Prioritas | Kebutuhan PRD | Bergantung pada |
|---|---|---|---|---|---|
| F-001 | Pemasangan skill dan pemeriksaan lingkungan PC | Pelaksana | Wajib | 9.1, 9.2 | — |
| F-002 | Kerangka server Next.js dengan pemeriksa kode dan tes | Pelaksana | Wajib | 8.2, 8.3, 9.4 | F-001 |
| F-003 | Kerangka Android dua aplikasi dengan pemeriksa kode dan tes | Pelaksana | Wajib | 8.2, 8.3, 9.4 | F-001 |
| F-004 | GitHub Actions untuk gerbang kualitas | Pelaksana | Wajib | 9.4, 9.7 | F-002, F-003 |
| F-005 | Sistem desain (tema warna, huruf, token) Android dan web | Semua | Wajib | NFR-08, NFR-09 | F-002, F-003 |
| F-006 | Komponen dasar dengan 8 keadaan dan aturan navigasi kembali | Semua | Wajib | NFR-10 | F-005 |

## G1 Inti data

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

## G2 Uang aman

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

## G3 Alur kerja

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

## G4 Toko harian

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

## G5 Kelola usaha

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

## G6 Pelanggan dan pertumbuhan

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
