import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { TANPA_CACHE, wajibSesi } from "@/modul/akses/http";
import { responsGalat } from "@/umum/galat";

/** GET /api/v1/akses/sesi — periksa sesi; `SESI_DICABUT` bila Owner mencabutnya (AKS-04). */
export async function GET(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const sesi = await wajibSesi(ambilDb(), permintaan);
    return Response.json(sesi.respons, { headers: TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
