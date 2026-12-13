import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaSatuan, type Satuan } from "@/kontrak/master/kontrak";

/**
 * Baca master satuan dari basis data (TASK-019; MST-01). Hanya satuan aktif, urut sesuai dokumen bisnis.
 * Setiap baris diperiksa terhadap kontrak: satuan baru di basis data tanpa kode di kontrak adalah galat program,
 * bukan data yang boleh lolos diam-diam.
 */
export async function daftarSatuan(db: Kysely<Basisdata>): Promise<Satuan[]> {
  const baris = await db
    .selectFrom("satuan")
    .select(["kode", "simbol", "nama", "penggunaan", "catatan"])
    .where("status", "=", "AKTIF")
    .orderBy("urutan")
    .execute();
  return baris.map((b) => skemaSatuan.parse(b));
}
