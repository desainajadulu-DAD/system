# Model Satu Inti, Dua Jalur

**Versi:** 1.0 (disetujui Owner, 6 Desember 2026)
**Tanggal:** 6 Desember 2026
**Dasar:** analisis desainajadulu.com (beranda, halaman printshop, gerobak, signage) dan dokumen di `docs/bisnis/`.

Printshop dan workshop adalah dua bisnis dengan ritme berbeda, tetapi pelanggannya sering sama. Sistem DAD memakai **satu inti bersama** dan **dua jalur kerja**, sehingga satu pelanggan bisa memesan stiker dan container dalam satu pesanan.

Nama "Desain Aja Dulu" adalah janji sistem ini: pelanggan melihat dan menyetujui desain dulu, baru produksi berjalan.

---

## 1. Perbedaan dua divisi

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

## 2. Inti bersama

Dipakai kedua jalur tanpa perbedaan:

- Pelanggan dan riwayatnya (satu pelanggan, satu riwayat lintas divisi)
- Penawaran, persetujuan lewat tautan, dan perubahan order
- Pembayaran, verifikasi, kasir, refund (`docs/alur-pembayaran.md`)
- Tautan status pelanggan dan WhatsApp (`docs/workflow-pelanggan.md`)
- Hak akses, jejak audit, notifikasi, laporan

---

## 3. Jalur Cetak (Printshop)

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

## 4. Jalur Proyek (Workshop)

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

## 5. Pesanan gabungan

Satu pesanan boleh berisi item dari dua jalur, misalnya gerobak + banner + menu + stempel.

| Sisi | Yang terjadi |
|---|---|
| Pelanggan | Satu penawaran, satu tautan status, satu riwayat pembayaran |
| Tim | Pesanan dipecah otomatis menjadi pekerjaan Jalur Cetak dan Jalur Proyek, masing-masing masuk antrean sendiri |
| Status | Tautan pelanggan menampilkan status per item dan status keseluruhan |
| Serah terima | Bisa bertahap (item cetak lebih dulu) atau sekaligus, sesuai pilihan pelanggan |

Model ini yang memungkinkan **Paket Buka Usaha** (`docs/workflow-pelanggan.md` bagian 7): satu identitas desain diwujudkan di semua produk usaha pelanggan.

---

## 6. Celah di situs yang ditutup sistem

Halaman printshop dan workshop di situs belum mencantumkan harga, MOQ, waktu pengerjaan, pembayaran, pengiriman, instalasi, garansi, dan FAQ. Setelah sistem berjalan, data ini diambil dari katalog sistem dan tampil di situs dari satu sumber, sehingga tidak ada lagi angka yang berbeda antarhalaman (lihat bagian B dan C di `docs/keputusan-terbuka.md`).
