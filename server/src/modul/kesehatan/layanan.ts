import { sql, type Kysely } from "kysely";
import { buatGalat } from "@/umum/galat";

export interface StatusKesehatan {
  status: "sehat";
  basisData: "tersambung";
}

/** Periksa koneksi basis data dengan kueri ringan. Gagal -> galat BASIS_DATA_TIDAK_TERSEDIA (503). */
export async function periksaKesehatan<DB>(db: Kysely<DB>): Promise<StatusKesehatan> {
  try {
    await sql`SELECT 1`.execute(db);
  } catch (galat) {
    console.error("[kesehatan] basis data tidak bisa dihubungi:", galat instanceof Error ? galat.message : galat);
    throw buatGalat("BASIS_DATA_TIDAK_TERSEDIA", undefined, { cause: galat });
  }
  return { status: "sehat", basisData: "tersambung" };
}
