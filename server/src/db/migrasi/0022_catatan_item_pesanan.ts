import { sql, type Kysely } from "kysely";

/**
 * Catatan pesanan kasir (TASK-115; F-070; keputusan N41).
 *
 * - `produk.wajib_catatan_kasir`: produk yang tidak bisa dibayar di kasir sebelum catatannya terisi (misalnya
 *   stempel: teks, ukuran huruf, warna tinta). Diatur Owner atau Manager di master produk, bawaan `false`.
 * - `item_pesanan.catatan`: catatan per baris, bagian dari salinan transaksi. Tabel tetap append-only
 *   (trigger `item_pesanan_kunci`), jadi catatan tidak bisa diubah setelah transaksi tercatat.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE produk ADD COLUMN wajib_catatan_kasir BOOLEAN NOT NULL DEFAULT false`.execute(db);
  await sql`
    ALTER TABLE item_pesanan
      ADD COLUMN catatan TEXT
        CONSTRAINT item_pesanan_catatan_valid CHECK (char_length(btrim(catatan)) BETWEEN 1 AND 500)
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE item_pesanan DROP COLUMN catatan`.execute(db);
  await sql`ALTER TABLE produk DROP COLUMN wajib_catatan_kasir`.execute(db);
}
