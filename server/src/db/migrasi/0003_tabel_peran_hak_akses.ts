import { sql, type Kysely } from "kysely";

/**
 * Tabel `peran`, `hak_akses`, dan `peran_pengguna` (TASK-010; F-013; PRD bagian 2 dan 6.2).
 *
 * - `peran.akun_internal` membedakan tujuh peran karyawan dari `PELANGGAN` (tanpa akun internal).
 *   Foreign key gabungan `(peran_id, akun_internal)` membuat basis data menolak peran pelanggan
 *   dipasang ke akun internal.
 * - Kontrak `pengguna` memberi satu peran per akun, jadi `peran_pengguna.pengguna_id` unik.
 * - `hak_akses` adalah matriks awal per modul (kode modul PRD bagian 4) dan tindakan
 *   `LIHAT`, `KELOLA` (buat dan ubah), atau `SETUJUI` (setujui, verifikasi, putuskan).
 *   Pemeriksaan per endpoint dibangun di TASK-013.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE peran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kode TEXT NOT NULL CONSTRAINT peran_kode_format CHECK (kode ~ '^[A-Z][A-Z_]*$'),
      nama TEXT NOT NULL CONSTRAINT peran_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      akun_internal BOOLEAN NOT NULL,
      aktif BOOLEAN NOT NULL DEFAULT true,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT peran_versi_positif CHECK (versi >= 1),
      CONSTRAINT peran_kode_unik UNIQUE (kode),
      CONSTRAINT peran_id_akun_internal_unik UNIQUE (id, akun_internal)
    )
  `.execute(db);
  await sql`CREATE INDEX peran_dibuat_oleh_idx ON peran (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX peran_diubah_oleh_idx ON peran (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE hak_akses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      peran_id UUID NOT NULL REFERENCES peran (id) ON DELETE RESTRICT,
      modul TEXT NOT NULL CONSTRAINT hak_akses_modul_format CHECK (modul ~ '^[A-Z]{2,3}$'),
      tindakan TEXT NOT NULL CONSTRAINT hak_akses_tindakan_valid CHECK (tindakan IN ('LIHAT', 'KELOLA', 'SETUJUI')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT hak_akses_versi_positif CHECK (versi >= 1),
      CONSTRAINT hak_akses_unik UNIQUE (peran_id, modul, tindakan)
    )
  `.execute(db);
  // Indeks unik di atas diawali `peran_id`, jadi sekaligus melayani foreign key `peran_id`.
  await sql`CREATE INDEX hak_akses_modul_idx ON hak_akses (modul, tindakan)`.execute(db);
  await sql`CREATE INDEX hak_akses_dibuat_oleh_idx ON hak_akses (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX hak_akses_diubah_oleh_idx ON hak_akses (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE peran_pengguna (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      peran_id UUID NOT NULL,
      akun_internal BOOLEAN NOT NULL DEFAULT true
        CONSTRAINT peran_pengguna_hanya_internal CHECK (akun_internal),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT peran_pengguna_versi_positif CHECK (versi >= 1),
      CONSTRAINT peran_pengguna_satu_peran UNIQUE (pengguna_id),
      CONSTRAINT peran_pengguna_peran_fk FOREIGN KEY (peran_id, akun_internal)
        REFERENCES peran (id, akun_internal) ON DELETE RESTRICT
    )
  `.execute(db);
  await sql`CREATE INDEX peran_pengguna_peran_idx ON peran_pengguna (peran_id, akun_internal)`.execute(db);
  await sql`CREATE INDEX peran_pengguna_dibuat_oleh_idx ON peran_pengguna (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX peran_pengguna_diubah_oleh_idx ON peran_pengguna (diubah_oleh)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE peran_pengguna`.execute(db);
  await sql`DROP TABLE hak_akses`.execute(db);
  await sql`DROP TABLE peran`.execute(db);
}
