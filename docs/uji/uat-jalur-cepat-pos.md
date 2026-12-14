# Uji jalur cepat POS (TASK-070a)

Dokumen ini menunjukkan bukti bahwa kasir aman dipakai di toko sebelum deploy. Isinya dua bagian: tes otomatis yang sudah lulus di CI, dan daftar uji manual yang dijalankan Owner bersama tim di HP Android asli, tablet toko, dan printer struk.

## 1. Tes otomatis (sudah lulus)

| Skenario | Yang dibuktikan | Tes |
|---|---|---|
| U04 Stempel di kasir | Buka kasir → stempel dibayar tunai lunas tanpa DP → data struk lengkap dan bisa dicetak ulang → dikerjakan Produksi → diserahkan dengan nomor ambil → pesanan `SELESAI` | `server/tes/integrasi/uat-jalur-cepat-pos.test.ts` |
| U14 Tutup kasir dengan selisih | Selisih tanpa alasan ditolak → selisih beralasan tercatat → kasir tidak bisa memverifikasi sendiri → Manager memverifikasi → selisih tidak bisa diubah atau dihapus, bahkan langsung di basis data → jejak audit lengkap | `server/tes/integrasi/uat-jalur-cepat-pos.test.ts`; Android: `KasirServerTest`, `TampilanKasirTest` |
| U21 Rekonsiliasi laporan | Laporan harian sama dengan transaksi dan tutup kasir | `uat-jalur-cepat-pos.test.ts`, `laporan-kasir.test.ts` |
| Transaksi sebelum kasir dibuka | Server menolak `KASIR_BELUM_DIBUKA`; layar meminta saldo awal dulu | `uat-jalur-cepat-pos.test.ts`; Android: "kasir tertutup meminta saldo awal sebelum transaksi" |
| MOQ tidak terpenuhi | Server menolak dengan pesan "minimal"; keranjang di HP belum siap dibayar | `uat-jalur-cepat-pos.test.ts`; Android: `KeranjangTest` |
| Printer mati | Gagal cetak menampilkan alasan dan tombol cetak ulang; transaksi tetap tersimpan | Android: `TampilanCetakStrukTest`, `CetakStrukViewModelTest` |
| Internet putus saat bayar | Kirim ulang dengan kunci yang sama tercatat sekali; keranjang tidak hilang; isi berubah memakai kunci baru | `uat-jalur-cepat-pos.test.ts`; Android: `KasirServerTest` |

Cara menjalankan: `cd server && npx vitest run tes/integrasi/uat-jalur-cepat-pos.test.ts` (butuh Postgres Docker), dan `cd android && ./gradlew :fitur:kasir:testDebugUnitTest`.

## 2. Uji manual di toko (menunggu Owner)

Jalankan dengan aplikasi tersambung ke server staging (TASK-082). Centang dan tulis catatan bila ada yang tidak sesuai.

**Perangkat:** satu HP Android asli, satu tablet toko, dan printer struk Bluetooth toko.

### U04 Stempel di kasir
- [ ] Ayura masuk dan membuka kasir dengan saldo awal hasil hitung laci.
- [ ] Cari "stempel", isi catatan (teks stempel), tambah ke keranjang.
- [ ] Bayar tunai; kembalian benar; tidak ada pertanyaan DP.
- [ ] Struk tercetak di printer Bluetooth: nomor, kasir, teks stempel, total, uang diterima, kembalian, nomor ambil.
- [ ] Struk bisa dikirim lewat WhatsApp.
- [ ] Pesanan muncul di antrean; Produksi mulai, selesai, lulus periksa; kasir menyerahkan dengan nomor ambil.

### U14 Tutup kasir dengan selisih
- [ ] Hitung uang laci per pecahan; buat selisih sengaja (misalnya kurang Rp1.000).
- [ ] Tutup tanpa alasan ditolak; isi alasan lalu tutup berhasil.
- [ ] Ananda (Manager) memverifikasi dari HP-nya; Ayura tidak bisa memverifikasi sendiri.
- [ ] Laporan harian di HP Owner dan web manajemen menunjukkan selisih dan alasan yang sama.

### Jalur gagal
- [ ] Coba transaksi sebelum kasir dibuka: layar meminta buka kasir.
- [ ] Produk ber-MOQ di bawah minimal: tombol bayar terkunci dengan pesan jelas.
- [ ] Matikan printer lalu bayar: pesan gagal cetak muncul, transaksi tetap tersimpan, cetak ulang berhasil setelah printer menyala.
- [ ] Matikan Wi-Fi dan data saat menekan Bayar: keranjang tetap ada; setelah internet kembali, kirim ulang tercatat **sekali** (cek daftar transaksi sesi).
- [ ] Tutup paksa aplikasi saat keranjang berisi: draf kembali saat aplikasi dibuka.

### Tablet
- [ ] Layar kasir dan tutup kasir tampil dua kolom; semua tombol mudah dijangkau.
- [ ] Tombol kembali di setiap layar kasir kembali ke layar sebelumnya tanpa kehilangan isian.
