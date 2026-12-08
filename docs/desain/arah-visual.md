# Arah Visual Aplikasi DAD

**Versi:** 1.0 (disetujui Owner secara lisan, 6 Desember 2026)
**Berlaku untuk:** aplikasi Android, web manajemen, portal pelanggan.
**Dasar:** logo di `docs/brand/`, referensi gaya codexrui dashboard-v63.

Tampilan **cerah, mudah dibaca, dan cepat**. UI UX Pro Max wajib memakai dokumen ini sebagai masukan saat membuat sistem desain di `docs/desain/`.

---

## 1. Referensi gaya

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

## 2. Palet warna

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

### Peran warna

| Warna | Arti di aplikasi |
|---|---|
| Ungu | Identitas DAD: tombol utama, menu aktif, header |
| Teal | Sesuatu sedang berjalan: dikerjakan, progres, tautan |
| Oranye | Perlu perhatian: menunggu bayar, menunggu pelanggan, ajakan bertindak |
| Arang | Teks utama; latar mode gelap |
| Hijau standar | Siap, selesai, berhasil |
| Merah standar | Perbaikan, terlambat, gagal |

Ungu tidak dipakai untuk status agar tidak tertukar dengan identitas merek.

### Warna status pesanan

| Kelompok status | Status | Latar | Teks | Garis |
|---|---|---|---|---|
| Draf atau batal | `INQUIRY`, `DIBATALKAN` | `#EEEFEF` | `#2D3136` | `#ABADAF` |
| Menunggu pelanggan atau bayar | `PENAWARAN_TERKIRIM`, `MENUNGGU_DP`, `MENUNGGU_PERSETUJUAN_DESAIN`, `MENUNGGU_PELUNASAN` | `#FEF7ED` | `#855712` | `#F29F21` |
| Sedang dikerjakan | `PROSES_DESAIN`, `PRODUKSI`, `QC` | `#EEF8F9` | `#165E61` | `#28AAB1` |
| Bermasalah | `PERBAIKAN`, tanda Terlambat | `#FCEBEB` | `#A32D2D` | `#E24B4A` |
| Siap atau selesai | `SIAP_DISERAHKAN`, `SELESAI` | `#EAF3DE` | `#27500A` | `#639922` |

---

## 3. Aturan warna tulisan (keterbacaan)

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

## 4. Efek kaca dan mode gelap

- **Latar (diubah Owner 8 Desember 2026, keputusan I11):** putih netral di mode terang. Di layar lebar (tablet), isi formulir berada di kartu putih bergaris tipis di atas Arang 50. Gradasi ungu 50 ke teal 50 tidak lagi dipakai sebagai latar layar.
- **Tulisan:** judul dan teks utama Arang 500, teks sekunder Arang 400, rata kiri. Ungu tidak dipakai untuk judul; ungu hanya untuk tombol utama, elemen aktif, dan ikon aksi utama.
- **Kartu kaca:** putih semi-transparan dengan blur dan garis tepi putih tipis. Di Android, blur hanya untuk layar ringkasan; layar kasir memakai kartu padat agar ringan.
- **Mode gelap:** latar arang 800–900; ungu dan teal memakai nada 200–300 untuk teks dan ikon.

---

## 5. Huruf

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

## 6. Animasi

### Prinsip

1. **Kasir tidak pernah menunggu animasi.** Tombol bisa ditekan selama animasi berjalan.
2. **Animasi punya arti:** menunjukkan perubahan, hasil, atau arah. Tidak ada animasi hiasan yang berulang terus.
3. **Ikut pengaturan HP.** Bila pengurangan animasi aktif, semua animasi diganti perubahan langsung atau pudar singkat.
4. **Hemat baterai:** tidak ada animasi tanpa henti kecuali indikator memuat.

### Durasi dan gerak

| Jenis | Durasi | Contoh |
|---|---|---|
| Mikro | 100–150 ms | Tombol ditekan, centang |
| Standar | 200–300 ms | Pindah layar, bottom sheet, perubahan status |
| Penekanan | 400–600 ms | Tanda berhasil, kartu baru muncul |
| Intro | Paling lama 1,5 detik | Logo saat pertama dibuka hari itu |

Kurva gerak mengikuti Material 3 (emphasized easing) di Android dan padanannya di web.

### Daftar animasi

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

## 7. Keputusan terkait

| No | Hal | Status |
|---|---|---|
| I1 | Membeli template codexrui untuk web manajemen, atau cukup sebagai inspirasi | Terbuka |
| H1–H3 | Berkas logo asli, varian logo, font wordmark. Animasi intro logo menunggu H1 | Terbuka |
