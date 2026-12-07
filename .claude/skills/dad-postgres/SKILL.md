---
name: dad-postgres
description: Pola basis data PostgreSQL khusus proyek DAD. Wajib dipakai di setiap task yang membuat atau mengubah tabel, migrasi, kueri uang, stok, pembayaran, jejak audit, penomoran dokumen, atau cadangan data. Aturan di sini menang bila bertentangan dengan skill basis data lain.
---

# DAD Postgres

Pola basis data yang **tidak dicakup skill publik** dan wajib diikuti di proyek DAD. Rujukan: `docs/PRD.md` bagian 6 dan `CLAUDE.md` bagian 6.

## Urutan prioritas aturan

1. Skill ini dan `CLAUDE.md`.
2. `database-migrations` (cara migrasi aman).
3. `postgresql-table-design` dan `supabase-postgres-best-practices` (desain umum, indeks, kinerja).

Bila skill lain menyarankan hal yang bertentangan, ikuti skill ini dan sebut selisihnya di pull request. Contoh yang **sudah diketahui**:

| Saran skill lain | Aturan DAD |
|---|---|
| Uang memakai `NUMERIC` (`postgresql-table-design`) | Uang **`BIGINT`** rupiah bulat, nama kolom diakhiri `_rp` |
| Kunci primer `BIGINT GENERATED ALWAYS AS IDENTITY` | Kunci primer `UUID`; kode bisnis terpisah dan `UNIQUE` |
| RLS dengan `auth.uid()` (Supabase) | Abaikan. Hak akses diperiksa di server Next.js |
| Pooling Supavisor (Supabase) | Abaikan. Pool koneksi kecil di VPS |
| Rollback produksi hanya maju (`database-migrations`) | Tetap tulis `down()` untuk pengembangan dan CI. Di produksi, koreksi dengan migrasi maju baru |

## 1. Penamaan dan tipe

- Tabel dan kolom bahasa Indonesia, `snake_case`, tabel bentuk tunggal (`pesanan`, `item_pesanan`).
- Kolom standar: `id UUID`, `dibuat_pada`, `diubah_pada` (`TIMESTAMPTZ`), `dibuat_oleh`, `diubah_oleh`, `versi INTEGER NOT NULL DEFAULT 1`.
- Uang: `BIGINT NOT NULL CHECK (x_rp >= 0)` kecuali kolom selisih yang boleh negatif. Dilarang `REAL`, `DOUBLE PRECISION`, `NUMERIC` pecahan, dan `MONEY`.
- Persentase: `INTEGER` basis poin, akhiran `_bp` (5000 = 50%), `CHECK (x_bp BETWEEN 0 AND 10000)`.
- Status: `TEXT NOT NULL` dengan `CHECK (status IN (...))` sesuai `docs/PRD.md` bagian 5.
- Setiap foreign key punya indeks. Foreign key ke master memakai `ON DELETE RESTRICT`.

## 2. Tabel append-only (tidak bisa diubah atau dihapus)

Berlaku untuk `jejak_audit`, `pembayaran` (kolom nilai), `mutasi_stok`, invoice dan slip yang sudah terbit, serta `riwayat_pengaturan`.

```sql
-- Menolak perubahan dan penghapusan pada tabel append-only
CREATE OR REPLACE FUNCTION tolak_ubah_hapus() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Data % tidak boleh diubah atau dihapus. Gunakan transaksi pembalik.', TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END $$;

CREATE TRIGGER jejak_audit_kunci
BEFORE UPDATE OR DELETE ON jejak_audit
FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();
```

Untuk tabel yang boleh berubah status tetapi nilainya terkunci (misalnya `pembayaran`), buat trigger yang hanya menolak perubahan kolom nilai (`OLD.nominal_rp IS DISTINCT FROM NEW.nominal_rp`).

Tes wajib: `UPDATE` dan `DELETE` gagal dengan galat yang diharapkan.

## 3. Transaksi pembalik (reversal)

- Koreksi berupa baris baru dengan jenis `DIBALIK` atau `penyesuaian` dan kolom `merujuk_id` yang menunjuk baris asal.
- `CHECK ((jenis IN ('DIBALIK','penyesuaian')) = (merujuk_id IS NOT NULL))`.
- Satu baris asal hanya boleh dibalik sekali: indeks unik parsial `UNIQUE (merujuk_id) WHERE jenis = 'DIBALIK'`.

