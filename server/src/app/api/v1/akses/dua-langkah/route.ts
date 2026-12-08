import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { verifikasiDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, cookieWajibAman, HEADER_TANPA_CACHE, opsiServerDuaLangkah } from "@/modul/akses/http";
import { cookieSesi } from "@/modul/akses/token-sesi";
import { responsGalat } from "@/umum/galat";

/**
 * POST /api/v1/akses/dua-langkah (kontrak `akses.verifikasiDuaLangkah`).
 * Kode TOTP atau kode cadangan yang benar membuat sesi baru: token di isi respons untuk Android
 * dan cookie `httpOnly` untuk web, sama seperti `akses/masuk`.
 */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const sesi = await verifikasiDuaLangkah(ambilDb(), await bacaJson(permintaan), opsiServerDuaLangkah());
    const headers = new Headers(HEADER_TANPA_CACHE);
    headers.append("Set-Cookie", cookieSesi(sesi.token, new Date(sesi.kedaluwarsa), cookieWajibAman()));
    return Response.json(sesi, { headers });
  } catch (galat) {
    return responsGalat(galat);
  }
}
