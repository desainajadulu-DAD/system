# Alur Pembayaran Pelanggan Desain Aja Dulu

**Versi:** 1.0 (draf, menunggu persetujuan Owner)
**Tanggal:** 6 Desember 2026
**Terkait:** `docs/workflow-tim.md`, `docs/workflow-pelanggan.md`, `docs/bisnis/03-sop-operasional.md`

Setiap rupiah yang masuk dan keluar **tercatat, diverifikasi orang kedua, dan terhubung ke satu invoice**. Tidak ada uang yang diterima di luar sistem, dan tidak ada catatan yang dihapus.

Bagian bertanda **(usulan)** dan angka yang belum ada menunggu keputusan Owner (bagian 10).

---

## 1. Aturan dasar

1. **Hanya rekening dan dompet digital resmi atas nama usaha.** Nomornya tercetak di invoice dan tautan status. Pembayaran ke rekening pribadi karyawan tidak diakui.
2. **Bukti transfer bukan bukti dana masuk.** Pembayaran baru sah setelah Ananda mencocokkan dengan mutasi rekening atau setoran kas.
3. **Penerima dan pemverifikasi berbeda orang.** Ayura mencatat, Ananda memverifikasi. Pembayaran yang diterima Ananda sendiri diverifikasi Surya.
4. **Setiap pembayaran terhubung ke invoice.** Uang tanpa invoice dicatat sebagai **dana belum teridentifikasi** sampai dicocokkan.
5. **Invoice yang sudah terbit tidak diedit.** Koreksi lewat void (dengan persetujuan) lalu invoice baru, atau lewat nota kredit.
6. **Pembayaran tidak dihapus.** Kesalahan dikoreksi dengan transaksi pembalik yang merujuk ke transaksi asal.
7. **Uang disimpan sebagai bilangan bulat rupiah.** Tidak ada pecahan sen.
8. **Barang tidak diserahkan sebelum lunas**, kecuali termin tempo yang disetujui Owner.

---

## 2. Metode pembayaran

| Metode | Status | Cara verifikasi |
|---|---|---|
| Transfer bank ke rekening usaha | Sejak MVP | Ananda mencocokkan nominal, tanggal, dan nama pengirim dengan mutasi |
| E-wallet ke akun usaha | Sejak MVP | Ananda mencocokkan dengan riwayat transaksi akun usaha |
| Tunai di kasir | Sejak MVP | Ayura mencatat; Ananda memverifikasi saat tutup kasir harian |
| QRIS (diputuskan Owner) | Sejak MVP | QRIS statis atas nama usaha diverifikasi dari mutasi seperti transfer; QRIS dinamis atau virtual account lewat payment gateway di tahap lanjutan |

Daftar rekening dan akun resmi ditetapkan Owner (keputusan G1).

---

## 3. Dokumen pembayaran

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

## 4. Alur utama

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

### Langkah demi langkah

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

### Status pembayaran dan invoice

| Objek | Status |
|---|---|
| Pembayaran | `MENUNGGU_VERIFIKASI` → `TERVERIFIKASI` atau `DITOLAK`; koreksi lewat `DIBALIK` |
| Invoice | `DRAF` → `TERBIT` → `SEBAGIAN_DIBAYAR` → `LUNAS`; atau `VOID` dengan persetujuan |

---

## 5. Kasir tunai

1. Ayura membuka kasir di awal hari dengan saldo awal (modal kembalian) yang dihitung.
2. Setiap pembayaran tunai dicatat dan struk dicetak; tidak ada uang tunai tanpa struk.
3. Saat tutup, Ayura menghitung uang fisik; sistem menampilkan jumlah seharusnya.
4. Ananda memverifikasi hasil hitung. Selisih dicatat dengan alasan, tidak dihapus.
5. Uang tunai disetor ke rekening usaha sesuai jadwal; setoran dicatat dan dicocokkan dengan mutasi.

Pengeluaran kecil dari laci kasir tidak diizinkan tanpa pencatatan pengeluaran dan persetujuan (keputusan G6).

---

## 6. Kasus khusus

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

## 7. Refund

1. Ayura mencatat permintaan refund, alasan, dan pesanan asal.
2. Sistem menampilkan total dibayar, biaya yang sudah keluar, dan usulan nominal refund.
3. Surya menyetujui nominal.
4. Ananda mentransfer ke rekening atas nama pelanggan dan mengunggah bukti.
5. Sistem mencatat refund yang merujuk ke pembayaran asal; invoice dan pesanan diperbarui.

Refund tunai dari laci kasir tidak diizinkan.

---

## 8. Kontrol anti-kecurangan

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

## 9. Laporan pembayaran

| Laporan | Untuk | Frekuensi |
|---|---|---|
| Pembayaran menunggu verifikasi | Ananda | Setiap saat |
| Tutup kasir dan selisih | Ananda | Harian |
| Dana belum teridentifikasi | Ananda | Harian |
| Piutang per umur tagihan | Ananda, Surya | Mingguan |
| Diskon, void, dan refund | Surya | Mingguan |
| Penerimaan per metode pembayaran | Ananda, Surya | Bulanan |

---

## 10. Keputusan yang dibutuhkan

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
