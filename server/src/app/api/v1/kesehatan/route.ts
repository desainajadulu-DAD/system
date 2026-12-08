import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { periksaKesehatan } from "@/modul/kesehatan/layanan";
import { responsGalat } from "@/umum/galat";

/**
 * GET /api/v1/kesehatan
 * 200 `{ status: "sehat", basisData: "tersambung" }` atau 503 `{ kode, pesan }` bila basis data mati.
 */
export async function GET(): Promise<Response> {
  // Wajib diperiksa saat permintaan, tidak boleh di-prerender saat build (Cache Components).
  await connection();
  try {
    const hasil = await periksaKesehatan(ambilDb());
    return Response.json(hasil, { headers: { "Cache-Control": "no-store" } });
  } catch (galat) {
    return responsGalat(galat);
  }
}
