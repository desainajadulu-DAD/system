import { sql, type Kysely } from "kysely";

/**
 * Tabel verifikasi dua langkah (TASK-012; AKS-03; PRD 8.2).
 *
 * - `tantangan_dua_langkah`: dibuat saat kata sandi Owner/Manager benar. Hanya hash SHA-256 token tantangan
 *   yang disimpan; berlaku 5 menit dan sekali pakai (`dipakai_pada` terisi saat sesi dibuat atau saat
 *   akun terkunci). Nama perangkat dari login disimpan agar sesi yang dibuat setelah kode benar tetap
 *   tercatat di perangkat yang benar.
 * - `dua_langkah_pengguna`: satu rahasia TOTP per akun, disimpan terenkripsi AES-256-GCM
 *   (12 byte IV + 16 byte tag + 20 byte rahasia). `aktif_pada` kosong selama pendaftaran belum
 *   dikonfirmasi dengan kode pertama. `langkah_terakhir` mencegah satu kode dipakai dua kali.
 * - `kode_cadangan_dua_langkah`: kode cadangan sekali pakai, hanya hash SHA-256-nya.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE tantangan_dua_langkah (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      token_hash BYTEA NOT NULL CONSTRAINT tantangan_dua_langkah_token_hash_panjang CHECK (octet_length(token_hash) = 32),
      nama_perangkat TEXT NOT NULL CONSTRAINT tantangan_dua_langkah_nama_perangkat_valid
        CHECK (nama_perangkat = btrim(nama_perangkat) AND char_length(nama_perangkat) BETWEEN 1 AND 100),
      kedaluwarsa_pada TIMESTAMPTZ NOT NULL,
      dipakai_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT tantangan_dua_langkah_versi_positif CHECK (versi >= 1),
      CONSTRAINT tantangan_dua_langkah_token_hash_unik UNIQUE (token_hash),
      CONSTRAINT tantangan_dua_langkah_kedaluwarsa_setelah_dibuat CHECK (kedaluwarsa_pada > dibuat_pada)
    )
  `.execute(db);
  await sql`CREATE INDEX tantangan_dua_langkah_pengguna_idx ON tantangan_dua_langkah (pengguna_id)`.execute(db);
  await sql`CREATE INDEX tantangan_dua_langkah_dibuat_oleh_idx ON tantangan_dua_langkah (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX tantangan_dua_langkah_diubah_oleh_idx ON tantangan_dua_langkah (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE dua_langkah_pengguna (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      rahasia_terenkripsi BYTEA NOT NULL
        CONSTRAINT dua_langkah_pengguna_rahasia_panjang CHECK (octet_length(rahasia_terenkripsi) = 48),
      aktif_pada TIMESTAMPTZ,
      langkah_terakhir BIGINT CONSTRAINT dua_langkah_pengguna_langkah_tidak_negatif CHECK (langkah_terakhir >= 0),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT dua_langkah_pengguna_versi_positif CHECK (versi >= 1),
      CONSTRAINT dua_langkah_pengguna_pengguna_unik UNIQUE (pengguna_id)
    )
  `.execute(db);
  await sql`CREATE INDEX dua_langkah_pengguna_dibuat_oleh_idx ON dua_langkah_pengguna (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX dua_langkah_pengguna_diubah_oleh_idx ON dua_langkah_pengguna (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE kode_cadangan_dua_langkah (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      dua_langkah_id UUID NOT NULL REFERENCES dua_langkah_pengguna (id) ON DELETE RESTRICT,
      kode_hash BYTEA NOT NULL CONSTRAINT kode_cadangan_dua_langkah_kode_hash_panjang CHECK (octet_length(kode_hash) = 32),
      dipakai_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT kode_cadangan_dua_langkah_versi_positif CHECK (versi >= 1),
      CONSTRAINT kode_cadangan_dua_langkah_kode_unik UNIQUE (dua_langkah_id, kode_hash)
    )
  `.execute(db);
  await sql`CREATE INDEX kode_cadangan_dua_langkah_dibuat_oleh_idx ON kode_cadangan_dua_langkah (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX kode_cadangan_dua_langkah_diubah_oleh_idx ON kode_cadangan_dua_langkah (diubah_oleh)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE kode_cadangan_dua_langkah`.execute(db);
  await sql`DROP TABLE dua_langkah_pengguna`.execute(db);
  await sql`DROP TABLE tantangan_dua_langkah`.execute(db);
}
