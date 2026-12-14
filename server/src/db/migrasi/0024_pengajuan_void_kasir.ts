import { sql, type Kysely } from "kysely";

/**
 * Batal (void) transaksi kasir (TASK-117; F-070; keputusan Owner N21, 14 Desember 2026).
 *
 * - `pengajuan_void_kasir`: satu pengajuan void per transaksi kasir. Status `MENUNGGU → DISETUJUI | DITOLAK |
 *   KEDALUWARSA` (kedaluwarsa saat kasir ditutup sebelum diputuskan). Hanya satu pengajuan menunggu dan satu yang
 *   disetujui per pesanan; pengajuan yang ditolak boleh diajukan ulang dengan alasan baru.
 * - Pengaju tidak boleh menjadi pemutus; menolak wajib beralasan; void yang disetujui menunjuk pembayaran pembalik
 *   (`DIBALIK`) yang dibuat di transaksi yang sama. Kolom pengajuan tidak bisa diubah, keputusan sekali tulis,
 *   dan baris tidak bisa dihapus.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE pengajuan_void_kasir (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      sesi_kasir_id UUID NOT NULL REFERENCES sesi_kasir (id) ON DELETE RESTRICT,
      alasan TEXT NOT NULL CONSTRAINT pengajuan_void_alasan_valid CHECK (char_length(btrim(alasan)) BETWEEN 1 AND 500),
      status TEXT NOT NULL DEFAULT 'MENUNGGU'
        CONSTRAINT pengajuan_void_status_valid CHECK (status IN ('MENUNGGU', 'DISETUJUI', 'DITOLAK', 'KEDALUWARSA')),
      peran_penyetuju TEXT NOT NULL CONSTRAINT pengajuan_void_peran_valid CHECK (peran_penyetuju IN ('MANAGER', 'OWNER')),
      diajukan_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diajukan_pada TIMESTAMPTZ NOT NULL,
      diputuskan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diputuskan_pada TIMESTAMPTZ,
      catatan_keputusan TEXT
        CONSTRAINT pengajuan_void_catatan_valid CHECK (char_length(btrim(catatan_keputusan)) BETWEEN 1 AND 500),
      pembayaran_pembalik_id UUID REFERENCES pembayaran (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pengajuan_void_versi_positif CHECK (versi >= 1),
      CONSTRAINT pengajuan_void_keputusan_lengkap CHECK (
        (status IN ('DISETUJUI', 'DITOLAK')) = (diputuskan_oleh IS NOT NULL AND diputuskan_pada IS NOT NULL)
      ),
      CONSTRAINT pengajuan_void_tolak_beralasan CHECK (status <> 'DITOLAK' OR catatan_keputusan IS NOT NULL),
      CONSTRAINT pengajuan_void_catatan_diputuskan CHECK (catatan_keputusan IS NULL OR diputuskan_oleh IS NOT NULL),
      CONSTRAINT pengajuan_void_pembalik CHECK ((status = 'DISETUJUI') = (pembayaran_pembalik_id IS NOT NULL)),
      CONSTRAINT pemohon_bukan_penyetuju CHECK (diputuskan_oleh IS NULL OR diputuskan_oleh <> diajukan_oleh)
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX pengajuan_void_satu_menunggu ON pengajuan_void_kasir (pesanan_id) WHERE status = 'MENUNGGU'`.execute(db);
  await sql`CREATE UNIQUE INDEX pengajuan_void_satu_disetujui ON pengajuan_void_kasir (pesanan_id) WHERE status = 'DISETUJUI'`.execute(db);
  await sql`CREATE UNIQUE INDEX pengajuan_void_pembalik_unik ON pengajuan_void_kasir (pembayaran_pembalik_id)`.execute(db);
  await sql`CREATE INDEX pengajuan_void_pesanan_idx ON pengajuan_void_kasir (pesanan_id, diajukan_pada DESC)`.execute(db);
  await sql`CREATE INDEX pengajuan_void_sesi_idx ON pengajuan_void_kasir (sesi_kasir_id, status)`.execute(db);
  await sql`CREATE INDEX pengajuan_void_status_idx ON pengajuan_void_kasir (status, diajukan_pada DESC)`.execute(db);
  for (const kolom of ["diajukan_oleh", "diputuskan_oleh"]) {
    await sql`CREATE INDEX ${sql.id(`pengajuan_void_${kolom}_idx`)} ON pengajuan_void_kasir (${sql.id(kolom)})`.execute(db);
  }

  await sql`
    CREATE FUNCTION jaga_pengajuan_void_kasir() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pengajuan void tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.pesanan_id, NEW.sesi_kasir_id, NEW.alasan, NEW.peran_penyetuju, NEW.diajukan_oleh, NEW.diajukan_pada)
         IS DISTINCT FROM (OLD.pesanan_id, OLD.sesi_kasir_id, OLD.alasan, OLD.peran_penyetuju, OLD.diajukan_oleh, OLD.diajukan_pada) THEN
        RAISE EXCEPTION 'Isi pengajuan void tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status <> 'MENUNGGU' AND (NEW.status, NEW.diputuskan_oleh, NEW.diputuskan_pada, NEW.catatan_keputusan, NEW.pembayaran_pembalik_id)
         IS DISTINCT FROM (OLD.status, OLD.diputuskan_oleh, OLD.diputuskan_pada, OLD.catatan_keputusan, OLD.pembayaran_pembalik_id) THEN
        RAISE EXCEPTION 'Pengajuan void yang sudah % tidak boleh diubah.', OLD.status USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pengajuan_void_kasir_jaga BEFORE UPDATE OR DELETE ON pengajuan_void_kasir
    FOR EACH ROW EXECUTE FUNCTION jaga_pengajuan_void_kasir()
  `.execute(db);

  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON pengajuan_void_kasir FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE pengajuan_void_kasir`.execute(db);
  await sql`DROP FUNCTION jaga_pengajuan_void_kasir()`.execute(db);
}
