import { sql, type Kysely } from "kysely";

/**
 * Pelanggan di kasir (TASK-114; F-070; `docs/workflow-pelanggan.md` bagian 8; keputusan N40).
 *
 * - `pesanan.nama_pelanggan` dan `pesanan.whatsapp_pelanggan`: salinan (snapshot) nama dan nomor WhatsApp saat
 *   pesanan dibuat, agar struk dan riwayat tidak berubah bila data pelanggan diubah. Pesanan tanpa pelanggan
 *   ("Pelanggan umum") tidak punya salinan.
 * - Rujukan pelanggan tidak bisa dipindah ke pelanggan lain setelah diisi. Salinan hanya boleh diubah oleh
 *   anonimisasi (PLG-05): nama menjadi "Pelanggan dihapus" dan nomor dikosongkan; catatan uangnya tetap ada.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE pesanan
      ADD COLUMN nama_pelanggan TEXT
        CONSTRAINT pesanan_nama_pelanggan_valid CHECK (char_length(nama_pelanggan) BETWEEN 1 AND 100),
      ADD COLUMN whatsapp_pelanggan TEXT
        CONSTRAINT pesanan_whatsapp_pelanggan_valid CHECK (whatsapp_pelanggan ~ '^628[0-9]{8,13}$'),
      ADD CONSTRAINT pesanan_salinan_pelanggan CHECK (
        (pelanggan_id IS NULL AND nama_pelanggan IS NULL AND whatsapp_pelanggan IS NULL)
        OR (pelanggan_id IS NOT NULL AND nama_pelanggan IS NOT NULL)
      )
  `.execute(db);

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
      RETURN NEW;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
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
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    ALTER TABLE pesanan
      DROP CONSTRAINT pesanan_salinan_pelanggan,
      DROP COLUMN whatsapp_pelanggan,
      DROP COLUMN nama_pelanggan
  `.execute(db);
}
