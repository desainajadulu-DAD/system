# Server DAD

Next.js (App Router, TypeScript `strict`) untuk API `/api/v1`, web manajemen, dan tautan status pelanggan. Struktur folder mengikuti `docs/PRD.md` bagian 8.3.

## Menyiapkan di komputer pengembang

1. Di folder akar repositori: salin `.env.example` menjadi `.env`, lalu ganti ketiga sandinya.
2. Jalankan PostgreSQL lokal: `docker compose up -d --wait` (dari folder akar).
3. Di folder `server/`: salin `.env.example` menjadi `.env` dan `.env.test`, isi sandi yang sama dengan langkah 1. Di `.env.test`, nama basis data di kedua URL diganti `dad_tes`.
4. `npm install`, lalu `npm run db:migrasi`.
5. `npm run dev`, buka `http://localhost:3000/api/v1/kesehatan`.

## Perintah

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run lint` | ESLint ketat (`any` dilarang, peringatan dianggap gagal) |
| `npm run typecheck` | Pemeriksa tipe TypeScript |
| `npm test` | Tes unit dan integrasi dengan PostgreSQL asli (basis data `dad_tes`) |
| `npm run db:migrasi` | Jalankan migrasi yang belum berjalan |
| `npm run db:mundur` | Mundurkan satu migrasi terakhir (hanya pengembangan dan CI) |
| `npm audit --audit-level=high` | Periksa celah keamanan dependensi |
| `npm run kontrak:ekspor` | Tulis ulang `docs/api/openapi.json` dan salin data contoh ke `android/core/data/contoh/`; wajib setelah kontrak atau data contoh berubah |

## Folder

| Folder | Isi |
|---|---|
| `src/app/api/v1/` | Endpoint per modul |
| `src/modul/<modul>/` | Logika bisnis per modul |
| `src/db/` | Koneksi, pembungkus transaksi, migrator, dan `migrasi/` (wajib didaftarkan di `migrasi/index.ts`) |
| `src/umum/` | Galat seragam (PRD 8.4) dan konfigurasi tervalidasi Zod |
| `src/kontrak/<modul>/` | Kontrak API: skema Zod permintaan dan respons, kode galat, data contoh JSON di `contoh/`; modul baru didaftarkan di `src/kontrak/index.ts` |
| `src/contoh/` | Penyedia data layar web: data contoh atau API, dipilih dengan `NEXT_PUBLIC_SUMBER_DATA` |
| `skrip/` | Skrip baris perintah (ekspor kontrak) |
| `tes/` | Tes integrasi dan bantuan tes |
| `db-lokal/init/` | Skrip awal PostgreSQL lokal: role `dad_migrasi`, role `dad_aplikasi`, basis data `dad` dan `dad_tes` |
