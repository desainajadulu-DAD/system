---
name: tulisan-antarmuka
description: Wajib dipakai di proyek DAD setiap kali menulis atau mengubah teks yang dibaca pengguna di aplikasi Android, web manajemen, toko online, tautan status, PDF, atau pesan WhatsApp — judul layar, label, tombol, pesan kesalahan, keadaan kosong, snackbar, dialog konfirmasi, notifikasi. Menjaga Bahasa Indonesia yang baku, singkat, dan seragam di semua permukaan.
---

# Tulisan Antarmuka DAD

Semua teks yang dibaca pengguna wajib berbahasa Indonesia (`CLAUDE.md` bagian 1). Skill ini membuat teksnya **seragam** di Android, web, toko, PDF, dan WhatsApp. Pengguna utamanya Ayura di kasir, tim produksi di HP, dan pelanggan yang membuka tautan status.

## 1. Lima prinsip

1. **Jelas lebih dulu, singkat kemudian.** Pengguna harus paham tanpa bertanya. Satu kalimat, satu maksud.
2. **Kata kerja di tombol.** Tombol menyebut tindakan: `Simpan pembayaran`, bukan `OK` atau `Submit`.
3. **Kata yang sama untuk hal yang sama.** Pakai daftar istilah di bagian 2; jangan bergantian `pesanan`/`order`/`orderan`.
4. **Sopan, bukan kaku.** Sapa pengguna dengan **Anda**. Hindari `kamu`, `lo`, `Bapak/Ibu` di antarmuka.
5. **Jujur.** Jangan menebak angka atau menyembunyikan kegagalan: tulis `Analitik pengunjung belum dipasang`, bukan `0 pengunjung`.

## 2. Daftar istilah baku

| Pakai | Jangan pakai | Catatan |
|---|---|---|
| Pesanan | Order, orderan, PO | Nomor tetap `PSN-…` |
| Penawaran | Quotation, quote | |
| Pelanggan | Customer, klien, konsumen | |
| Member | Anggota (di toko) | Istilah program member DAD |
| Pembayaran | Payment | |
| DP | Uang muka, down payment | Tulis lengkap sekali bila perlu: `DP (uang muka)` |
| Pelunasan | Sisa bayar, settlement | |
| Verifikasi / Terverifikasi | Approve, validasi, konfirmasi | Khusus pembayaran |
| Setujui / Disetujui | Approve, ACC | Untuk penawaran, desain, permintaan |
| Refund | Pengembalian dana (boleh sebagai penjelas) | |
| Balik (transaksi) | Hapus, batalkan (untuk koreksi) | Transaksi uang dan stok tidak dihapus, tapi **dibalik** |
| Nonaktifkan | Hapus | Data master tidak dihapus, tapi **dinonaktifkan** |
| Masuk / Keluar | Login, logout, sign in | |
| Kata sandi | Password | |
| Unggah / Unduh | Upload, download | |
| Simpan | Save | |
| Batal | Cancel | Menutup dialog tanpa tindakan |
| Batalkan … | — | Membatalkan sesuatu yang sudah ada: `Batalkan pesanan` |
| Kembali | Back | |
| Cari / Saring | Search / Filter | |
| Jalur Cetak / Jalur Proyek / Gabungan | Printshop, workshop | `docs/model-dua-jalur.md` |
| Serah terima | Handover, pickup | |
| QC (pemeriksaan mutu) | Quality control | |

Istilah baru yang belum ada di tabel: pilih yang paling umum dipakai tim DAD, lalu tambahkan ke tabel ini dalam commit yang sama.

## 3. Pola per komponen

| Komponen | Pola | Contoh |
|---|---|---|
| Judul layar | Kata benda, huruf besar di awal saja | `Pembayaran PSN-0003`, `Antrean verifikasi` |
| Label isian | Kata benda singkat, tanpa titik dua | `Nominal diterima`, `Nama pengirim` |
| Petunjuk isian | Contoh nyata, bukan mengulang label | `Contoh: 0812 3456 7890` |
| Tombol utama | Kata kerja + objek | `Simpan pembayaran`, `Kirim penawaran` |
| Tombol sekunder | Kata kerja saja | `Batal`, `Kembali` |
| Dialog konfirmasi | Judul pertanyaan dengan `?`; isi menyebut akibat; tombol `Ya, <kata kerja>` dan `Batal` | Judul `Verifikasi pembayaran?`, tombol `Ya, verifikasi` |
| Snackbar berhasil | `<objek>: <apa yang terjadi>.` | `PSN-0003: pembayaran tercatat, menunggu verifikasi.` |
| Pesan kesalahan isian | Apa yang harus dilakukan, bukan apa yang salah | `Pilih rekening atau QRIS tujuan.` |
| Pesan gagal sistem | Apa yang gagal + langkah berikutnya | `Antrean persetujuan gagal dimuat. Coba lagi.` |
| Keadaan kosong | Kenapa kosong + ajakan bertindak | `Belum ada pesanan hari ini.` + tombol `Buat pesanan` |
| Tombol nonaktif | Selalu sertakan alasan di dekatnya | `Tunai diterima di kasir.` |
| Hak akses kurang | Netral, tanpa menyalahkan | `Tidak ada tindakan untuk peran Anda pada pembayaran ini.` |

