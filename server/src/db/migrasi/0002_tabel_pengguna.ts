import { sql, type Kysely } from "kysely";

/**
 * Tabel `pengguna`: satu akun untuk satu orang (TASK-010; AKS-01, AKS-07, R04, R12).
 *
 * - Nomor HP disimpan dalam bentuk `08…`. Trigger menormalkan `+628…` dan `628…` sebelum disimpan,
 *   sehingga `UNIQUE` menolak nomor yang sama walau ditulis dengan awalan berbeda.
 * - Akun tidak pernah dihapus (kontrak `pengguna`): trigger menolak `DELETE`; akun yang keluar dinonaktifkan.
 * - Kata sandi hanya disimpan sebagai hash Argon2id berformat PHC (PRD 8.2).
 * - Batas panjang nama (100) dan alasan (500) mengikuti kontrak `server/src/kontrak/pengguna`.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE FUNCTION normalisasi_nomor_hp(nomor TEXT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
    RETURN regexp_replace(nomor, '^[+]?62', '0')
  `.execute(db);

  await sql`
    CREATE TABLE pengguna (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nama TEXT NOT NULL
        CONSTRAINT pengguna_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      nomor_hp TEXT NOT NULL
        CONSTRAINT pengguna_nomor_hp_format CHECK (nomor_hp ~ '^08[0-9]+$'),
      kata_sandi_hash TEXT NOT NULL
        CONSTRAINT pengguna_kata_sandi_hash_argon2id CHECK (kata_sandi_hash LIKE '$argon2id$%'),
      status TEXT NOT NULL DEFAULT 'AKTIF'
        CONSTRAINT pengguna_status_valid CHECK (status IN ('AKTIF', 'DIBLOKIR', 'NONAKTIF')),
      alasan_status TEXT
        CONSTRAINT pengguna_alasan_status_valid
        CHECK (alasan_status = btrim(alasan_status) AND char_length(alasan_status) BETWEEN 1 AND 500),
      terakhir_aktif_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pengguna_versi_positif CHECK (versi >= 1),
      CONSTRAINT pengguna_nomor_hp_unik UNIQUE (nomor_hp),
      CONSTRAINT pengguna_alasan_sesuai_status CHECK ((status = 'AKTIF') = (alasan_status IS NULL))
    )
  `.execute(db);

  await sql`CREATE INDEX pengguna_status_idx ON pengguna (status)`.execute(db);
  await sql`CREATE INDEX pengguna_dibuat_oleh_idx ON pengguna (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX pengguna_diubah_oleh_idx ON pengguna (diubah_oleh)`.execute(db);

  await sql`
    CREATE FUNCTION pengguna_normalkan_nomor_hp() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      NEW.nomor_hp := normalisasi_nomor_hp(NEW.nomor_hp);
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pengguna_normalkan_nomor_hp
    BEFORE INSERT OR UPDATE OF nomor_hp ON pengguna
    FOR EACH ROW EXECUTE FUNCTION pengguna_normalkan_nomor_hp()
  `.execute(db);

  await sql`
    CREATE FUNCTION pengguna_tolak_hapus() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Akun pengguna tidak boleh dihapus. Nonaktifkan akun agar riwayatnya tetap utuh.'
        USING ERRCODE = 'restrict_violation';
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pengguna_tolak_hapus
    BEFORE DELETE ON pengguna
    FOR EACH ROW EXECUTE FUNCTION pengguna_tolak_hapus()
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE pengguna`.execute(db);
  await sql`DROP FUNCTION pengguna_tolak_hapus()`.execute(db);
  await sql`DROP FUNCTION pengguna_normalkan_nomor_hp()`.execute(db);
  await sql`DROP FUNCTION normalisasi_nomor_hp(TEXT)`.execute(db);
}
