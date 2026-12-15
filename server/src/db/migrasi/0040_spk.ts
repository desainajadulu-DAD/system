import { sql, type Kysely } from "kysely";

/**
 * SPK dan antrean produksi (TASK-052; F-052; SPK-01 sampai SPK-04, SPK-06; keputusan N69).
 *
 * - `spk`: satu SPK per pekerjaan (Cetak atau Proyek). Terbit otomatis di transaksi yang sama dengan tindakan pesanan
 *   `MULAI_PRODUKSI`, yang sudah ditolak bila DP belum terverifikasi (SPK-01, U06). Nomor `SPK-tahun-urut` dari
 *   `penghitung_dokumen`. Spesifikasi final, tenggat, dan lokasi disalin saat terbit (SPK-02) dan terkunci trigger.
 * - `penanggung_jawab_spk`: satu atau lebih pengguna (Bima untuk cetak, Heru dan tim untuk proyek).
 * - `tahap_spk`: tahap kerja berurutan; status dan waktu konsisten dijaga CHECK.
 * - `log_produksi`: catatan append-only (mulai dan selesai tahap, kendala, permintaan klarifikasi, jawaban).
 *   Satu permintaan klarifikasi dijawab paling banyak sekali (indeks unik parsial pada `merujuk_id`).
 * - `foto_progres`: foto kerja yang isinya disimpan di `berkas` (jenis baru `FOTO_PROGRES_SPK`), append-only.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK'))`.execute(db);
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_pemilik_sesuai`.execute(db);
  await sql`ALTER TABLE berkas ADD CONSTRAINT berkas_pemilik_sesuai CHECK (pesanan_id IS NOT NULL)`.execute(db);

  await sql`
    CREATE TABLE spk (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT spk_nomor_unik UNIQUE CONSTRAINT spk_nomor_format CHECK (nomor ~ '^SPK-[0-9]{4}-[0-9]{4,}$'),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      pekerjaan_id UUID NOT NULL REFERENCES pekerjaan (id) ON DELETE RESTRICT CONSTRAINT spk_satu_per_pekerjaan UNIQUE,
      jalur TEXT NOT NULL CONSTRAINT spk_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      status TEXT NOT NULL DEFAULT 'SIAP_DIKERJAKAN'
        CONSTRAINT spk_status_valid CHECK (status IN ('SIAP_DIKERJAKAN', 'DIKERJAKAN', 'TERTAHAN', 'SELESAI')),
      -- Status sebelum tertahan, untuk dikembalikan saat klarifikasi dijawab (SPK-06).
      status_sebelum_tertahan TEXT CONSTRAINT spk_status_sebelum_valid CHECK (status_sebelum_tertahan IN ('SIAP_DIKERJAKAN', 'DIKERJAKAN')),
      spesifikasi JSONB NOT NULL
        CONSTRAINT spk_spesifikasi_daftar CHECK (jsonb_typeof(spesifikasi) = 'array' AND jsonb_array_length(spesifikasi) >= 1),
      catatan TEXT CONSTRAINT spk_catatan_valid CHECK (char_length(catatan) BETWEEN 1 AND 2000),
      tenggat DATE,
      lokasi JSONB CONSTRAINT spk_lokasi_objek CHECK (jsonb_typeof(lokasi) = 'object'),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT spk_versi_positif CHECK (versi >= 1),
      CONSTRAINT spk_tertahan_sesuai CHECK ((status = 'TERTAHAN') = (status_sebelum_tertahan IS NOT NULL)),
      CONSTRAINT spk_lokasi_proyek CHECK (jalur = 'PROYEK' OR lokasi IS NULL)
    )
  `.execute(db);
  await sql`CREATE INDEX spk_pesanan_idx ON spk (pesanan_id)`.execute(db);
  await sql`CREATE INDEX spk_antrean_idx ON spk (jalur, status, tenggat)`.execute(db);
  await sql`CREATE INDEX spk_dibuat_oleh_idx ON spk (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX spk_diubah_oleh_idx ON spk (diubah_oleh)`.execute(db);
  // Salinan saat terbit tidak boleh berubah (SPK-02); SPK tidak dihapus.
  await sql`
    CREATE FUNCTION spk_jaga() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'SPK tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.nomor IS DISTINCT FROM OLD.nomor OR NEW.pesanan_id IS DISTINCT FROM OLD.pesanan_id
        OR NEW.pekerjaan_id IS DISTINCT FROM OLD.pekerjaan_id OR NEW.jalur IS DISTINCT FROM OLD.jalur
        OR NEW.spesifikasi IS DISTINCT FROM OLD.spesifikasi OR NEW.lokasi IS DISTINCT FROM OLD.lokasi
        OR NEW.dibuat_pada IS DISTINCT FROM OLD.dibuat_pada OR NEW.dibuat_oleh IS DISTINCT FROM OLD.dibuat_oleh THEN
        RAISE EXCEPTION 'Salinan SPK saat terbit tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'SELESAI' THEN
        RAISE EXCEPTION 'SPK yang sudah selesai tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`CREATE TRIGGER spk_jaga BEFORE UPDATE OR DELETE ON spk FOR EACH ROW EXECUTE FUNCTION spk_jaga()`.execute(db);

  await sql`
    CREATE TABLE penanggung_jawab_spk (
      spk_id UUID NOT NULL REFERENCES spk (id) ON DELETE RESTRICT,
      pengguna_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT penanggung_jawab_spk_urutan_positif CHECK (urutan >= 1),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      PRIMARY KEY (spk_id, pengguna_id),
      CONSTRAINT penanggung_jawab_spk_urutan_unik UNIQUE (spk_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX penanggung_jawab_spk_pengguna_idx ON penanggung_jawab_spk (pengguna_id)`.execute(db);
  await sql`CREATE INDEX penanggung_jawab_spk_dibuat_oleh_idx ON penanggung_jawab_spk (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE tahap_spk (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      spk_id UUID NOT NULL REFERENCES spk (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT tahap_spk_urutan_positif CHECK (urutan >= 1),
      nama TEXT NOT NULL CONSTRAINT tahap_spk_nama_valid CHECK (char_length(nama) BETWEEN 1 AND 100),
      status TEXT NOT NULL DEFAULT 'BELUM' CONSTRAINT tahap_spk_status_valid CHECK (status IN ('BELUM', 'DIKERJAKAN', 'SELESAI')),
      mulai_pada TIMESTAMPTZ,
      selesai_pada TIMESTAMPTZ,
      oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT tahap_spk_urutan_unik UNIQUE (spk_id, urutan),
      CONSTRAINT tahap_spk_mulai_sesuai CHECK ((status = 'BELUM') = (mulai_pada IS NULL)),
      CONSTRAINT tahap_spk_selesai_sesuai CHECK ((status = 'SELESAI') = (selesai_pada IS NOT NULL)),
      CONSTRAINT tahap_spk_oleh_sesuai CHECK ((status = 'BELUM') = (oleh IS NULL)),
      CONSTRAINT tahap_spk_waktu_urut CHECK (selesai_pada IS NULL OR selesai_pada >= mulai_pada)
    )
  `.execute(db);
  await sql`CREATE INDEX tahap_spk_oleh_idx ON tahap_spk (oleh)`.execute(db);

  await sql`
    CREATE TABLE log_produksi (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      spk_id UUID NOT NULL REFERENCES spk (id) ON DELETE RESTRICT,
      jenis TEXT NOT NULL
        CONSTRAINT log_produksi_jenis_valid CHECK (jenis IN ('TAHAP_MULAI', 'TAHAP_SELESAI', 'KENDALA', 'KLARIFIKASI', 'JAWABAN')),
      tahap_id UUID REFERENCES tahap_spk (id) ON DELETE RESTRICT,
      catatan TEXT CONSTRAINT log_produksi_catatan_valid CHECK (char_length(catatan) BETWEEN 5 AND 500),
      merujuk_id UUID REFERENCES log_produksi (id) ON DELETE RESTRICT,
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT log_produksi_tahap_sesuai CHECK ((jenis IN ('TAHAP_MULAI', 'TAHAP_SELESAI')) = (tahap_id IS NOT NULL)),
      CONSTRAINT log_produksi_catatan_sesuai CHECK ((jenis IN ('KENDALA', 'KLARIFIKASI', 'JAWABAN')) = (catatan IS NOT NULL)),
      CONSTRAINT log_produksi_rujukan_sesuai CHECK ((jenis = 'JAWABAN') = (merujuk_id IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX log_produksi_spk_idx ON log_produksi (spk_id, pada)`.execute(db);
  await sql`CREATE INDEX log_produksi_tahap_idx ON log_produksi (tahap_id)`.execute(db);
  await sql`CREATE INDEX log_produksi_oleh_idx ON log_produksi (oleh)`.execute(db);
  await sql`CREATE UNIQUE INDEX log_produksi_jawaban_sekali ON log_produksi (merujuk_id) WHERE jenis = 'JAWABAN'`.execute(db);

  await sql`
    CREATE TABLE foto_progres (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      spk_id UUID NOT NULL REFERENCES spk (id) ON DELETE RESTRICT,
      berkas_id UUID NOT NULL REFERENCES berkas (id) ON DELETE RESTRICT CONSTRAINT foto_progres_berkas_unik UNIQUE,
      tahap_id UUID REFERENCES tahap_spk (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT
    )
  `.execute(db);
  await sql`CREATE INDEX foto_progres_spk_idx ON foto_progres (spk_id, dibuat_pada)`.execute(db);
  await sql`CREATE INDEX foto_progres_tahap_idx ON foto_progres (tahap_id)`.execute(db);
  await sql`CREATE INDEX foto_progres_dibuat_oleh_idx ON foto_progres (dibuat_oleh)`.execute(db);

  for (const tabel of ["penanggung_jawab_spk", "log_produksi", "foto_progres"]) {
    await sql`
      CREATE TRIGGER ${sql.id(`${tabel}_kunci`)} BEFORE UPDATE OR DELETE ON ${sql.table(tabel)}
      FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
    `.execute(db);
    await sql`REVOKE UPDATE, DELETE, TRUNCATE ON ${sql.table(tabel)} FROM PUBLIC`.execute(db);
  }
  await sql`
    CREATE TRIGGER tahap_spk_tolak_hapus BEFORE DELETE ON tahap_spk
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE foto_progres`.execute(db);
  await sql`DROP TABLE log_produksi`.execute(db);
  await sql`DROP TABLE tahap_spk`.execute(db);
  await sql`DROP TABLE penanggung_jawab_spk`.execute(db);
  await sql`DROP TABLE spk`.execute(db);
  await sql`DROP FUNCTION spk_jaga()`.execute(db);
  // Foto progres sudah tidak punya pemilik; untuk mundur di pengembangan dan CI pemicunya dimatikan sebentar.
  await sql`ALTER TABLE berkas DISABLE TRIGGER berkas_kunci`.execute(db);
  await sql`DELETE FROM berkas WHERE jenis = 'FOTO_PROGRES_SPK'`.execute(db);
  await sql`ALTER TABLE berkas ENABLE TRIGGER berkas_kunci`.execute(db);
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_pemilik_sesuai`.execute(db);
  await sql`ALTER TABLE berkas ADD CONSTRAINT berkas_pemilik_sesuai CHECK ((jenis = 'FILE_PELANGGAN') = (pesanan_id IS NOT NULL))`.execute(db);
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN'))`.execute(db);
}
