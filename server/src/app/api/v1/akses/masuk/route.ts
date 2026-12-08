import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { bacaJson, cookieWajibAman, HEADER_TANPA_CACHE, opsiServer } from "@/modul/akses/http";
import { masuk } from "@/modul/akses/sesi";
import { cookieSesi } from "@/modul/akses/token-sesi";
import { responsGalat } from "@/umum/galat";

/**
 * POST /api/v1/akses/masuk (kontrak `akses.masuk`).
 * Token dikirim di isi respons untuk Android dan juga dipasang sebagai cookie `httpOnly` untuk web.
 */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const hasil = await masuk(ambilDb(), await bacaJson(permintaan), opsiServer());
    const headers = new Headers(HEADER_TANPA_CACHE);
    if (hasil.langkah === "selesai") {
      headers.append("Set-Cookie", cookieSesi(hasil.sesi.token, new Date(hasil.sesi.kedaluwarsa), cookieWajibAman()));
    }
    return Response.json(hasil, { headers });
  } catch (galat) {
    return responsGalat(galat);
  }
}
