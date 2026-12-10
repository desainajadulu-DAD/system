import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { daftarDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { bacaKunciTotp } from "@/modul/akses/totp";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/akses/dua-langkah/pendaftaran — kode QR dan kode cadangan saat pertama kali masuk (TASK-012). */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const hasil = await daftarDuaLangkah(ambilDb(), await bacaJson(permintaan), bacaKunciTotp());
    return Response.json(hasil, { headers: TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