Aturan umum:
- Huruf besar hanya di awal kalimat dan nama diri. Jangan `Simpan Pembayaran`.
- Kalimat lengkap diakhiri titik; label, judul, dan tombol tanpa titik.
- Tanpa tanda seru di antarmuka staf. Untuk pelanggan, paling banyak satu di salam.
- Jangan menulis kode teknis mentah (`ERR_500`, `null`, `undefined`, nama tabel) di layar.

## 4. Angka, uang, dan waktu

- **Rupiah:** `Rp 150.000` (spasi setelah `Rp`, titik ribuan, tanpa `,00`). Format dari `Intl.NumberFormat("id-ID")`; nilai selalu bilangan bulat (`CLAUDE.md` bagian 6).
- **Tanggal:** `20 Des 2026` di tabel, `Minggu, 20 Desember 2026` di dokumen. Pakai `Intl.DateTimeFormat("id-ID")` dengan zona `Asia/Jakarta`.
- **Jam:** `14.30` (titik, 24 jam), sesuai kaidah bahasa Indonesia.
- **Satuan:** spasi antara angka dan satuan: `3 lembar`, `2 m²`, `5 hari kerja`. Satuan baku dari `docs/bisnis/`.
- **Nomor telepon:** `0812-3456-7890` untuk dibaca; simpan tanpa pemisah.
- **Jangan mengarang angka bisnis** di teks contoh. Data contoh diberi penanda `DEMO`.

## 5. Status pesanan dan pembayaran

- Nama status diambil **apa adanya** dari `docs/workflow-tim.md` dan kontrak API; jangan diganti sinonim di satu layar saja.
- Penulisan huruf besar-kecilnya mengikuti label di kontrak API; di dalam kalimat ditulis huruf kecil (`pembayaran menunggu verifikasi`). Kode saat ini belum seragam (mis. `Menunggu Pembayaran` di toko, `Menunggu verifikasi` di riwayat pembayaran); jangan ubah label yang sudah diuji tanpa task tersendiri.
- Untuk pelanggan, status yang sama boleh disederhanakan **lewat pemetaan tetap** di kode, bukan ditulis ulang per layar.

## 6. Pesan WhatsApp dan tautan status (untuk pelanggan)

- Nada ramah dan sopan: buka dengan `Halo Kak <nama>,` lalu inti pesan dalam 2–4 kalimat.
- Selalu sertakan nomor pesanan dan tautan status; tutup dengan `Terima kasih — Desain Aja Dulu`.
- **Privasi** (`docs/workflow-pelanggan.md` bagian 8): jangan mencantumkan alamat lengkap, rincian pembayaran pelanggan lain, atau data internal (HPP, nama staf yang bukan kontak).
- Jangan menjanjikan tanggal yang tidak ada di data pesanan.
- Teks pesan disiapkan aplikasi; **pengiriman tetap ditekan manusia** (tombol satu ketuk). Claude tidak pernah mengirim pesan ke pelanggan.

## 7. Aksesibilitas teks

- Setiap ikon tanpa teks punya label aksesibilitas (`contentDescription` di Compose, `aria-label` di web) berbahasa Indonesia: `Hapus foto 1`, bukan `delete`.
- Teks tautan menjelaskan tujuan: `Periksa pembayaran PSN-0003`, bukan `klik di sini`.
- Label aksesibilitas sama dengan teks yang terlihat bila ada, agar tes `getByRole(..., { name })` dan pembaca layar sejalan.

## 8. Daftar periksa sebelum commit layar

- [ ] Semua teks berbahasa Indonesia, tidak ada sisa `Submit`, `Loading…`, `Lorem ipsum`.
- [ ] Istilah sesuai bagian 2; istilah baru sudah ditambahkan ke tabel.
- [ ] Tombol berupa kata kerja; dialog konfirmasi berpola `…?` + `Ya, <kata kerja>` / `Batal`.
- [ ] Keadaan kosong, gagal, dan tombol nonaktif punya penjelasan.
- [ ] Uang, tanggal, dan jam sesuai bagian 4.
- [ ] Label aksesibilitas lengkap.
- [ ] Teks sama di Android dan web untuk layar yang setara.
