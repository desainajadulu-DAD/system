# Uji gelombang G2 (TASK-049)

G2 "Uang aman" mencakup inquiry dan penawaran, pesanan dua jalur, invoice, pembayaran dan verifikasi dua orang, pembalik dan refund, pelunasan di kasir, serta perubahan order dan pembatalan. Dokumen ini mencatat:
- bukti uji otomatis yang sudah lulus;
- temuan selama pengujian;
- daftar uji manual yang dijalankan Owner bersama tim.

## 1. Tes otomatis (lulus 15 Desember 2026)

| Lapisan | Hasil | Cara menjalankan |
|---|---|---|
| Server: tes unit dan integrasi (semua gelombang, regresi G0–G1 dan kasir) | 122 berkas, 3.109 tes. Lokal di PostgreSQL 16: 3.106 lulus. Tiga tes skema `ON DELETE RESTRICT` gagal karena PostgreSQL 16 menjawab kode 23503, sedangkan proyek memakai PostgreSQL 19 yang menjawab 23001. Penentunya CI di PostgreSQL 19 (lihat PR). | `cd server && npm test` (butuh PostgreSQL) |
| Web: Playwright (semua spesifikasi, termasuk penawaran, formulir penawaran, pesanan, pembayaran, pembatalan, perubahan order, tautan status) | 150 tes lulus pada putaran kedua, setelah dua tes navigasi goyah diperbaiki (lihat bagian 2) | `cd server && npm run tes:e2e` |
| Android: ktlint, detekt, tes unit dan Compose semua modul (termasuk penawaran, pesanan, pembayaran, kasir) | ktlint dan detekt bersih; 703 tes lulus, 0 gagal | `cd android && ./gradlew ktlintCheck detekt testDebugUnitTest` |

### Skenario UAT

| Skenario | Bukti otomatis |
|---|---|
| **Kriteria G2:** satu pesanan uji bisa dilacak dari penawaran sampai DP terverifikasi | `server/tes/integrasi/uat-g2.test.ts`. Satu pesanan dijalankan lewat route API berurutan: inquiry, penawaran berdiskon, persetujuan Manager dan Owner, kirim, persetujuan pelanggan lewat tautan, invoice DP terbit otomatis, pesanan, catat transfer, verifikasi Manager, desain, produksi, QC. Setiap langkah dicek di jejak audit beserta pelakunya. |
| U05 Admin memverifikasi pembayaran yang ia catat | `uat-g2.test.ts` (Admin ditolak 403, Manager memverifikasi). `verifikasi-pembayaran.test.ts` "pencatat tidak boleh memverifikasi pembayarannya sendiri, di server maupun di basis data" (kode `PENCATAT_TIDAK_BOLEH_VERIFIKASI` dan batasan basis data). `pembayaran.test.ts` (BYR-05). |
| U06 Masuk produksi sebelum DP terverifikasi | `uat-g2.test.ts`: `MULAI_PRODUKSI` dan `MULAI_DESAIN` ditolak `DP_BELUM_TERVERIFIKASI` sebelum ada bukti, juga saat bukti masih menunggu verifikasi. `pesanan.test.ts` "syarat DP sebelum desain atau produksi" (kurang Rp1 tetap ditolak; DP yang dibalik tidak dihitung). Penerbitan SPK sendiri termasuk G3 (TASK-052) dan diuji di TASK-069. |
| U07 Serah terima saat saldo belum nol | `uat-g2.test.ts`: lulus QC dengan sisa tagihan masuk `MENUNGGU_PELUNASAN`, dan tidak ada tindakan lanjut untuk peran mana pun. `pelunasan-kasir.test.ts`: pelunasan tunai memindahkan ke `SIAP_DISERAHKAN`, sedangkan QRIS yang menunggu verifikasi mutasi tidak membuka serah terima. Layar serah terima termasuk G3 (TASK-054) dan diuji di TASK-069. |
| U08 Diskon Rp50.000 di penawaran | `uat-g2.test.ts`: penawaran Admin tertahan `MENUNGGU_PERSETUJUAN_INTERNAL`, kirim ditolak `PERSETUJUAN_BELUM_DISETUJUI`, Admin tidak bisa memutuskan, lalu disetujui Manager dan Owner. `persetujuan.test.ts` (U08) dan `penawaran.test.ts` "diskon dan persetujuan (PNW-03)". |
| U09 Bayar lebih, bayar kurang, satu transfer dua pesanan, transfer tanpa keterangan | `pembayaran.test.ts`: kasus 3 (kurang), kasus 4 dan 5 (dua kali, lebih), kasus 6 (satu transfer dua pesanan), kasus 7 (dana belum teridentifikasi), pencocokan melebihi dana ditolak. |
| U10 Salah catat lalu dibalik | `koreksi-pembayaran.test.ts` "pembalik pembayaran (BYR-09, U10)": catatan asal tetap ada, saldo benar, jejak audit lengkap. |
| U13 Pembatalan setelah DP | `pembatalan-pesanan.test.ts` "U13: pembatalan setelah DP (PSN-07)". Web: `tes/e2e/pembatalan.spec.ts`. |
| Jalur gagal per peran untuk semua endpoint | `izin-endpoint.test.ts` memindai semua route API, termasuk seluruh endpoint G2. Setiap endpoint wajib mendeklarasikan hak akses. Tanpa sesi dijawab 401. Setiap peran yang tidak berhak dijawab 403 `AKSES_DITOLAK` menurut matriks `hak_akses`. |

