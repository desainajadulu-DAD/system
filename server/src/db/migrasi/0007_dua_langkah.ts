import { sql, type Kysely } from "kysely";

/**
 * Verifikasi dua langkah TOTP (TASK-012; F-011; AKS-03; PRD 8.2).
 *
 * - `dua_langkah`: satu baris per akun. Rahasia TOTP harus bisa dibaca lagi untuk menghitung kode, jadi tidak
 *   bisa di-hash; disimpan terenkripsi AES-256-GCM dengan kunci server (`KUNCI_RAHASIA_TOTP`), bukan teks polos.
 *   `aktif_pada` kosong berarti pendaftaran belum dikonfirmasi dengan kode pertama.
 *   `langkah_terakhir` adalah langkah waktu (30 detik) kode terakhir yang diterima, untuk menolak kode dipakai ulang.
 * - `kode_cadangan`: kode sekali pakai bila HP autentikator hilang. Hanya hash SHA-256 yang disimpan.
 *   Kode tidak dihapus: yang sudah dipakai diberi `dipakai_pada`, yang diganti pendaftaran ulang diberi `dibatalkan_pada`.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE dua_langkah (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      rahasia_terenkripsi BYTEA NOT NULL CONSTRAINT dua_langkah_rahasia_panjang CHECK (octet_length(rahasia_terenkripsi) > 28),
      aktif_pada TIMESTAMPTZ,
      langkah_terakhir BIGINT CONSTRAINT dua_langkah_langkah_valid CHECK (langkah_terakhir >= 0),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT dua_langkah_versi_positif CHECK (versi >= 1),
      CONSTRAINT dua_langkah_pengguna_unik UNIQUE (pengguna_id)
    )
  `.execute(db);
  await sql`CREATE INDEX dua_langkah_dibuat_oleh_idx ON dua_langkah (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX dua_langkah_diubah_oleh_idx ON dua_langkah (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE kode_cadangan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      kode_hash BYTEA NOT NULL CONSTRAINT kode_cadangan_hash_panjang CHECK (octet_length(kode_hash) = 32),
      dipakai_pada TIMESTAMPTZ,
      dibatalkan_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT kode_cadangan_versi_positif CHECK (versi >= 1),
      CONSTRAINT kode_cadangan_hash_unik UNIQUE (kode_hash),
      CONSTRAINT kode_cadangan_satu_akhir CHECK (dipakai_pada IS NULL OR dibatalkan_pada IS NULL)
    )
  `.execute(db);
  await sql`CREATE INDEX kode_cadangan_pengguna_idx ON kode_cadangan (pengguna_id)`.execute(db);
  await sql`CREATE INDEX kode_cadangan_dibuat_oleh_idx ON kode_cadangan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX kode_cadangan_diubah_oleh_idx ON kode_cadangan (diubah_oleh)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE kode_cadangan`.execute(db);
  await sql`DROP TABLE dua_langkah`.execute(db);
}
