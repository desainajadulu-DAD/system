# Workflow Pelanggan Desain Aja Dulu

**Versi:** 1.0 (draf, menunggu persetujuan Owner)
**Tanggal:** 6 Desember 2026
**Pasangan dokumen:** `docs/workflow-tim.md` (sisi internal)

Pelanggan cukup menyimpan **satu tautan status pesanan**. WhatsApp dipakai untuk momen penting saja, dan setiap pesan disiapkan aplikasi agar tim cukup menekan satu tombol.

Bagian yang ditandai **(usulan)** belum diputuskan Owner. Daftarnya di bagian 9.

---

## 1. Prinsip

1. **Satu tautan, satu sumber kebenaran.** Status, penawaran, desain, invoice, dan foto progres ada di tautan status. Pelanggan tidak perlu bertanya "sudah sampai mana".
2. **Persetujuan lewat tautan sah dan tercatat.** Persetujuan penawaran dan desain menyimpan waktu, nama, nomor WhatsApp, dan versi dokumen yang disetujui.
3. **WhatsApp untuk percakapan, aplikasi untuk catatan.** Kesepakatan di chat dipindahkan ke aplikasi sebelum dikerjakan.
4. **Pelanggan tanpa ponsel pintar tetap terlayani.** Status bisa ditanyakan ke Ayura, dan dokumen bisa dicetak.
5. **Data pelanggan dilindungi** sesuai Undang-Undang Pelindungan Data Pribadi (UU No. 27 Tahun 2022).

---

## 2. Kanal WhatsApp

| Tahap | Cara | Biaya | Kapan |
|---|---|---|---|
| Tahap 1 | Aplikasi WhatsApp Business (0812-3491-5936) + tombol kirim satu ketuk dari aplikasi DAD | Gratis | Sejak MVP |
| Tahap 2 | WhatsApp Business Platform (API) untuk notifikasi otomatis | Berbayar per pesan (tarif Meta untuk Indonesia perlu dicek) | Setelah volume pesanan membutuhkannya |

**Tombol satu ketuk:** aplikasi membuka WhatsApp ke nomor pelanggan dengan teks yang sudah terisi, termasuk tautan. Ayura cukup menekan Kirim.

**Fitur bawaan WhatsApp Business yang dipakai sejak tahap 1:** salam otomatis, pesan di luar jam kerja, balasan cepat, label chat, dan katalog.

**Aturan:** pesan promosi hanya dikirim ke pelanggan yang setuju menerima, dan selalu ada cara berhenti berlangganan.

---

## 3. Perjalanan pelanggan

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

### Rincian setiap momen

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

### Isi tautan status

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

## 4. Jenis pelanggan

| Jenis | Ciri | Perlakuan khusus |
|---|---|---|
| Perorangan | Kaos, undangan, stempel | Alur standar |
| UMKM | Gerobak, banner, menu, kemasan | Alur standar; ditawari paket buka usaha (bagian 7) |
| Korporat dan instansi (usulan) | Sekolah, kantor, pemerintah | Penawaran resmi berkop, purchase order (PO) pelanggan, faktur pajak bila diperlukan, kemungkinan pembayaran tempo |
| Pelanggan langsung di kasir | Datang ke toko untuk produk cepat | Alur kasir di `docs/workflow-tim.md` bagian 4.1 |

---

## 5. Celah pada alur sebelumnya dan cara menutupnya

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

## 6. Ukuran keberhasilan pelanggan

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

## 7. Keunggulan yang bisa dibangun (strategi)

Desain Aja Dulu punya **workshop dan printshop dalam satu tempat**. Keunggulan ini jarang dimiliki pesaing dan bisa dijadikan produk:

1. **Paket buka usaha (usulan):** satu penawaran untuk UMKM yang baru membuka usaha, misalnya gerobak atau booth, signage, banner, menu, stempel, nota, kaos seragam, dan kemasan. Satu desain identitas dipakai di semua produk.
2. **Desain dulu, baru bayar produksi:** sesuai nama brand. Pelanggan melihat visual 3D atau mockup sebelum memutuskan; persetujuannya tercatat di tautan.
3. **Transparansi:** status dan foto progres bisa dipantau pelanggan kapan saja.
4. **Bukti sosial lokal:** ulasan Google, portofolio dari pesanan nyata, dan testimoni dikumpulkan otomatis setiap pesanan selesai.

Riset pesaing di Tebing Tinggi belum dilakukan. Langkah ini disarankan sebelum menetapkan harga paket.

---

## 8. Data pelanggan dan privasi

- Data yang disimpan hanya yang dibutuhkan pesanan: nama, nomor WhatsApp, alamat kirim atau pemasangan, dan nama usaha.
- Izin terpisah untuk: menerima promosi, dan memakai foto hasil pesanan sebagai portofolio.
- Pelanggan bisa meminta datanya dihapus; catatan transaksi keuangan tetap disimpan sesuai kewajiban pembukuan.
- Hanya peran yang membutuhkan yang bisa melihat data pelanggan (lihat `docs/workflow-tim.md` bagian 2).

---

## 9. Keputusan yang dibutuhkan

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