## 2. Temuan

| Kode | Temuan | Dampak | Tindak lanjut |
|---|---|---|---|
| T-G2-01 | API `/api/v1` tidak pernah mengembalikan id penawaran (bukan id versi). `id` di respons penawaran dan `inquiry.penawaranId` sama-sama id versi. Padahal `POST /penawaran/{id}/pesanan` dan `GET/POST /penawaran/{id}/invoice` meminta id penawaran. | Web tidak terdampak karena membaca id penawaran di server (`bacaKonteksPenawaran`). Klien yang hanya memakai API, misalnya Android saat nanti membuat pesanan atau invoice dari penawaran, tidak bisa memanggil kedua endpoint itu. | Diperbaiki di TASK-049a: respons penawaran memuat `penawaranId` (server, contoh kontrak, model Android), dan `uat-g2.test.ts` memakai nilai dari API. |
| T-G2-02 | Dua tes Playwright navigasi kembali goyah (lulus 2 dari 3). `penawaran.spec.ts` menghitung baris sebelum data daftar tampil. `pembayaran.spec.ts` menemukan dua kolom "Status" saat halaman dialirkan ulang, karena isi baru sempat ada di DOM tersembunyi. | Hanya tes; aplikasi berperilaku benar. | Diperbaiki di PR ini: tes menunggu data tampil dan mencari kolom lewat peran `search`. Lulus lima kali berturut-turut, lalu seluruh suite lulus. |
| T-G2-03 | `npm audit` melaporkan 6 temuan tingkat rendah dari `katex`, dependensi tidak langsung lewat `@openuidev/react-ui`. | Tidak ada temuan sedang atau tinggi; gerbang CI (`--audit-level=high`) lulus. | Dipantau; diperbarui bersama pustaka OpenUI. |

## 3. Tes Android terhadap server uji

Tes `androidTest` terhadap server uji belum dijalankan karena butuh emulator atau HP asli, sama seperti G1. Alur yang sama sudah dibuktikan di dua tempat:
- di server lewat route API (`uat-g2.test.ts`);
- di Android lewat tes ViewModel dan Compose dengan repositori palsu yang mengikuti kontrak.

Pembuktian di HP asli diganti uji manual di bawah.

## 4. Uji manual (menunggu Owner)

**Perangkat:** satu HP Android asli dan satu tablet toko, tersambung ke server staging (TASK-082) atau server uji. Gunakan angka uji, bukan harga atau rekening asli.

### Penawaran dan persetujuan (U08)
- [ ] Admin membuat inquiry dan penawaran dengan diskon Rp50.000; tombol kirim terkunci dengan alasan "menunggu persetujuan".
- [ ] Manager lalu Owner menyetujui dari antrean persetujuan; Admin tidak melihat tombol setuju.
- [ ] Penawaran terkirim; pelanggan membuka tautan di HP lain, mengunduh PDF, lalu menyetujui.
- [ ] Invoice DP terbit otomatis dengan nomor berurutan.

### Pesanan, DP, dan verifikasi (U05, U06)
- [ ] Pesanan dibuat dari penawaran; tombol mulai desain dan produksi terkunci sampai DP terverifikasi.
- [ ] Admin mencatat transfer DP dengan foto bukti; status tetap "menunggu verifikasi" dan pesanan belum bisa diproses.
- [ ] Admin tidak bisa memverifikasi catatannya sendiri; Manager memverifikasi setelah mencocokkan mutasi rekening; kuitansi terbit.

### Kasus pembayaran (U09, U10)
- [ ] Bayar kurang, bayar lebih, satu transfer untuk dua pesanan, dan transfer tanpa keterangan tercatat sesuai `docs/alur-pembayaran.md` kasus 3–7.
- [ ] Salah catat dibalik dengan alasan; catatan asal tetap tampil, saldo benar, jejak audit lengkap.

### Pelunasan, perubahan, dan pembatalan (U07, U13)
- [ ] Pesanan lulus QC dengan sisa tagihan tampil "menunggu pelunasan" dan tidak bisa diserahkan.
- [ ] Pelunasan tunai di kasir memindahkan pesanan ke "siap diserahkan".
- [ ] Perubahan order dicatat, dinilai dampaknya, dibuatkan revisi, disetujui Owner, lalu diterapkan.
- [ ] Pembatalan setelah DP diajukan dan disetujui Owner; DP tidak dikembalikan; status `DIBATALKAN`.

### Tablet
- [ ] Semua layar di atas tampil rapi di tablet; tombol kembali kembali ke layar sebelumnya.

## 5. Rilis staging

Staging belum tersedia (TASK-082 menunggu keputusan D2). Kode G2 **siap deploy**. Tag `v0.2.0` dibuat setelah staging ada dan uji manual di atas lulus.
