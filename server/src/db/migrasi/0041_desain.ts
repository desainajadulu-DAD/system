import { sql, type Kysely } from "kysely";

/**
 * Desain berversi dan jatah revisi (TASK-051; F-051; DSN-02 sampai DSN-05; keputusan N71).
 *
 * - `pekerjaan_desain`: satu per pekerjaan (Cetak atau Proyek), dibuat di transaksi yang sama dengan tindakan pesanan
 *   `MULAI_DESAIN`. Status `DIKERJAKAN`, `MENUNGGU_PERSETUJUAN`, `REVISI_DIMINTA`, `DISETUJUI` (Jalur Cetak, menunggu
 *   cek siap cetak), `FINAL`. Cek siap cetak (DSN-05) disalin saat selesai dan hanya ada untuk Jalur Cetak yang final.
 * - `versi_desain`: draf bernomor 1..n per pekerjaan desain. Versi yang sudah diputuskan pelanggan terkunci.
 * - `berkas_versi_desain`: berkas draf (isinya di `berkas`, jenis baru `DRAF_DESAIN`), append-only.
 * - `keputusan_desain`: keputusan pelanggan di tautan (Setuju atau Minta revisi) beserta waktu, IP, dan perangkat
 *   (DSN-04), append-only; satu keputusan per versi.
 * - `tautan_pelanggan` mendapat jenis `DESAIN` yang menunjuk pesanan; satu tautan desain aktif per pesanan.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK', 'DRAF_DESAIN'))
  `.execute(db);

  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_jenis_valid CHECK (jenis IN ('PENAWARAN', 'UNGGAH_BERKAS', 'DESAIN'))
  `.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_objek_sesuai`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_objek_sesuai CHECK (
      (jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL) AND (jenis IN ('UNGGAH_BERKAS', 'DESAIN')) = (pesanan_id IS NOT NULL)
    )
  `.execute(db);
  await sql`
    CREATE UNIQUE INDEX tautan_pelanggan_satu_desain_pesanan ON tautan_pelanggan (pesanan_id)
    WHERE dicabut_pada IS NULL AND jenis = 'DESAIN'
  `.execute(db);

  await sql`
    CREATE TABLE pekerjaan_desain (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      pekerjaan_id UUID NOT NULL REFERENCES pekerjaan (id) ON DELETE RESTRICT CONSTRAINT pekerjaan_desain_satu_per_pekerjaan UNIQUE,
      jalur TEXT NOT NULL CONSTRAINT pekerjaan_desain_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      status TEXT NOT NULL DEFAULT 'DIKERJAKAN' CONSTRAINT pekerjaan_desain_status_valid
        CHECK (status IN ('DIKERJAKAN', 'MENUNGGU_PERSETUJUAN', 'REVISI_DIMINTA', 'DISETUJUI', 'FINAL')),
      desainer_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      -- Butir cek siap cetak yang dicentang saat file final ditandai siap cetak (DSN-05).
      cek_siap_cetak JSONB CONSTRAINT pekerjaan_desain_cek_daftar
        CHECK (jsonb_typeof(cek_siap_cetak) = 'array' AND jsonb_array_length(cek_siap_cetak) >= 1),
      cek_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      cek_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pekerjaan_desain_versi_positif CHECK (versi >= 1),
      CONSTRAINT pekerjaan_desain_disetujui_cetak CHECK (status <> 'DISETUJUI' OR jalur = 'CETAK'),
      CONSTRAINT pekerjaan_desain_cek_sesuai CHECK (
        ((cek_siap_cetak IS NOT NULL) = (jalur = 'CETAK' AND status = 'FINAL'))
        AND ((cek_oleh IS NULL) = (cek_siap_cetak IS NULL))
        AND ((cek_pada IS NULL) = (cek_siap_cetak IS NULL))
      )
    )
  `.execute(db);
  await sql`CREATE INDEX pekerjaan_desain_pesanan_idx ON pekerjaan_desain (pesanan_id)`.execute(db);
  await sql`CREATE INDEX pekerjaan_desain_antrean_idx ON pekerjaan_desain (status)`.execute(db);
  await sql`CREATE INDEX pekerjaan_desain_desainer_idx ON pekerjaan_desain (desainer_id)`.execute(db);
  await sql`CREATE INDEX pekerjaan_desain_cek_oleh_idx ON pekerjaan_desain (cek_oleh)`.execute(db);
  await sql`CREATE INDEX pekerjaan_desain_dibuat_oleh_idx ON pekerjaan_desain (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX pekerjaan_desain_diubah_oleh_idx ON pekerjaan_desain (diubah_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION pekerjaan_desain_jaga() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pekerjaan desain tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.pesanan_id IS DISTINCT FROM OLD.pesanan_id OR NEW.pekerjaan_id IS DISTINCT FROM OLD.pekerjaan_id
        OR NEW.jalur IS DISTINCT FROM OLD.jalur OR NEW.dibuat_pada IS DISTINCT FROM OLD.dibuat_pada
        OR NEW.dibuat_oleh IS DISTINCT FROM OLD.dibuat_oleh THEN
        RAISE EXCEPTION 'Rujukan pekerjaan desain tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'FINAL' THEN
        RAISE EXCEPTION 'Desain yang sudah final tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pekerjaan_desain_jaga BEFORE UPDATE OR DELETE ON pekerjaan_desain
    FOR EACH ROW EXECUTE FUNCTION pekerjaan_desain_jaga()
  `.execute(db);

  await sql`
    CREATE TABLE versi_desain (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      desain_id UUID NOT NULL REFERENCES pekerjaan_desain (id) ON DELETE RESTRICT,
      nomor INTEGER NOT NULL CONSTRAINT versi_desain_nomor_positif CHECK (nomor >= 1),
      status TEXT NOT NULL DEFAULT 'DRAF'
        CONSTRAINT versi_desain_status_valid CHECK (status IN ('DRAF', 'MENUNGGU_PERSETUJUAN', 'REVISI_DIMINTA', 'DISETUJUI')),
      catatan_desainer TEXT CONSTRAINT versi_desain_catatan_valid
        CHECK (catatan_desainer = btrim(catatan_desainer) AND char_length(catatan_desainer) BETWEEN 1 AND 500),
      jumlah_berkas_direncanakan INTEGER NOT NULL
        CONSTRAINT versi_desain_jumlah_berkas_valid CHECK (jumlah_berkas_direncanakan BETWEEN 1 AND 10),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dikirim_pada TIMESTAMPTZ,
      diputuskan_pada TIMESTAMPTZ,
      CONSTRAINT versi_desain_nomor_unik UNIQUE (desain_id, nomor),
      CONSTRAINT versi_desain_kirim_sesuai CHECK ((status = 'DRAF') = (dikirim_pada IS NULL)),
      CONSTRAINT versi_desain_putus_sesuai CHECK ((status IN ('REVISI_DIMINTA', 'DISETUJUI')) = (diputuskan_pada IS NOT NULL)),
      CONSTRAINT versi_desain_waktu_urut CHECK (diputuskan_pada IS NULL OR diputuskan_pada >= dikirim_pada)
    )
  `.execute(db);
  await sql`CREATE INDEX versi_desain_dibuat_oleh_idx ON versi_desain (dibuat_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION versi_desain_jaga() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Versi desain tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.desain_id IS DISTINCT FROM OLD.desain_id OR NEW.nomor IS DISTINCT FROM OLD.nomor
        OR NEW.dibuat_pada IS DISTINCT FROM OLD.dibuat_pada OR NEW.dibuat_oleh IS DISTINCT FROM OLD.dibuat_oleh THEN
        RAISE EXCEPTION 'Rujukan versi desain tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status IN ('REVISI_DIMINTA', 'DISETUJUI') THEN
        RAISE EXCEPTION 'Versi desain yang sudah diputuskan pelanggan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'MENUNGGU_PERSETUJUAN' AND (NEW.catatan_desainer IS DISTINCT FROM OLD.catatan_desainer
        OR NEW.jumlah_berkas_direncanakan IS DISTINCT FROM OLD.jumlah_berkas_direncanakan
        OR NEW.dikirim_pada IS DISTINCT FROM OLD.dikirim_pada) THEN
        RAISE EXCEPTION 'Versi desain yang sudah dikirim tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER versi_desain_jaga BEFORE UPDATE OR DELETE ON versi_desain
    FOR EACH ROW EXECUTE FUNCTION versi_desain_jaga()
  `.execute(db);

  await sql`
    CREATE TABLE berkas_versi_desain (
      versi_id UUID NOT NULL REFERENCES versi_desain (id) ON DELETE RESTRICT,
      berkas_id UUID NOT NULL REFERENCES berkas (id) ON DELETE RESTRICT CONSTRAINT berkas_versi_desain_berkas_unik UNIQUE,
      urutan INTEGER NOT NULL CONSTRAINT berkas_versi_desain_urutan_valid CHECK (urutan BETWEEN 1 AND 10),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      PRIMARY KEY (versi_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX berkas_versi_desain_dibuat_oleh_idx ON berkas_versi_desain (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE keputusan_desain (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      versi_id UUID NOT NULL REFERENCES versi_desain (id) ON DELETE RESTRICT CONSTRAINT keputusan_desain_satu_per_versi UNIQUE,
      keputusan TEXT NOT NULL CONSTRAINT keputusan_desain_keputusan_valid CHECK (keputusan IN ('SETUJU', 'REVISI')),
      catatan TEXT CONSTRAINT keputusan_desain_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 1000),
      tautan_id UUID NOT NULL REFERENCES tautan_pelanggan (id) ON DELETE RESTRICT,
      alamat_ip TEXT NOT NULL CONSTRAINT keputusan_desain_ip_valid CHECK (char_length(alamat_ip) BETWEEN 1 AND 64),
      perangkat TEXT CONSTRAINT keputusan_desain_perangkat_valid CHECK (char_length(perangkat) <= 300),
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT keputusan_desain_revisi_bercatatan CHECK (keputusan <> 'REVISI' OR char_length(catatan) >= 5)
    )
  `.execute(db);
  await sql`CREATE INDEX keputusan_desain_tautan_idx ON keputusan_desain (tautan_id)`.execute(db);

  for (const tabel of ["berkas_versi_desain", "keputusan_desain"]) {
    await sql`
      CREATE TRIGGER ${sql.id(`${tabel}_kunci`)} BEFORE UPDATE OR DELETE ON ${sql.table(tabel)}
      FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
    `.execute(db);
    await sql`REVOKE UPDATE, DELETE, TRUNCATE ON ${sql.table(tabel)} FROM PUBLIC`.execute(db);
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE keputusan_desain`.execute(db);
  await sql`DROP TABLE berkas_versi_desain`.execute(db);
  await sql`DROP TABLE versi_desain`.execute(db);
  await sql`DROP TABLE pekerjaan_desain`.execute(db);
  await sql`DROP FUNCTION versi_desain_jaga()`.execute(db);
  await sql`DROP FUNCTION pekerjaan_desain_jaga()`.execute(db);
  // Draf desain dan tautan desain sudah tidak punya pemilik; untuk mundur di pengembangan dan CI pemicunya dimatikan sebentar.
  await sql`ALTER TABLE berkas DISABLE TRIGGER berkas_kunci`.execute(db);
  await sql`DELETE FROM berkas WHERE jenis = 'DRAF_DESAIN'`.execute(db);
  await sql`ALTER TABLE berkas ENABLE TRIGGER berkas_kunci`.execute(db);
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK'))`.execute(db);
  await sql`DROP INDEX tautan_pelanggan_satu_desain_pesanan`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DISABLE TRIGGER tautan_pelanggan_jaga`.execute(db);
  await sql`DELETE FROM tautan_pelanggan WHERE jenis = 'DESAIN'`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan ENABLE TRIGGER tautan_pelanggan_jaga`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_objek_sesuai`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_objek_sesuai CHECK (
      (jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL) AND (jenis = 'UNGGAH_BERKAS') = (pesanan_id IS NOT NULL)
    )
  `.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_jenis_valid CHECK (jenis IN ('PENAWARAN', 'UNGGAH_BERKAS'))
  `.execute(db);
}
