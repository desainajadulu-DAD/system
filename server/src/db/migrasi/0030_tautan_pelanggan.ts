import { sql, type Kysely } from "kysely";

/**
 * Tautan pelanggan dan keputusan penawaran (TASK-033; TTS-01, TTS-04, TTS-06).
 *
 * - `tautan_pelanggan`: kode acak 128 bit yang dikirim ke pelanggan. Yang disimpan hanya **hash SHA-256** untuk
 *   mencari tautan, ditambah salinan terenkripsi AES-256-GCM (kunci server `KUNCI_TAUTAN_PELANGGAN`) agar staf
 *   bisa menyalin tautannya lagi. Tanpa kunci server, salinan terenkripsi kosong dan staf membuat tautan baru.
 *   Satu penawaran punya paling banyak satu tautan aktif; tautan bisa dicabut dan dibuat ulang.
 *   Tautan menunjuk kepala penawaran, jadi pelanggan selalu melihat versi terkirim terbaru.
 * - `keputusan_penawaran`: setuju atau tolak dari pelanggan per versi, append-only, menyimpan waktu, IP, dan
 *   perangkat. Satu versi hanya bisa diputuskan sekali.
 * - Kolom `versi_penawaran.kode_tautan` (TASK-031, teks polos) diganti tabel ini; kode lama dipindah sebagai hash.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE tautan_pelanggan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      jenis TEXT NOT NULL CONSTRAINT tautan_pelanggan_jenis_valid CHECK (jenis IN ('PENAWARAN')),
      penawaran_id UUID REFERENCES penawaran (id) ON DELETE RESTRICT,
      kode_hash BYTEA NOT NULL CONSTRAINT tautan_pelanggan_kode_hash_panjang CHECK (octet_length(kode_hash) = 32),
      kode_terenkripsi BYTEA CONSTRAINT tautan_pelanggan_kode_terenkripsi_panjang CHECK (octet_length(kode_terenkripsi) > 28),
      dicabut_pada TIMESTAMPTZ,
      dicabut_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      alasan_cabut TEXT CONSTRAINT tautan_pelanggan_alasan_cabut_valid CHECK (char_length(alasan_cabut) BETWEEN 1 AND 300),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT tautan_pelanggan_versi_positif CHECK (versi >= 1),
      CONSTRAINT tautan_pelanggan_kode_hash_unik UNIQUE (kode_hash),
      CONSTRAINT tautan_pelanggan_objek_sesuai CHECK ((jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL)),
      CONSTRAINT tautan_pelanggan_cabut_lengkap CHECK ((dicabut_pada IS NULL) = (alasan_cabut IS NULL))
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX tautan_pelanggan_satu_aktif ON tautan_pelanggan (penawaran_id) WHERE dicabut_pada IS NULL`.execute(db);
  await sql`CREATE INDEX tautan_pelanggan_penawaran_idx ON tautan_pelanggan (penawaran_id)`.execute(db);
  await sql`CREATE INDEX tautan_pelanggan_dicabut_oleh_idx ON tautan_pelanggan (dicabut_oleh)`.execute(db);
  await sql`CREATE INDEX tautan_pelanggan_dibuat_oleh_idx ON tautan_pelanggan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX tautan_pelanggan_diubah_oleh_idx ON tautan_pelanggan (diubah_oleh)`.execute(db);
  // Tautan tidak dihapus; mencabut hanya mengisi kolom cabut sekali.
  await sql`
    CREATE FUNCTION jaga_tautan_pelanggan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Tautan pelanggan tidak boleh dihapus. Cabut tautannya.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.dicabut_pada IS NOT NULL OR
        (to_jsonb(OLD) - ARRAY['dicabut_pada', 'dicabut_oleh', 'alasan_cabut', 'diubah_pada', 'diubah_oleh', 'versi'])
        IS DISTINCT FROM (to_jsonb(NEW) - ARRAY['dicabut_pada', 'dicabut_oleh', 'alasan_cabut', 'diubah_pada', 'diubah_oleh', 'versi'])
      THEN
        RAISE EXCEPTION 'Tautan pelanggan hanya bisa dicabut.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER tautan_pelanggan_jaga BEFORE UPDATE OR DELETE ON tautan_pelanggan
    FOR EACH ROW EXECUTE FUNCTION jaga_tautan_pelanggan()
  `.execute(db);
  await sql`REVOKE DELETE, TRUNCATE ON tautan_pelanggan FROM PUBLIC`.execute(db);

  await sql`
    CREATE TABLE keputusan_penawaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      versi_penawaran_id UUID NOT NULL REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      tautan_id UUID NOT NULL REFERENCES tautan_pelanggan (id) ON DELETE RESTRICT,
      keputusan TEXT NOT NULL CONSTRAINT keputusan_penawaran_keputusan_valid CHECK (keputusan IN ('SETUJU', 'TOLAK')),
      alasan TEXT CONSTRAINT keputusan_penawaran_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 5 AND 500),
      alamat_ip TEXT NOT NULL CONSTRAINT keputusan_penawaran_ip_valid CHECK (char_length(alamat_ip) BETWEEN 1 AND 64),
      perangkat TEXT CONSTRAINT keputusan_penawaran_perangkat_valid CHECK (char_length(perangkat) <= 300),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT keputusan_penawaran_satu_per_versi UNIQUE (versi_penawaran_id),
      CONSTRAINT keputusan_penawaran_alasan_tolak CHECK ((keputusan = 'TOLAK') = (alasan IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX keputusan_penawaran_tautan_idx ON keputusan_penawaran (tautan_id)`.execute(db);
  await sql`
    CREATE TRIGGER keputusan_penawaran_kunci BEFORE UPDATE OR DELETE ON keputusan_penawaran
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`REVOKE UPDATE, DELETE, TRUNCATE ON keputusan_penawaran FROM PUBLIC`.execute(db);

  // Pindahkan kode lama (TASK-031) sebagai hash, lalu hapus kolom teks polosnya.
  await sql`
    INSERT INTO tautan_pelanggan (jenis, penawaran_id, kode_hash, dibuat_pada, dibuat_oleh, diubah_oleh)
    SELECT DISTINCT ON (v.penawaran_id) 'PENAWARAN', v.penawaran_id, sha256(convert_to(v.kode_tautan, 'UTF8')),
           v.terkirim_pada, v.terkirim_oleh, v.terkirim_oleh
    FROM versi_penawaran v
    WHERE v.kode_tautan IS NOT NULL
    ORDER BY v.penawaran_id, v.nomor_versi DESC
  `.execute(db);
  await sql`ALTER TABLE versi_penawaran DROP CONSTRAINT versi_penawaran_terkirim_lengkap`.execute(db);
  await sql`ALTER TABLE versi_penawaran DROP COLUMN kode_tautan`.execute(db);
  await sql`
    ALTER TABLE versi_penawaran ADD CONSTRAINT versi_penawaran_terkirim_lengkap CHECK (
      (status = 'DRAF' AND terkirim_pada IS NULL AND terkirim_oleh IS NULL)
      OR (status <> 'DRAF' AND terkirim_pada IS NOT NULL AND terkirim_oleh IS NOT NULL AND berlaku_sampai IS NOT NULL)
    )
  `.execute(db);
}

/** Hanya untuk pengembangan dan CI: kode baru dibuat acak untuk versi yang sudah terkirim. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE versi_penawaran DROP CONSTRAINT versi_penawaran_terkirim_lengkap`.execute(db);
  await sql`ALTER TABLE versi_penawaran DISABLE TRIGGER versi_penawaran_jaga`.execute(db);
  await sql`
    ALTER TABLE versi_penawaran ADD COLUMN kode_tautan TEXT
      CONSTRAINT versi_penawaran_kode_tautan_format CHECK (kode_tautan ~ '^[A-Za-z0-9_-]{16,64}$')
      CONSTRAINT versi_penawaran_kode_tautan_unik UNIQUE
  `.execute(db);
  await sql`UPDATE versi_penawaran SET kode_tautan = md5(id::text || random()::text) WHERE status <> 'DRAF'`.execute(db);
  await sql`ALTER TABLE versi_penawaran ENABLE TRIGGER versi_penawaran_jaga`.execute(db);
  await sql`
    ALTER TABLE versi_penawaran ADD CONSTRAINT versi_penawaran_terkirim_lengkap CHECK (
      (status = 'DRAF' AND kode_tautan IS NULL AND terkirim_pada IS NULL AND terkirim_oleh IS NULL)
      OR (status <> 'DRAF' AND kode_tautan IS NOT NULL AND terkirim_pada IS NOT NULL AND terkirim_oleh IS NOT NULL
          AND berlaku_sampai IS NOT NULL)
    )
  `.execute(db);
  await sql`DROP TABLE keputusan_penawaran`.execute(db);
  await sql`DROP TABLE tautan_pelanggan`.execute(db);
  await sql`DROP FUNCTION jaga_tautan_pelanggan()`.execute(db);
}
