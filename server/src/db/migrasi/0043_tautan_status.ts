import { sql, type Kysely } from "kysely";

/**
 * Tautan status pesanan (TASK-058 backend; TTS-01, TTS-06; keputusan N73).
 *
 * - `tautan_pelanggan` mendapat jenis `STATUS` yang menunjuk pesanan; satu tautan status aktif per pesanan.
 * - Kode dan penyimpanannya sama dengan tautan penawaran, unggah, dan desain: hash SHA-256 untuk pencarian, salinan
 *   terenkripsi bila kunci server diatur. Tautan dibuat staf (Ayura) atau oleh sistem saat pelanggan melacak dengan
 *   nomor pesanan dan 4 angka terakhir WhatsApp; `dibuat_oleh` kosong berarti dibuat sistem.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_jenis_valid
      CHECK (jenis IN ('PENAWARAN', 'UNGGAH_BERKAS', 'DESAIN', 'STATUS'))
  `.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_objek_sesuai`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_objek_sesuai CHECK (
      (jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL) AND (jenis IN ('UNGGAH_BERKAS', 'DESAIN', 'STATUS')) = (pesanan_id IS NOT NULL)
    )
  `.execute(db);
  await sql`
    CREATE UNIQUE INDEX tautan_pelanggan_satu_status_pesanan ON tautan_pelanggan (pesanan_id)
    WHERE dicabut_pada IS NULL AND jenis = 'STATUS'
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX tautan_pelanggan_satu_status_pesanan`.execute(db);
  // Tautan status tidak punya pemilik lagi; untuk mundur di pengembangan dan CI pemicunya dimatikan sebentar.
  await sql`ALTER TABLE tautan_pelanggan DISABLE TRIGGER tautan_pelanggan_jaga`.execute(db);
  await sql`DELETE FROM tautan_pelanggan WHERE jenis = 'STATUS'`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan ENABLE TRIGGER tautan_pelanggan_jaga`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_objek_sesuai`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_objek_sesuai CHECK (
      (jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL) AND (jenis IN ('UNGGAH_BERKAS', 'DESAIN')) = (pesanan_id IS NOT NULL)
    )
  `.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_jenis_valid CHECK (jenis IN ('PENAWARAN', 'UNGGAH_BERKAS', 'DESAIN'))
  `.execute(db);
}
