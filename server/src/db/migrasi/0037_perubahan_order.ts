import { sql, type Kysely, type RawBuilder } from "kysely";

/**
 * Permintaan perubahan order (TASK-043b; F-038; PSN-06; SOP 03 bagian 12; `docs/workflow-tim.md` 4.3; keputusan N67).
 *
 * - Satu baris per permintaan perubahan: dicatat, dinilai dampaknya (bahan, jadwal, pekerjaan berjalan), dibuatkan
 *   penawaran revisi, disetujui pelanggan lewat tautan, disetujui Owner (N67: semua perubahan order), lalu diterapkan.
 * - Selama belum diterapkan, produksi tetap memakai spesifikasi lama (N67). Spesifikasi baru berlaku hanya lewat
 *   penerapan: pesanan berpindah ke versi revisi dan salinan uangnya (total, biaya tambahan, diskon, syarat DP) ikut.
 * - Pemicu `jaga_pesanan` dan `jaga_pesanan_penawaran` kini mengizinkan perubahan rujukan versi dan salinan uang itu
 *   hanya bila ada perubahan order yang sudah diterapkan untuk versi baru tersebut; jalur dan penawaran tetap terkunci.
 * - Paling banyak satu perubahan terbuka per pesanan. Permintaan, pencatat, dan penilaian tidak bisa diubah; baris
 *   tidak bisa dihapus. Penerapan dan pembatalan hanya sekali dan saling meniadakan.
 */

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE perubahan_order (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT perubahan_order_nomor_format CHECK (nomor ~ '^PRB-[0-9]{4}-[0-9]{4,}$'),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      versi_asal_id UUID NOT NULL REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      permintaan TEXT NOT NULL
        CONSTRAINT perubahan_order_permintaan_valid CHECK (permintaan = btrim(permintaan) AND char_length(permintaan) BETWEEN 5 AND 1000),
      dampak_bahan TEXT CONSTRAINT perubahan_order_dampak_bahan_valid CHECK (char_length(dampak_bahan) BETWEEN 1 AND 500),
      dampak_jadwal TEXT CONSTRAINT perubahan_order_dampak_jadwal_valid CHECK (char_length(dampak_jadwal) BETWEEN 1 AND 500),
      dampak_pekerjaan TEXT CONSTRAINT perubahan_order_dampak_pekerjaan_valid CHECK (char_length(dampak_pekerjaan) BETWEEN 1 AND 500),
      dinilai_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dinilai_pada TIMESTAMPTZ,
      versi_revisi_id UUID REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      persetujuan_id UUID REFERENCES persetujuan (id) ON DELETE RESTRICT,
      diterapkan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diterapkan_pada TIMESTAMPTZ,
      dibatalkan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibatalkan_pada TIMESTAMPTZ,
      alasan_batal TEXT
        CONSTRAINT perubahan_order_alasan_batal_valid CHECK (alasan_batal = btrim(alasan_batal) AND char_length(alasan_batal) BETWEEN 5 AND 500),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT perubahan_order_versi_positif CHECK (versi >= 1),
      CONSTRAINT perubahan_order_nomor_unik UNIQUE (nomor),
      CONSTRAINT perubahan_order_persetujuan_unik UNIQUE (persetujuan_id),
      CONSTRAINT perubahan_order_nilai_lengkap CHECK (
        (dinilai_oleh IS NULL) = (dinilai_pada IS NULL)
        AND (dinilai_pada IS NULL) = (dampak_bahan IS NULL)
        AND (dinilai_pada IS NULL) = (dampak_jadwal IS NULL)
        AND (dinilai_pada IS NULL) = (dampak_pekerjaan IS NULL)
      ),
      CONSTRAINT perubahan_order_revisi_setelah_nilai CHECK (versi_revisi_id IS NULL OR dinilai_pada IS NOT NULL),
      CONSTRAINT perubahan_order_persetujuan_setelah_revisi CHECK (persetujuan_id IS NULL OR versi_revisi_id IS NOT NULL),
      CONSTRAINT perubahan_order_terap_lengkap CHECK (
        (diterapkan_oleh IS NULL) = (diterapkan_pada IS NULL) AND (diterapkan_pada IS NULL OR versi_revisi_id IS NOT NULL)
      ),
      CONSTRAINT perubahan_order_batal_lengkap CHECK (
        (dibatalkan_oleh IS NULL) = (dibatalkan_pada IS NULL) AND (dibatalkan_pada IS NULL) = (alasan_batal IS NULL)
      ),
      CONSTRAINT perubahan_order_terap_atau_batal CHECK (diterapkan_pada IS NULL OR dibatalkan_pada IS NULL)
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX perubahan_order_satu_terbuka ON perubahan_order (pesanan_id) WHERE diterapkan_pada IS NULL AND dibatalkan_pada IS NULL`.execute(db);
  // Draf revisi dari permintaan yang dibatalkan boleh dipakai lagi oleh permintaan berikutnya (versi tidak bisa dihapus).
  await sql`CREATE UNIQUE INDEX perubahan_order_revisi_unik ON perubahan_order (versi_revisi_id) WHERE dibatalkan_pada IS NULL`.execute(db);
  await sql`CREATE INDEX perubahan_order_versi_revisi_idx ON perubahan_order (versi_revisi_id) WHERE versi_revisi_id IS NOT NULL`.execute(db);
  await sql`CREATE INDEX perubahan_order_pesanan_idx ON perubahan_order (pesanan_id, dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX perubahan_order_versi_asal_idx ON perubahan_order (versi_asal_id)`.execute(db);
  for (const kolom of ["dinilai_oleh", "diterapkan_oleh", "dibatalkan_oleh", "dibuat_oleh", "diubah_oleh"]) {
    await sql`CREATE INDEX ${sql.raw(`perubahan_order_${kolom}_idx`)} ON perubahan_order (${sql.raw(kolom)}) WHERE ${sql.raw(kolom)} IS NOT NULL`.execute(db);
  }

  await sql`
    CREATE FUNCTION jaga_perubahan_order() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Permintaan perubahan order tidak boleh dihapus. Batalkan dengan alasan.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF TG_OP = 'UPDATE' THEN
        IF (NEW.id, NEW.nomor, NEW.pesanan_id, NEW.versi_asal_id, NEW.permintaan, NEW.dibuat_oleh, NEW.dibuat_pada)
           IS DISTINCT FROM (OLD.id, OLD.nomor, OLD.pesanan_id, OLD.versi_asal_id, OLD.permintaan, OLD.dibuat_oleh, OLD.dibuat_pada) THEN
          RAISE EXCEPTION 'Isi permintaan perubahan order tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.diterapkan_pada IS NOT NULL OR OLD.dibatalkan_pada IS NOT NULL THEN
          RAISE EXCEPTION 'Perubahan order yang sudah diterapkan atau dibatalkan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.dinilai_pada IS NOT NULL
           AND (NEW.dampak_bahan, NEW.dampak_jadwal, NEW.dampak_pekerjaan, NEW.dinilai_oleh, NEW.dinilai_pada)
               IS DISTINCT FROM (OLD.dampak_bahan, OLD.dampak_jadwal, OLD.dampak_pekerjaan, OLD.dinilai_oleh, OLD.dinilai_pada) THEN
          RAISE EXCEPTION 'Penilaian dampak tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.persetujuan_id IS NOT NULL AND (NEW.persetujuan_id, NEW.versi_revisi_id) IS DISTINCT FROM (OLD.persetujuan_id, OLD.versi_revisi_id) THEN
          RAISE EXCEPTION 'Revisi yang sudah diajukan ke Owner tidak boleh diganti.' USING ERRCODE = 'restrict_violation';
        END IF;
      END IF;
      IF NEW.persetujuan_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM persetujuan a
        WHERE a.id = NEW.persetujuan_id AND a.jenis = 'PERUBAHAN_ORDER' AND a.rujukan_jenis = 'PERUBAHAN_ORDER' AND a.rujukan_id = NEW.id
      ) THEN
        RAISE EXCEPTION 'Perubahan order wajib merujuk permintaan persetujuan untuk dirinya sendiri.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.diterapkan_pada IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM versi_penawaran v WHERE v.id = NEW.versi_revisi_id AND v.status = 'DISETUJUI') THEN
          RAISE EXCEPTION 'Perubahan order hanya boleh diterapkan setelah pelanggan menyetujui penawaran revisi.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF NEW.persetujuan_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM persetujuan a WHERE a.id = NEW.persetujuan_id AND a.status = 'DISETUJUI') THEN
          RAISE EXCEPTION 'Perubahan order hanya boleh diterapkan setelah Owner menyetujui.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF NEW.persetujuan_id IS NULL AND NOT EXISTS (
          SELECT 1 FROM peran_pengguna pp JOIN peran r ON r.id = pp.peran_id WHERE pp.pengguna_id = NEW.diterapkan_oleh AND r.kode = 'OWNER'
        ) THEN
          RAISE EXCEPTION 'Tanpa persetujuan, perubahan order hanya boleh diterapkan oleh Owner.' USING ERRCODE = 'restrict_violation';
        END IF;
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER perubahan_order_jaga BEFORE INSERT OR UPDATE OR DELETE ON perubahan_order
    FOR EACH ROW EXECUTE FUNCTION jaga_perubahan_order()
  `.execute(db);

  // Pesanan boleh berpindah versi (dan salinan uangnya) hanya lewat perubahan order yang diterapkan untuk versi itu.
  await sql`
    CREATE FUNCTION pindah_versi_sah(p_pesanan UUID, p_versi_lama UUID, p_versi_baru UUID) RETURNS boolean
    LANGUAGE sql STABLE AS $$
      SELECT p_versi_baru IS DISTINCT FROM p_versi_lama AND EXISTS (
        SELECT 1 FROM perubahan_order o
        WHERE o.pesanan_id = p_pesanan AND o.versi_asal_id = p_versi_lama AND o.versi_revisi_id = p_versi_baru AND o.diterapkan_pada IS NOT NULL
      )
    $$
  `.execute(db);
  await gantiJagaPesanan(db, sql`
    IF NEW.total_rp IS DISTINCT FROM OLD.total_rp AND NOT pindah_versi_sah(OLD.id, OLD.versi_penawaran_id, NEW.versi_penawaran_id) THEN
      RAISE EXCEPTION 'Nomor, sumber, sesi kasir, dan total pesanan % tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
    END IF;
    IF (NEW.nomor, NEW.sumber, NEW.sesi_kasir_id) IS DISTINCT FROM (OLD.nomor, OLD.sumber, OLD.sesi_kasir_id) THEN`);
  await gantiJagaPesananPenawaran(db, sql`
    IF (NEW.jalur, NEW.penawaran_id) IS DISTINCT FROM (OLD.jalur, OLD.penawaran_id)
      OR ((NEW.versi_penawaran_id, NEW.biaya_tambahan_rp, NEW.diskon_rp, NEW.dp_syarat_rp)
          IS DISTINCT FROM (OLD.versi_penawaran_id, OLD.biaya_tambahan_rp, OLD.diskon_rp, OLD.dp_syarat_rp)
          AND NOT pindah_versi_sah(OLD.id, OLD.versi_penawaran_id, NEW.versi_penawaran_id)) THEN`);
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON perubahan_order FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

/** Mundur hanya untuk pengembangan dan CI. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await gantiJagaPesananPenawaran(db, sql`
    IF (NEW.jalur, NEW.penawaran_id, NEW.versi_penawaran_id, NEW.biaya_tambahan_rp, NEW.diskon_rp, NEW.dp_syarat_rp)
      IS DISTINCT FROM (OLD.jalur, OLD.penawaran_id, OLD.versi_penawaran_id, OLD.biaya_tambahan_rp, OLD.diskon_rp, OLD.dp_syarat_rp) THEN`);
  await gantiJagaPesanan(db, sql`
    IF (NEW.nomor, NEW.sumber, NEW.sesi_kasir_id, NEW.total_rp) IS DISTINCT FROM (OLD.nomor, OLD.sumber, OLD.sesi_kasir_id, OLD.total_rp) THEN`);
  await sql`DROP FUNCTION pindah_versi_sah(UUID, UUID, UUID)`.execute(db);
  await sql`DROP TABLE perubahan_order`.execute(db);
  await sql`DROP FUNCTION jaga_perubahan_order()`.execute(db);
}

/** `jaga_pesanan` versi 0023 (dengan penanda perlu dikerjakan); `syaratKunci` membuka blok IF kolom terkunci. */
async function gantiJagaPesanan(db: Kysely<unknown>, syaratKunci: RawBuilder<unknown>): Promise<void> {
  await sql`
    CREATE OR REPLACE FUNCTION jaga_pesanan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pesanan tidak boleh dihapus. Batalkan dengan alasan.' USING ERRCODE = 'restrict_violation';
      END IF;
      ${syaratKunci}
        RAISE EXCEPTION 'Nomor, sumber, sesi kasir, dan total pesanan % tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.pelanggan_id IS NOT NULL AND NEW.pelanggan_id IS DISTINCT FROM OLD.pelanggan_id THEN
        RAISE EXCEPTION 'Pelanggan pesanan % tidak boleh dipindah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.pelanggan_id IS NOT NULL
        AND (NEW.nama_pelanggan, NEW.whatsapp_pelanggan) IS DISTINCT FROM (OLD.nama_pelanggan, OLD.whatsapp_pelanggan)
        AND NOT (NEW.nama_pelanggan = 'Pelanggan dihapus' AND NEW.whatsapp_pelanggan IS NULL) THEN
        RAISE EXCEPTION 'Salinan pelanggan pesanan % hanya boleh diubah oleh anonimisasi.', OLD.nomor
          USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.perlu_dikerjakan IS DISTINCT FROM OLD.perlu_dikerjakan THEN
        RAISE EXCEPTION 'Penanda perlu dikerjakan pesanan % tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
}

/** `jaga_pesanan_penawaran` versi 0031; `syaratKunci` membuka blok IF kolom terkunci. */
async function gantiJagaPesananPenawaran(db: Kysely<unknown>, syaratKunci: RawBuilder<unknown>): Promise<void> {
  await sql`
    CREATE OR REPLACE FUNCTION jaga_pesanan_penawaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      ${syaratKunci}
        RAISE EXCEPTION 'Jalur, rujukan penawaran, dan salinan uang pesanan % tidak boleh diubah.', OLD.nomor
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
}
