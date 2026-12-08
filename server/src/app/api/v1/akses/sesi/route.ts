import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { periksaSesi } from "@/modul/akses/sesi";
import { ambilTokenDariPermintaan } from "@/modul/akses/token-sesi";
import { responsGalat } from "@/umum/galat";

/** GET /api/v1/akses/sesi (kontrak `akses.periksaSesi`). */
export async function GET(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const sesi = await periksaSesi(ambilDb(), ambilTokenDariPermintaan(permintaan));
    return Response.json(sesi.respons, { headers: HEADER_TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
