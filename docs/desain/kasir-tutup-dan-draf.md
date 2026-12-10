# Rancangan Kasir TASK-071b: Draf, Tutup Kasir, dan Indikator

Hasil skill **UI UX Pro Max** (`nextlevelbuilder/ui-ux-pro-max-skill`, MIT, commit `95b29e8`), dijalankan 10 Desember 2026 untuk layar kasir. Palet dan font tetap mengikuti `docs/desain/arah-visual.md` dan `docs/brand/`.

## 1. Yang diambil dan yang ditolak dari skill

| Hasil skill | Keputusan | Alasan |
|---|---|---|
| Sistem desain "POS retail print shop": palet hijau `#059669`, font Rubik dan Nunito Sans | **Ditolak** | Palet merek DAD (ungu, teal, oranye) dan Plus Jakarta Sans sudah ditetapkan Owner; CLAUDE.md melarang menggantinya |
| Gaya "Vibrant & Block-based": blok warna tegas, kontras tinggi | **Diambil** | Sudah dipakai di spanduk ungu, ubin kategori, dan kartu saldo (N20) |
| UX Forms: *Preserve Input After Failed Submit* | **Diambil** | Hasil hitung uang dan alasan selisih tidak pernah dikosongkan saat galat |
| UX Forms: *Error Placement* dan *Inline Validation* | **Diambil** | Galat tampil tepat di bawah kolomnya ("Alasan selisih wajib diisi") |
| UX Forms: *Unsaved Changes Warning* | **Diambil** | Keranjang disimpan otomatis sebagai draf; kembali dari transaksi belum selesai tetap ditanya |
| UX Interaction: *Confirmation Dialogs* untuk tindakan yang tidak bisa dibatalkan | **Diambil** | Tutup kasir dikonfirmasi dengan nominal dan tombol spesifik "Tutup kasir" / "Hitung ulang" |
| UX Feedback: *Submit Feedback*, *Confirmation Messages* | **Diambil** | Setelah tutup kasir tampil layar hasil dengan status "Menunggu verifikasi Manager"; draf yang dipulihkan diberi tahu lewat snackbar |
| UX Forms: *Submit Button Not Pre-Disabled* | **Disesuaikan** | Layar bayar tetap memakai tombol nonaktif **dengan alasan tertulis di bawahnya** (`TombolUtama.alasanNonaktif`). Layar tutup kasir mengikuti aturan ini: tombol "Tutup kasir" selalu aktif, isian diperiksa saat ditekan, dan galat tampil di bawah kolom alasan |
| UX Data: *Not Color Alone* | **Diambil** | Selisih kurang/lebih/pas memakai ikon, kata, dan warna sekaligus |
| Pro rules: target sentuh ≥ 48 dp, ikon vektor, kontras 4,5:1 di terang dan gelap | **Diambil** | Tombol tambah/kurang pecahan 48 dp; ikon Material vektor; warna dari token |

## 2. Draf keranjang (KSR-03)

- Setiap perubahan keranjang, langkah, metode, dan uang diterima disimpan ke Room di HP. Tidak ada tombol "Simpan draf": kasir tidak perlu ingat.
- Sesi kasir yang sedang buka (saldo awal) juga disimpan, sehingga aplikasi yang ditutup paksa tidak meminta buka kasir lagi.
- Saat dibuka kembali dengan keranjang berisi, snackbar: **"Keranjang belum selesai dipulihkan (n barang)."**
- Draf dihapus setelah transaksi selesai atau kasir memilih meninggalkan transaksi.
- Draf memakai salinan nama, varian, harga, dan MOQ saat ditambahkan. Server tetap menghitung ulang harga saat transaksi dikirim (harga dari HP tidak dipercaya).

## 3. Tutup kasir (KSR-06)

Alur: **Ringkasan → Hitung uang → Selisih dan alasan → Konfirmasi → Menunggu verifikasi.**

| Bagian | Isi |
|---|---|
| Ringkasan sesi | Saldo awal, tunai masuk, **jumlah seharusnya di laci**; non-tunai ditampilkan terpisah sebagai "menunggu verifikasi mutasi", tidak dihitung ke laci |
| Hitung uang | Daftar pecahan rupiah 100.000, 50.000, 20.000, 10.000, 5.000, 2.000, 1.000 (kertas dan koin digabung), 500, 200, 100 dengan tombol kurang/tambah 48 dp dan kolom angka; total hitung terlihat terus |
| Selisih | Pas (hijau, ikon centang), kurang (merah, ikon galat, kata "Kurang"), lebih (oranye, kata "Lebih"); tidak hanya warna |
| Alasan | Wajib bila selisih tidak nol; galat di bawah kolom |
| Konfirmasi | "Tutup kasir dengan selisih kurang Rp 1.000?" Tombol **Tutup kasir** dan **Hitung ulang** |
| Hasil | Status `DITUTUP`, "Menunggu verifikasi Manager", ringkasan tidak bisa diubah; tombol "Buka kasir baru" |

- Tutup kasir hanya bisa saat keranjang kosong; bila ada isi, tombol nonaktif dengan alasan "Selesaikan atau tinggalkan transaksi dulu".
- Selisih tidak bisa dihapus atau diubah setelah ditutup (aturan bisnis CLAUDE.md bagian 6).
- Verifikasi oleh Manager (bukan pencatat) dibuat di TASK-070 dan layar manajemen; kontraknya sudah ada di `server/src/kontrak/kasir/`.

## 4. Indikator KSR-05

- Baris ubin kecil di bawah spanduk: **Siap diambil** dan **Jatuh tempo hari ini**, masing-masing ikon + angka + label.
- Saldo tagihan pelanggan yang sedang dilayani menyusul di TASK-114 (pelanggan di kasir). Isi tambahan menunggu keputusan D4.
- Selama backend belum ada, angka berasal dari data contoh kontrak `kasir/indikator-berhasil.json` dan diberi label "Data contoh".
