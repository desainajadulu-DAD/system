## Task

- Kode task: TASK-XXX
- Kebutuhan PRD: (misalnya PNW-01, PNW-03)
- Tahap: <!-- pilih satu: Frontend / Backend / Testing / Deploy (lihat docs/alur-pengembangan.md) -->

## Ringkasan perubahan

-

## Daftar centang tahap

### Frontend
- [ ] Kontrak API dan data contoh ditulis atau diperbarui di `server/src/kontrak/`
- [ ] Layar memakai data contoh dengan bentuk sama persis dengan kontrak
- [ ] Rancangan Stitch dibuat dulu dan disimpan di `docs/desain/stitch/TASK-XXX.md` (N46)
- [ ] Layar sama dengan rancangan Stitch; gambar perbandingan berdampingan terlampir (`docs/desain/stitch/TASK-XXX/banding-*.webp`) dan setiap penyimpangan dicatat beserta alasannya (N68)
- [ ] 8 keadaan komponen, aturan tombol kembali, warna dan huruf sesuai `docs/desain/`
- [ ] Tangkapan layar HP dan tablet terlampir untuk ditinjau Owner

### Backend
- [ ] Tes ditulis dulu (TDD) dan lulus
- [ ] API memenuhi kontrak; tes kontrak lulus
- [ ] Layar disambungkan dari data contoh ke API
- [ ] Migrasi maju dan mundur berjalan; aturan skill DAD Postgres diikuti

### Testing
- [ ] Tes ujung ke ujung lulus
- [ ] Jalur gagal (hak akses, validasi, aturan uang dan status) teruji
- [ ] Uji manual di HP Android asli dan tablet: (tulis hasilnya)
- [ ] Skenario UAT terkait lulus; tes gelombang sebelumnya tetap lulus

### Deploy
- [ ] Staging: berjalan setelah merge, tim sudah mencoba
- [ ] Produksi: rilis bertag dan persetujuan Owner

## Cara menguji

1.

## Perubahan kontrak API (bila ada)

-
