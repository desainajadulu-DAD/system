import { sql, type Kysely } from "kysely";

/**
 * Tabel `perangkat` dan `sesi` (TASK-010; AKS-02, AKS-04; PRD 6.2 dan 8.2).
 *
 * - Token sesi tidak pernah disimpan; hanya hash SHA-256 (32 byte) yang unik.
 * - Sesi berakhir dengan cara `KELUAR` (pengguna sendiri) atau `DICABUT` (Owner, blokir, atau nonaktif).
 *   Baris sesi tidak dihapus agar riwayat perangkat tetap ada.
 * - Memblokir atau menonaktifkan akun langsung mengakhiri semua sesi aktifnya di transaksi yang sama,
 *   dan sesi baru untuk akun yang tidak aktif ditolak. Dengan begitu aturan kontrak
 *   "akun diblokir atau nonaktif tidak boleh punya sesi aktif" dijaga basis data, bukan hanya server.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE perangkat (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      nama TEXT NOT NULL CONSTRAINT perangkat_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT perangkat_versi_positif CHECK (versi >= 1),
      CONSTRAINT perangkat_id_pengguna_unik UNIQUE (id, pengguna_id)
    )
  `.execute(db);
  await sql`CREATE INDEX perangkat_pengguna_idx ON perangkat (pengguna_id)`.execute(db);
  await sql`CREATE INDEX perangkat_dibuat_oleh_idx ON perangkat (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX perangkat_diubah_oleh_idx ON perangkat (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE sesi (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      perangkat_id UUID NOT NULL,
      token_hash BYTEA NOT NULL CONSTRAINT sesi_token_hash_panjang CHECK (octet_length(token_hash) = 32),
      kedaluwarsa_pada TIMESTAMPTZ NOT NULL,
      terakhir_dipakai_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diakhiri_pada TIMESTAMPTZ,
      cara_berakhir TEXT CONSTRAINT sesi_cara_berakhir_valid CHECK (cara_berakhir IN ('KELUAR', 'DICABUT')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT sesi_versi_positif CHECK (versi >= 1),
      CONSTRAINT sesi_token_hash_unik UNIQUE (token_hash),
      CONSTRAINT sesi_berakhir_lengkap CHECK ((diakhiri_pada IS NULL) = (cara_berakhir IS NULL)),
      CONSTRAINT sesi_kedaluwarsa_setelah_dibuat CHECK (kedaluwarsa_pada > dibuat_pada),
      CONSTRAINT sesi_perangkat_milik_pengguna FOREIGN KEY (perangkat_id, pengguna_id)
        REFERENCES perangkat (id, pengguna_id) ON DELETE RESTRICT
    )
  `.execute(db);
  await sql`CREATE INDEX sesi_pengguna_idx ON sesi (pengguna_id)`.execute(db);
  await sql`CREATE INDEX sesi_perangkat_idx ON sesi (perangkat_id, pengguna_id)`.execute(db);
  await sql`CREATE INDEX sesi_dibuat_oleh_idx ON sesi (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX sesi_diubah_oleh_idx ON sesi (diubah_oleh)`.execute(db);

  // Sesi baru hanya untuk akun aktif. `FOR SHARE` menunggu pemblokiran yang sedang berjalan selesai,
  // sehingga sesi tidak bisa lolos di sela pemblokiran dan pencabutan sesi.
  await sql`
    CREATE FUNCTION sesi_tolak_akun_tidak_aktif() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      status_akun TEXT;
    BEGIN
      SELECT status INTO status_akun FROM pengguna WHERE id = NEW.pengguna_id FOR SHARE;
      IF status_akun IS DISTINCT FROM 'AKTIF' THEN
        RAISE EXCEPTION 'Sesi baru ditolak karena akun tidak aktif.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER sesi_tolak_akun_tidak_aktif
    BEFORE INSERT ON sesi
    FOR EACH ROW EXECUTE FUNCTION sesi_tolak_akun_tidak_aktif()
  `.execute(db);

  await sql`
    CREATE FUNCTION pengguna_cabut_sesi_saat_tidak_aktif() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      UPDATE sesi
      SET diakhiri_pada = now(), cara_berakhir = 'DICABUT', diubah_pada = now(),
          diubah_oleh = NEW.diubah_oleh, versi = versi + 1
      WHERE pengguna_id = NEW.id AND diakhiri_pada IS NULL;
      RETURN NULL;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pengguna_cabut_sesi_saat_tidak_aktif
    AFTER UPDATE OF status ON pengguna
    FOR EACH ROW WHEN (NEW.status <> 'AKTIF' AND OLD.status = 'AKTIF')
    EXECUTE FUNCTION pengguna_cabut_sesi_saat_tidak_aktif()
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TRIGGER pengguna_cabut_sesi_saat_tidak_aktif ON pengguna`.execute(db);
  await sql`DROP FUNCTION pengguna_cabut_sesi_saat_tidak_aktif()`.execute(db);
  await sql`DROP TABLE sesi`.execute(db);
  await sql`DROP FUNCTION sesi_tolak_akun_tidak_aktif()`.execute(db);
  await sql`DROP TABLE perangkat`.execute(db);
}
