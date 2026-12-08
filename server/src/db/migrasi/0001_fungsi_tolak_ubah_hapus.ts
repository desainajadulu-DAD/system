import { sql, type Kysely } from "kysely";

/**
 * Fungsi trigger untuk tabel append-only (skill dad-postgres bagian 2):
 * jejak audit, pembayaran, mutasi stok, dokumen terbit, riwayat pengaturan.
 * Tabelnya dibuat di task masing-masing; migrasi ini hanya menyiapkan fungsinya.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE FUNCTION tolak_ubah_hapus() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Data % tidak boleh diubah atau dihapus. Gunakan transaksi pembalik.', TG_TABLE_NAME
        USING ERRCODE = 'restrict_violation';
    END $$
  `.execute(db);
}

/** Tanpa CASCADE: mundur ditolak bila fungsi masih dipakai trigger tabel lain. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP FUNCTION tolak_ubah_hapus()`.execute(db);
}
