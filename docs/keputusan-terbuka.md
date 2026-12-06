# Keputusan Terbuka

Daftar hal yang harus diputuskan Owner sebelum PRD dan pembangunan sistem. Diperbarui 6 Desember 2026.

Aturan: aplikasi hanya boleh memakai satu nilai untuk setiap hal di bawah. Setelah diputuskan, ubah status menjadi **Diputuskan** dan tulis keputusannya.

## A. Ketidakkonsistenan di dokumen internal

| No | Hal | Temuan | Status |
|---|---|---|---|
| A1 | Status produksi | SOP memakai `READY_TO_PRODUCE → IN_PRODUCTION → WAITING_FINISHING → WAITING_QC → REWORK/QC_PASSED`; blueprint memakai `PLANNED → MATERIAL_READY → RELEASED → IN_PROGRESS → WAITING_QC → PASSED`. Pilih satu. | Terbuka |
| A2 | Status setelah DP | SOP: status menjadi "proses disain" setelah DP terverifikasi. Blueprint: `PENDING_DEPOSIT → CONFIRMED`. | Terbuka |
| A3 | Satuan yang belum terdaftar | RIM, PACK, BOX, LOT, dan "blok" dipakai di dokumen tetapi tidak ada di Master Satuan. | Terbuka |
| A4 | Satuan Nota/NCR (P07) | Tabel menulis "blok" (1 blok = 50 lembar); aturan khusus menulis BUKU. | Terbuka |
| A5 | Batas nominal approval | Belum ditentukan untuk PO, diskon, refund, dan penyesuaian stok. | Terbuka |
| A6 | Metode nilai persediaan | Rata-rata tertimbang (moving average) atau FIFO belum dipilih. | Terbuka |
| A7 | Opsi tambahan container (W03) | Kalimat terpotong: "Instalasi listrik, ". | Terbuka |
| A8 | Katalog Printshop rinci | Belum ada di repositori (nomor dokumen SELESAI_01/02 belum diunggah). | Terbuka |

## B. Selisih situs desainajadulu.com dengan dokumen internal

Data situs diambil 6 Desember 2026. Rincian ada di `docs/data-situs-publik.md`.

| No | Hal | Situs (beranda) | Dokumen internal | Status |
|---|---|---|---|---|
| B1 | Durasi desain 3D (W01) | 3–7 hari kerja | 14 hari kerja | Terbuka |
| B2 | Durasi container booth (W03) | 4–6 minggu | 2–3 minggu | Terbuka |
| B3 | Durasi fit-out (W06) | 3–8 minggu | 3–4 minggu | Terbuka |
| B4 | MOQ paperbag (P01) | 50 pcs | 100 pcs | Terbuka |
| B5 | MOQ tote bag (P02) | 24 pcs | 100 pcs | Terbuka |
| B6 | MOQ kaos (P04) | 6 pcs DTF / 12 pcs sablon | 2 pcs DTF / 12 pcs | Terbuka |
| B7 | MOQ nota (P07) | 10 buku | 40 blok | Terbuka |
| B8 | MOQ undangan (P11) | 50 pcs | 100 pcs | Terbuka |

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
| D1 | Printer struk | Merek, model, dan sambungan (Bluetooth/USB) belum diketahui. | Terbuka |
| D2 | Hosting PostgreSQL | Perlu dicek apakah paket Hostinger bisa menjalankan PostgreSQL atau perlu layanan terpisah. | Terbuka |
| D3 | WhatsApp | Tahap awal: tombol buka WhatsApp dengan pesan siap kirim. Pengiriman otomatis (WhatsApp Business Platform) butuh verifikasi dan biaya. | Terbuka |
| D4 | Indikator pintar kasir | Isi indikator belum dirinci. | Terbuka |
| D5 | Aplikasi member pelanggan | Fitur yang diberikan ke pelanggan belum dirinci. | Terbuka |

## E. Workflow tim

Rincian di `docs/workflow-tim.md`. Daftar status pesanan usulan di sana juga menjadi jawaban yang diajukan untuk A1 dan A2.

| No | Hal | Catatan | Status |
|---|---|---|---|
| E1 | Tim workshop | Jumlah, nama, dan siapa kepala produksi; tiap orang perlu akun sendiri. | Terbuka |
| E2 | Beban Ayura | Ayura memegang kasir, layanan pelanggan, SPK, QC, dan serah terima. Perlu dipertimbangkan QC atau serah terima workshop dipegang kepala produksi. | Terbuka |
| E3 | Pesanan langsung di kasir | Produk cepat (stempel, ID card instan, sticker) dibayar lunas di depan, tanpa alur DP 50%. | Terbuka |
| E4 | Batas revisi desain | Per jenis produk. Katalog workshop menyebut 2 kali revisi gratis untuk desain 3D. | Terbuka |
| E5 | Batas waktu tindak lanjut | Berapa lama penawaran tanpa jawaban sebelum pengingat muncul. | Terbuka |

## F. Workflow pelanggan

Rincian di `docs/workflow-pelanggan.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| F1 | Persetujuan lewat tautan | Pelanggan boleh menyetujui penawaran dan desain lewat tautan status. | **Diputuskan** 6 Desember 2026: boleh |
| F2 | Termin proyek workshop besar | Container, fit-out, dan proyek berminggu-minggu: apakah tetap DP 50/50 atau termin sesuai progres. | Terbuka |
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
| G1 | Rekening dan e-wallet resmi | Hanya akun atas nama usaha yang tercetak di invoice. | Terbuka |
| G2 | Ketentuan pembatalan | Bagian DP yang dikembalikan menurut tahap pekerjaan. | Terbuka |
| G3 | Barang belum dilunasi atau belum diambil | Batas waktu dan tindakan setelahnya. | Terbuka |
| G4 | Status perpajakan | PKP atau bukan; perlakuan pajak di invoice. | Terbuka |
| G5 | Tempo korporat | Batas kredit dan lama tempo (terkait F3). | Terbuka |
| G6 | Pengeluaran kecil dari kas | Boleh atau tidak, dan batasnya. | Terbuka |
| G7 | Setor tunai | Jadwal setor kas ke rekening. | Terbuka |
| G8 | Lunas di depan untuk pesanan kasir | Sama dengan E3. | Terbuka |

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

## J. Kanal digital

Rincian di `docs/kanal-digital.md`. Owner memutuskan Google Maps dan seluruh media sosial wajib ada di sistem (6 Desember 2026).

| No | Hal | Catatan | Status |
|---|---|---|---|
| J1 | Daftar kanal resmi | Konfirmasi kanal dari situs, tambah yang belum ada. | Terbuka |
| J2 | Profil Bisnis Google | Siapa pemilik dan pengelola akses. | Terbuka |
| J3 | Google Maps Platform berbayar | Peta tertanam dan pencarian alamat di tahap lanjutan. | Terbuka |
| J4 | Posting otomatis media sosial | Tahap lanjutan; syarat tiap kanal diperiksa dulu. | Terbuka |

## K. Model dua jalur

Rincian di `docs/model-dua-jalur.md`.

| No | Hal | Catatan | Status |
|---|---|---|---|
| K1 | Model satu inti, dua jalur | Jalur Cetak dan Jalur Proyek dengan inti bersama, termasuk pesanan gabungan. | Terbuka |
