import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { bacaJson, cookieSesi, TANPA_CACHE } from "@/modul/akses/http";
import { masuk } from "@/modul/akses/sesi";
import { responsGalat } from "@/umum/galat";

/**
 * POST /api/v1/akses/masuk — login nomor HP dan kata sandi (TASK-011).
 * Sesi selesai juga dipasang sebagai cookie `httpOnly` untuk web; Android memakai token di isi respons.
 */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const hasil = await masuk(ambilDb(), await bacaJson(permintaan));
    const header = new Headers(TANPA_CACHE);
    if (hasil.langkah === "selesai") header.set("Set-Cookie", cookieSesi(hasil.sesi.token, hasil.sesi.kedaluwarsa));
    return Response.json(hasil, { headers: header });
  } catch (galat) {
    return responsGalat(galat);
  }
}
