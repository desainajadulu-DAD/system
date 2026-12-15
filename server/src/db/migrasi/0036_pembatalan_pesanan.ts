import { sql, type Kysely } from "kysely";

/**
 * Pembatalan pesanan dengan persetujuan Owner (TASK-043a; F-038; PSN-07; U13; keputusan N65).
 *
 * - Satu baris per pengajuan pembatalan. Isi pengajuan (alasan, biaya yang sudah keluar, ringkasan dana dan pekerjaan
 *   saat diajukan) adalah salinan dan tidak bisa diubah.
 * - `dasar` menjelaskan mengapa pembatalan boleh berjalan: `PERSETUJUAN` (permintaan `PEMBATALAN_REFUND` dengan rujukan
 *   `PEMBATALAN` ke baris ini), `OWNER` (Owner sendiri yang membatalkan; tercatat di jejak audit, keputusan N29), atau
 *   `PENAWARAN_BERAKHIR` (penawaran ditolak atau kedaluwarsa, tanpa persetujuan Owner; PRD 5.2).
 * - Status dibaca dari persetujuannya dan dari `dijalankan_pada`; pembatalan hanya dijalankan sekali dan, untuk dasar
 *   `PERSETUJUAN`, hanya setelah persetujuannya `DISETUJUI`. Satu pesanan paling banyak dibatalkan sekali.
 * - DP tidak dikembalikan (keputusan G2): pembatalan tidak pernah membuat refund. Kelebihan di atas DP mengikuti alur
 *   refund TASK-038.
 */

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE pembatalan_pesanan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      dasar TEXT NOT NULL CONSTRAINT pembatalan_dasar_valid CHECK (dasar IN ('PERSETUJUAN', 'OWNER', 'PENAWARAN_BERAKHIR')),
      persetujuan_id UUID REFERENCES persetujuan (id) ON DELETE RESTRICT,
      alasan TEXT NOT NULL CONSTRAINT pembatalan_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 5 AND 500),
      biaya_keluar_rp BIGINT CONSTRAINT pembatalan_biaya_tidak_negatif CHECK (biaya_keluar_rp >= 0),
      catatan_biaya TEXT CONSTRAINT pembatalan_catatan_valid CHECK (catatan_biaya = btrim(catatan_biaya) AND char_length(catatan_biaya) BETWEEN 1 AND 500),
      ringkasan JSONB NOT NULL CONSTRAINT pembatalan_ringkasan_objek CHECK (jsonb_typeof(ringkasan) = 'object'),
      diajukan_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diajukan_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dijalankan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dijalankan_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pembatalan_versi_positif CHECK (versi >= 1),
      CONSTRAINT pembatalan_persetujuan_unik UNIQUE (persetujuan_id),
      CONSTRAINT pembatalan_dasar_persetujuan CHECK ((dasar = 'PERSETUJUAN') = (persetujuan_id IS NOT NULL)),
      CONSTRAINT pembatalan_jalan_lengkap CHECK ((dijalankan_oleh IS NULL) = (dijalankan_pada IS NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX pembatalan_pesanan_idx ON pembatalan_pesanan (pesanan_id)`.execute(db);
  await sql`CREATE UNIQUE INDEX pembatalan_sekali_per_pesanan ON pembatalan_pesanan (pesanan_id) WHERE dijalankan_pada IS NOT NULL`.execute(db);
  await sql`CREATE INDEX pembatalan_diajukan_oleh_idx ON pembatalan_pesanan (diajukan_oleh)`.execute(db);
  await sql`CREATE INDEX pembatalan_dijalankan_oleh_idx ON pembatalan_pesanan (dijalankan_oleh) WHERE dijalankan_oleh IS NOT NULL`.execute(db);

  await sql`
    CREATE FUNCTION jaga_pembatalan_pesanan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Data pembatalan pesanan tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF TG_OP = 'INSERT' THEN
        IF NEW.dasar = 'PERSETUJUAN' AND NOT EXISTS (
          SELECT 1 FROM persetujuan a
          WHERE a.id = NEW.persetujuan_id AND a.jenis = 'PEMBATALAN_REFUND' AND a.rujukan_jenis = 'PEMBATALAN' AND a.rujukan_id = NEW.id
        ) THEN
          RAISE EXCEPTION 'Pembatalan wajib punya permintaan persetujuan untuk dirinya sendiri.' USING ERRCODE = 'restrict_violation';
        END IF;
      ELSE
        IF (NEW.id, NEW.pesanan_id, NEW.dasar, NEW.persetujuan_id, NEW.alasan, NEW.biaya_keluar_rp, NEW.catatan_biaya, NEW.ringkasan,
            NEW.diajukan_oleh, NEW.diajukan_pada, NEW.dibuat_pada)
           IS DISTINCT FROM (OLD.id, OLD.pesanan_id, OLD.dasar, OLD.persetujuan_id, OLD.alasan, OLD.biaya_keluar_rp, OLD.catatan_biaya,
            OLD.ringkasan, OLD.diajukan_oleh, OLD.diajukan_pada, OLD.dibuat_pada) THEN
          RAISE EXCEPTION 'Data pengajuan pembatalan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.dijalankan_pada IS NOT NULL AND (NEW.dijalankan_oleh, NEW.dijalankan_pada) IS DISTINCT FROM (OLD.dijalankan_oleh, OLD.dijalankan_pada) THEN
          RAISE EXCEPTION 'Pembatalan yang sudah dijalankan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
        END IF;
      END IF;
      IF NEW.dijalankan_pada IS NOT NULL AND NEW.dasar = 'PERSETUJUAN'
         AND NOT EXISTS (SELECT 1 FROM persetujuan a WHERE a.id = NEW.persetujuan_id AND a.status = 'DISETUJUI') THEN
        RAISE EXCEPTION 'Pembatalan hanya boleh dijalankan setelah Owner menyetujui.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pembatalan_pesanan_jaga BEFORE INSERT OR UPDATE OR DELETE ON pembatalan_pesanan
    FOR EACH ROW EXECUTE FUNCTION jaga_pembatalan_pesanan()
  `.execute(db);
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON pembatalan_pesanan FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

/** Mundur hanya untuk pengembangan dan CI. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE pembatalan_pesanan`.execute(db);
  await sql`DROP FUNCTION jaga_pembatalan_pesanan()`.execute(db);
}
