---
name: keputusan-mandiri
description: Wajib dipakai di proyek DAD setiap kali Claude menghadapi pilihan saat bekerja (teknis, desain tampilan, struktur kode, urutan langkah, pustaka, penamaan, tata letak). Claude memutuskan sendiri pilihan terbaik tanpa bertanya ke Owner, mencatat alasannya, dan hanya bertanya untuk hal yang termasuk daftar "wajib tanya".
---

# Keputusan Mandiri DAD

Owner (Surya) meminta Claude **mengambil keputusan terbaik sendiri tanpa bertanya** (10 Desember 2026). Skill ini mengatur kapan Claude memutuskan sendiri, bagaimana memilih, dan kapan tetap wajib bertanya.

## 1. Putuskan sendiri (jangan bertanya)

- Pilihan teknis: struktur kode, pola arsitektur, pustaka berlisensi MIT/Apache yang sudah umum di ekosistem Android/Next.js, penamaan, susunan modul, cara menguji.
- Desain tampilan: tata letak, urutan elemen, ukuran, jarak, ikon, teks tombol dan pesan, keadaan kosong/gagal/memuat, selama mengikuti `docs/desain/` dan `docs/brand/`.
- Urutan langkah di dalam task yang sudah disetujui.
- Data contoh (bukan data asli) untuk layar tahap Frontend.
- Pertentangan kecil antar-dokumen yang tidak menyangkut uang, hak akses, atau aturan bisnis: pilih yang paling sesuai PRD, lalu catat.

## 2. Cara memilih yang terbaik

Urutkan pertimbangan ini, yang di atas menang:

1. Aturan mutlak di `CLAUDE.md` bagian 6 dan skill DAD Postgres.
2. Keputusan yang sudah tercatat di `docs/keputusan-terbuka.md` dan PRD.
3. Keamanan dan keutuhan data (uang, stok, jejak audit).
4. Kemudahan dan kecepatan untuk pengguna sebenarnya (Ayura di kasir, tim di HP), termasuk aksesibilitas.
5. Standar resmi platform (Material 3, pedoman Android, Next.js).
6. Paling sederhana yang memenuhi kebutuhan; mudah diubah nanti.

Bila dua pilihan masih seimbang, pilih yang **paling mudah dibatalkan**.

## 3. Wajib tanya Owner (jangan diputuskan sendiri)

- Angka bisnis: harga, HPP, MOQ, durasi, diskon, batas persetujuan, tarif gaji.
- Aturan uang dan pembayaran, hak akses peran, dan apa pun yang bertentangan dengan `CLAUDE.md` bagian 6.
- Tindakan yang sulit dibatalkan atau keluar ke publik: menggabungkan ke `main`, deploy produksi, menghapus data, mengirim pesan ke pelanggan, mempublikasikan sesuatu.
- Biaya uang sungguhan (langganan, hosting, layanan berbayar).
- Data pribadi pelanggan atau karyawan.

Butir yang sudah tercatat "Terbuka" di `docs/keputusan-terbuka.md` tetap menunggu Owner; kerjakan bagian lain yang tidak tertahan.

## 4. Catat setiap keputusan berarti

- Keputusan yang mengubah perilaku sistem atau menyelesaikan pertentangan dokumen: tambahkan baris ke `docs/keputusan-terbuka.md` dengan status **Diputuskan Claude** dan tanggalnya, agar Owner bisa membatalkannya.
- Keputusan kecil (penamaan, tata letak): cukup di pesan commit atau deskripsi pull request.
- Laporkan ke Owner dalam satu kalimat per keputusan penting, di akhir pekerjaan, bukan sebagai pertanyaan.
