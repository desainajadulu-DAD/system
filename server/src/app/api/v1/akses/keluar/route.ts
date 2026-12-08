import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { cookieWajibAman, HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { keluar } from "@/modul/akses/sesi";
import { ambilTokenDariPermintaan, cookieHapusSesi } from "@/modul/akses/token-sesi";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/akses/keluar (kontrak `akses.keluar`). Cookie sesi web ikut dihapus. */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const hasil = await keluar(ambilDb(), ambilTokenDariPermintaan(permintaan));
    const headers = new Headers(HEADER_TANPA_CACHE);
    headers.append("Set-Cookie", cookieHapusSesi(cookieWajibAman()));
    return Response.json(hasil, { headers });
  } catch (galat) {
    return responsGalat(galat);
  }
}