## 4. Pemisahan tugas

```sql
ALTER TABLE pembayaran ADD CONSTRAINT pencatat_bukan_pemverifikasi
  CHECK (diverifikasi_oleh IS NULL OR diverifikasi_oleh <> dicatat_oleh);
ALTER TABLE persetujuan ADD CONSTRAINT pemohon_bukan_penyetuju
  CHECK (diputuskan_oleh IS NULL OR diputuskan_oleh <> diajukan_oleh);
```

Server tetap memeriksa aturan yang sama dan mengembalikan pesan berbahasa Indonesia.

## 5. Penomoran dokumen berurutan

```sql
CREATE TABLE penghitung_dokumen (
  jenis TEXT NOT NULL,        -- 'INV', 'KWT', 'PNW', 'SPK', ...
  tahun INTEGER NOT NULL,
  nomor_terakhir INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (jenis, tahun)
);
```

Ambil nomor **di dalam transaksi yang sama** dengan pembuatan dokumen:

```sql
INSERT INTO penghitung_dokumen (jenis, tahun) VALUES ($1, $2)
ON CONFLICT (jenis, tahun) DO NOTHING;

UPDATE penghitung_dokumen
SET nomor_terakhir = nomor_terakhir + 1
WHERE jenis = $1 AND tahun = $2
RETURNING nomor_terakhir;
```

Jangan memakai `SEQUENCE` untuk nomor dokumen, karena sequence melompat saat transaksi gagal. Tes wajib: penerbitan bersamaan tidak menghasilkan nomor ganda.

## 6. Penguncian optimis

```sql
UPDATE pesanan
SET ..., versi = versi + 1, diubah_pada = now(), diubah_oleh = $pengguna
WHERE id = $id AND versi = $versi_dari_klien;
```

Bila baris yang terubah = 0, kembalikan galat `DATA_SUDAH_BERUBAH`.

## 7. Kunci idempotensi

```sql
CREATE TABLE kunci_idempotensi (
  kunci TEXT PRIMARY KEY,
  pengguna_id UUID NOT NULL REFERENCES pengguna (id),
  endpoint TEXT NOT NULL,
  hash_permintaan TEXT NOT NULL,
  respons JSONB,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Simpan kunci di transaksi yang sama dengan tindakan. Kunci yang sama dengan isi berbeda ditolak. Kunci yang sama dengan isi sama mengembalikan respons tersimpan.

## 8. Saldo dan stok

- Saldo dihitung dari transaksi; tabel saldo hanya ringkasan yang diperbarui di transaksi yang sama.
- Kurangi stok dengan `SELECT ... FOR UPDATE` pada baris saldo, lalu tolak bila hasilnya negatif.
- Pembagian dilakukan terakhir, sekali, dengan aturan pembulatan dari tabel `pengaturan`.

## 9. Jejak audit

- Satu fungsi server `catatAudit()` dipanggil di **dalam** transaksi tindakan.
- Isi: pelaku, tindakan, jenis objek, id objek, data sebelum, data sesudah (`JSONB`), alasan, perangkat, waktu.
- Jangan menyimpan kata sandi, token, atau PIN di data sebelum atau sesudah.

## 10. Migrasi

- Satu migrasi untuk satu perubahan; `up` dan `down` diuji di CI pada basis data kosong dan berisi data uji.
- `CREATE INDEX CONCURRENTLY` tidak bisa di dalam transaksi; taruh di migrasi terpisah yang tidak dibungkus transaksi.
- Migrasi yang sudah berjalan di produksi tidak diedit; buat migrasi baru.
- Pisahkan perubahan skema dari pemindahan data.

## 11. Cadangan dan pemulihan

- Harian: `pg_dump --format=custom` terenkripsi, ditambah salinan folder berkas, dikirim ke lokasi di luar server (keputusan N5), disimpan minimal 30 hari.
- Bulanan: pulihkan dengan `pg_restore` ke basis data uji di Docker, jalankan tes rekonsiliasi laporan, catat hasilnya di `docs/operasional/cadangan.md`.
- Kegagalan cadangan memicu peringatan ke Owner.

## 12. Hak koneksi

- Aplikasi memakai role khusus tanpa hak `SUPERUSER` dan tanpa hak membuat role.
- Migrasi memakai role terpisah.
- Jangan menyambungkan alat AI atau MCP ke basis data produksi.
