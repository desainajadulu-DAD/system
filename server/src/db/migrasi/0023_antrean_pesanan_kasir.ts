import { sql, type Kysely } from "kysely";

/**
 * Antrean pesanan kasir (TASK-116; F-070; `docs/workflow-tim.md` 4.1; keputusan Owner N42, 14 Desember 2026).
 *
 * - `produk.perlu_dikerjakan_kasir`: produk yang masih harus dikerjakan setelah dibayar di kasir (stempel, ID card).
 *   Pesanan kasir yang memuat produk ini masuk antrean (N42a). Diatur Owner atau Manager, bawaan `false`.
 * - `pesanan.perlu_dikerjakan`: salinan penanda saat transaksi; tidak bisa diubah (trigger `jaga_pesanan`).
 * - `pesanan.dikerjakan_oleh` dan `dikerjakan_pada`: siapa yang menekan "Mulai kerjakan". Status `PRODUKSI` tanpa
 *   isian ini = antre, dengan isian = sedang dikerjakan.
 * - `riwayat_tahap_pesanan` (append-only): setiap perpindahan tahap antrean, siapa, kapan, dan alasan perbaikan.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE produk ADD COLUMN perlu_dikerjakan_kasir BOOLEAN NOT NULL DEFAULT false`.execute(db);
  await sql`
    ALTER TABLE pesanan
      ADD COLUMN perlu_dikerjakan BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN dikerjakan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      ADD COLUMN dikerjakan_pada TIMESTAMPTZ,
      ADD CONSTRAINT pesanan_dikerjakan_lengkap CHECK ((dikerjakan_oleh IS NULL) = (dikerjakan_pada IS NULL)),
      ADD CONSTRAINT pesanan_dikerjakan_perlu CHECK (dikerjakan_oleh IS NULL OR perlu_dikerjakan)
  `.execute(db);
  await sql`CREATE INDEX pesanan_dikerjakan_oleh_idx ON pesanan (dikerjakan_oleh)`.execute(db);

  await sql`
    CREATE TABLE riwayat_tahap_pesanan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      aksi TEXT NOT NULL CONSTRAINT riwayat_tahap_aksi_valid CHECK (aksi IN (
        'MULAI', 'SELESAI_DIKERJAKAN', 'LULUS_PERIKSA', 'PERLU_PERBAIKAN', 'SELESAI_DIPERBAIKI', 'SERAHKAN'
      )),
      dari_status TEXT NOT NULL,
      ke_status TEXT NOT NULL,
      alasan TEXT CONSTRAINT riwayat_tahap_alasan_valid CHECK (char_length(btrim(alasan)) BETWEEN 1 AND 500),
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT riwayat_tahap_alasan_perbaikan CHECK ((aksi = 'PERLU_PERBAIKAN') = (alasan IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX riwayat_tahap_pesanan_idx ON riwayat_tahap_pesanan (pesanan_id, pada)`.execute(db);
  await sql`CREATE INDEX riwayat_tahap_oleh_idx ON riwayat_tahap_pesanan (oleh)`.execute(db);
  await sql`
    CREATE TRIGGER riwayat_tahap_pesanan_kunci BEFORE UPDATE OR DELETE ON riwayat_tahap_pesanan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);

  await gantiJagaPesanan(db, true);

  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON riwayat_tahap_pesanan FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await gantiJagaPesanan(db, false);
  await sql`DROP TABLE riwayat_tahap_pesanan`.execute(db);
  await sql`
    ALTER TABLE pesanan
      DROP CONSTRAINT pesanan_dikerjakan_perlu,
      DROP CONSTRAINT pesanan_dikerjakan_lengkap,
      DROP COLUMN dikerjakan_pada,
      DROP COLUMN dikerjakan_oleh,
      DROP COLUMN perlu_dikerjakan
  `.execute(db);
  await sql`ALTER TABLE produk DROP COLUMN perlu_dikerjakan_kasir`.execute(db);
}

/** `jaga_pesanan` versi 0021, ditambah (bila [denganPenanda]) larangan mengubah `perlu_dikerjakan`. */
async function gantiJagaPesanan(db: Kysely<unknown>, denganPenanda: boolean): Promise<void> {
  const penanda = denganPenanda
    ? sql`
      IF NEW.perlu_dikerjakan IS DISTINCT FROM OLD.perlu_dikerjakan THEN
        RAISE EXCEPTION 'Penanda perlu dikerjakan pesanan % tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;`
    : sql``;
  await sql`
    CREATE OR REPLACE FUNCTION jaga_pesanan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pesanan tidak boleh dihapus. Batalkan dengan alasan.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.nomor, NEW.sumber, NEW.sesi_kasir_id, NEW.total_rp) IS DISTINCT FROM (OLD.nomor, OLD.sumber, OLD.sesi_kasir_id, OLD.total_rp) THEN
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
      ${penanda}
      RETURN NEW;
    END $$
  `.execute(db);
}
