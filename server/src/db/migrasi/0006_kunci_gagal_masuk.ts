import { sql, type Kysely } from "kysely";

/**
 * Kolom penguncian gagal masuk di `pengguna` (TASK-011; AKS-06).
 *
 * - `gagal_masuk_berturut`: jumlah kata sandi salah berturut-turut sejak login berhasil terakhir.
 * - `terkunci_sampai`: selama waktu ini belum lewat, login ditolak `AKUN_TERKUNCI` walau kata sandinya benar.
 *
 * Angka 5 kali dan 15 menit ada di kode server (`modul/akses/aturan-masuk.ts`) karena berasal dari PRD AKS-06.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE pengguna
      ADD COLUMN gagal_masuk_berturut INTEGER NOT NULL DEFAULT 0
        CONSTRAINT pengguna_gagal_masuk_tidak_negatif CHECK (gagal_masuk_berturut >= 0),
      ADD COLUMN terkunci_sampai TIMESTAMPTZ
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE pengguna DROP COLUMN terkunci_sampai, DROP COLUMN gagal_masuk_berturut`.execute(db);
}
