import { sql, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";

/**
 * Nomor dokumen berurutan per jenis per tahun (R13; skill dad-postgres bagian 5; tabel migrasi 0011).
 *
 * Wajib dipanggil dengan `trx` milik pembuatan dokumennya: baris penghitung terkunci sampai transaksi selesai,
 * sehingga pengambilan bersamaan tidak menghasilkan nomor ganda, dan nomor ikut batal bila dokumen batal dibuat.
 */

/** Jenis dokumen yang sudah memakai penghitung. Task berikutnya menambah jenisnya di sini. */
export type JenisDokumen = "APV";

/** Ambil nomor urut berikutnya (mulai 1) untuk `jenis` pada `tahun`. */
export async function ambilNomorDokumen(trx: Transaction<Basisdata>, jenis: JenisDokumen, tahun: number): Promise<number> {
  if (!(trx as { isTransaction?: unknown }).isTransaction) {
    throw new Error("ambilNomorDokumen() wajib dipanggil di dalam transaksi pembuatan dokumen (R13).");
  }
  await trx.insertInto("penghitung_dokumen").values({ jenis, tahun }).onConflict((oc) => oc.doNothing()).execute();
  const baris = await trx
    .updateTable("penghitung_dokumen")
    .set({ nomor_terakhir: sql<number>`nomor_terakhir + 1`, diubah_pada: sql<Date>`now()` })
    .where("jenis", "=", jenis)
    .where("tahun", "=", tahun)
    .returning("nomor_terakhir")
    .executeTakeFirstOrThrow();
  return baris.nomor_terakhir;
}

/** Format nomor tampil, misalnya `APV-2026-0007`. Empat angka minimal; lebih dari 9999 tetap utuh. */
export function formatNomorDokumen(jenis: JenisDokumen, tahun: number, urut: number): string {
  return `${jenis}-${String(tahun)}-${String(urut).padStart(4, "0")}`;
}
