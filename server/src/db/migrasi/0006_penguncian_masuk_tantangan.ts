import { sql, type Kysely } from "kysely";

/**
 * Penguncian gagal masuk dan tantangan dua langkah (TASK-011; AKS-03, AKS-06).
 *
 * - `penguncian_masuk`: satu baris per akun, menghitung gagal masuk berturut-turut. Dipisah dari `pengguna`
 *   agar percobaan masuk tidak menaikkan `versi` data akun. Baris dikunci `FOR UPDATE` saat login, sehingga
 *   percobaan bersamaan dihitung satu per satu.
 * - `tantangan_dua_langkah`: token sementara untuk Owner dan Manager setelah kata sandi benar, sebelum
 *   kode TOTP (TASK-012). Hanya hash SHA-256 token yang disimpan; tantangan dipakai paling banyak sekali.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE penguncian_masuk (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      gagal_berturut INTEGER NOT NULL DEFAULT 0 CONSTRAINT penguncian_masuk_gagal_valid CHECK (gagal_berturut >= 0),
      terkunci_sampai TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT penguncian_masuk_versi_positif CHECK (versi >= 1),
      CONSTRAINT penguncian_masuk_pengguna_unik UNIQUE (pengguna_id)
    )
  `.execute(db);
  await sql`CREATE INDEX penguncian_masuk_dibuat_oleh_idx ON penguncian_masuk (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX penguncian_masuk_diubah_oleh_idx ON penguncian_masuk (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE tantangan_dua_langkah (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      token_hash BYTEA NOT NULL CONSTRAINT tantangan_token_hash_panjang CHECK (octet_length(token_hash) = 32),
      nama_perangkat TEXT NOT NULL
        CONSTRAINT tantangan_nama_perangkat_valid CHECK (nama_perangkat = btrim(nama_perangkat) AND char_length(nama_perangkat) BETWEEN 1 AND 100),
      kedaluwarsa_pada TIMESTAMPTZ NOT NULL,
      dipakai_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT tantangan_versi_positif CHECK (versi >= 1),
      CONSTRAINT tantangan_token_hash_unik UNIQUE (token_hash),
      CONSTRAINT tantangan_kedaluwarsa_setelah_dibuat CHECK (kedaluwarsa_pada > dibuat_pada)
    )
  `.execute(db);
  await sql`CREATE INDEX tantangan_pengguna_idx ON tantangan_dua_langkah (pengguna_id)`.execute(db);
  await sql`CREATE INDEX tantangan_dibuat_oleh_idx ON tantangan_dua_langkah (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX tantangan_diubah_oleh_idx ON tantangan_dua_langkah (diubah_oleh)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE tantangan_dua_langkah`.execute(db);
  await sql`DROP TABLE penguncian_masuk`.execute(db);
}
