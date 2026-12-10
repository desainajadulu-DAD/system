import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { ambilToken, hapusCookieSesi, TANPA_CACHE } from "@/modul/akses/http";
import { keluar } from "@/modul/akses/sesi";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/akses/keluar — akhiri sesi di perangkat ini; selalu berhasil dan menghapus cookie sesi. */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const hasil = await keluar(ambilDb(), ambilToken(permintaan));
    return Response.json(hasil, {
      headers: { ...TANPA_CACHE, "Set-Cookie": hapusCookieSesi() },
    });
  } catch (galat) {
    return responsGalat(galat);
  }
}
