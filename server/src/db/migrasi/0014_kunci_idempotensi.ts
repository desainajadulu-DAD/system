import { sql, type Kysely } from "kysely";

/**
 * Kunci idempotensi (skill dad-postgres bagian 7; dipakai pertama kali oleh katalog TASK-020).
 *
 * Aplikasi Android dan web mengirim `kunciIdempotensi` (UUID) di setiap permintaan yang mengubah data, agar
 * permintaan yang dikirim ulang (sinyal putus, tombol ditekan dua kali) tidak tersimpan dua kali. Kunci disimpan
 * di transaksi yang sama dengan tindakannya. Kunci yang sama dengan isi berbeda ditolak; dengan isi sama,
 * respons tersimpan dikembalikan.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE kunci_idempotensi (
      kunci TEXT PRIMARY KEY CONSTRAINT kunci_idempotensi_format CHECK (char_length(kunci) BETWEEN 8 AND 100),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      endpoint TEXT NOT NULL CONSTRAINT kunci_idempotensi_endpoint_valid CHECK (char_length(endpoint) BETWEEN 1 AND 200),
      hash_permintaan TEXT NOT NULL CONSTRAINT kunci_idempotensi_hash_valid CHECK (hash_permintaan ~ '^[0-9a-f]{64}$'),
      respons JSONB,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX kunci_idempotensi_pengguna_idx ON kunci_idempotensi (pengguna_id)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE kunci_idempotensi`.execute(db);
}
