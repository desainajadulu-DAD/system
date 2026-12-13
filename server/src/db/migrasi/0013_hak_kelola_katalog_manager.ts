import { sql, type Kysely } from "kysely";

/**
 * Keputusan N30 (Owner, 13 Desember 2026): Manager mengelola katalog (modul MST) selain melihat.
 * Manager mengubah produk Draf atau Perlu verifikasi dan mengajukan harga; aktivasi, konfirmasi checklist,
 * dan persetujuan harga tetap hanya Owner, diperiksa di modul master (bukan lewat matriks ini).
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    INSERT INTO hak_akses (peran_id, modul, tindakan)
    SELECT id, 'MST', 'KELOLA' FROM peran WHERE kode = 'MANAGER'
    ON CONFLICT (peran_id, modul, tindakan) DO NOTHING
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DELETE FROM hak_akses h USING peran p
    WHERE h.peran_id = p.id AND p.kode = 'MANAGER' AND h.modul = 'MST' AND h.tindakan = 'KELOLA'
  `.execute(db);
}
