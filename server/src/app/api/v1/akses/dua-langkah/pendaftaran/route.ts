import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { daftarDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, HEADER_TANPA_CACHE, opsiServerDuaLangkah } from "@/modul/akses/http";
import { responsGalat } from "@/umum/galat";

/**
 * POST /api/v1/akses/dua-langkah/pendaftaran (kontrak `akses.pendaftaranDuaLangkah`).
 * Jawaban berisi rahasia TOTP dan kode cadangan, jadi tidak boleh disimpan di cache mana pun.
 */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const hasil = await daftarDuaLangkah(ambilDb(), await bacaJson(permintaan), opsiServerDuaLangkah());
    return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
