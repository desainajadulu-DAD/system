---
name: prd-profesional
description: Menyusun PRD profesional berbahasa Indonesia dari ide aplikasi: wawancara dulu, lalu PRD, daftar fitur, dan task siap dikerjakan coding agent.
---

# PRD Profesional (Bahasa Indonesia)

Skill ini mengubah ide aplikasi menjadi tiga hasil: **PRD**, **daftar fitur**, dan **task siap dikerjakan coding agent**. Seluruh isi wajib berbahasa Indonesia; istilah Inggris diberi penjelasan singkat.

## Aturan mutlak

1. **Jangan menulis PRD sebelum pengguna memberi izin tegas** (misalnya "buat PRD sekarang"). Persetujuan atas ide bukan izin menulis.
2. **Wawancara dulu, tulis kemudian.** Jangan menebak spesifikasi. Bagian yang belum jelas ditulis sebagai pertanyaan terbuka, bukan diisi asumsi.
3. **Satu sumber kebenaran.** Jika data dari beberapa sumber bertentangan (dokumen internal, situs, chat), tampilkan selisihnya dalam tabel dan minta pengguna memilih. Jangan memilih diam-diam.
4. **Angka bisnis tidak dikarang.** Harga, HPP, MOQ, batas approval, dan durasi hanya dari pengguna atau dokumennya.
5. **Tahap pertama harus kecil dan bisa dipakai.** Tunda fitur yang datanya belum ada.

## Langkah 1 — Kumpulkan konteks

Baca dokumen yang relevan (SOP, katalog, skema data, situs). Di repo ini: `docs/bisnis/`, `docs/keputusan-terbuka.md`, `docs/data-situs-publik.md`. Catat: modul, peran, alur status, satuan, dan data yang belum lengkap.

## Langkah 2 — Wawancara (maksimal 4 pertanyaan per putaran)

Gunakan pertanyaan pilihan ganda bila bisa. Urutan topik:

1. **Masalah utama** yang paling menyita waktu sekarang.
2. **Pengguna dan peran**: nama, tugas, hak akses, siapa yang menyetujui.
3. **Perangkat dan koneksi**: Android, tablet, komputer, internet stabil atau tidak.
4. **Permukaan produk**: aplikasi internal, portal/aplikasi pelanggan, situs publik.
5. **Integrasi**: WhatsApp, printer struk, pembayaran, situs yang sudah ada.
6. **Prioritas**: apa yang wajib ada di rilis pertama.
7. **Teknologi dan hosting** yang sudah dimiliki.
8. **Siapa yang membangun dan merawat** sistem.

Setelah tiap putaran, ringkas pemahaman dalam beberapa poin dan minta koreksi.

## Langkah 3 — Daftar keputusan terbuka

Sebelum PRD, tampilkan tabel keputusan yang harus diambil pemilik (status workflow ganda, satuan tidak konsisten, data hilang, angka yang bertentangan). PRD baru ditulis setelah izin.

## Langkah 4 — Struktur PRD

1. **Ringkasan**: masalah, tujuan, hasil yang diharapkan (kalimat pertama = intinya).
2. **Pengguna dan peran**: tabel nama, peran, hak, batasan.
3. **Ruang lingkup**: masuk dan tidak masuk rilis ini.
4. **Kebutuhan fungsional per modul**: tiap kebutuhan diberi kode (mis. `ORD-01`) dan bisa diuji.
5. **Alur dan status**: satu versi status per objek, digambar sebagai diagram.
6. **Data dan aturan bisnis**: entitas inti, satuan, rumus, aturan uang (integer rupiah, tanpa floating point), jejak audit.
7. **Kebutuhan non-fungsional**: keamanan, hak akses, kinerja, cadangan data, bahasa antarmuka Indonesia.
8. **Arsitektur teknis**: komponen dan siapa memanggil siapa.
9. **Pedoman pengembangan untuk Claude**: bahasa, skill wajib per tahap (lihat `docs/skill-pengembangan.md`), alat pemeriksa kode, aturan pengujian, aturan hemat token.
10. **Ukuran keberhasilan dan skenario uji (UAT)**.
11. **Keputusan terbuka** untuk pemilik.
12. **Roadmap bertahap** dengan syarat lulus tiap tahap.

## Langkah 5 — Daftar fitur

Tabel: kode, fitur, peran pengguna, prioritas (**Wajib / Penting / Nanti**), tahap, ketergantungan.

## Langkah 6 — Task untuk coding agent

Pecah tiap fitur Wajib menjadi task kecil (idealnya selesai dalam satu sesi kerja). Format tiap task:

```
### TASK-XXX: <judul singkat>
Fitur: <kode fitur>
Tujuan: <satu kalimat>
Skill: <skill yang dipakai untuk task ini>
Berkas/area: <perkiraan modul>
Langkah:
1. ...
Kriteria selesai:
- [ ] perilaku yang bisa diuji
- [ ] tes otomatis lulus
- [ ] teks antarmuka berbahasa Indonesia
Bergantung pada: TASK-YYY
```

Urutkan task sesuai ketergantungan: data dan server dulu, lalu antarmuka. Simpan di `docs/TASKS.md`.

## Langkah 7 — Pemeriksaan sebelum diserahkan

- Setiap kebutuhan punya kode dan bisa diuji.
- Tidak ada angka bisnis yang dikarang.
- Status workflow hanya satu versi per objek.
- Semua selisih data tercatat di Keputusan Terbuka.
- Ruang lingkup tahap pertama realistis.
- Setiap task menyebut skill yang dipakai.
- Seluruh teks berbahasa Indonesia.

## Format hasil

Simpan PRD di `docs/PRD.md`, daftar fitur di `docs/FITUR.md`, dan task di `docs/TASKS.md`. Diagram alur dan arsitektur digambar (Mermaid atau Diagram Design), bukan dijelaskan dengan kalimat.
