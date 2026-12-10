import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { verifikasiDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, cookieSesi, TANPA_CACHE } from "@/modul/akses/http";
import { bacaKunciTotp } from "@/modul/akses/totp";
import { responsGalat } from "@/umum/galat";

/**
 * POST /api/v1/akses/dua-langkah — kode TOTP atau kode cadangan untuk Owner dan Manager (TASK-012; AKS-03).
 * Kode benar memberi sesi baru; untuk web juga dipasang sebagai cookie `httpOnly`.
 */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const sesi = await verifikasiDuaLangkah(ambilDb(), await bacaJson(permintaan), bacaKunciTotp());
    return Response.json(sesi, { headers: { ...TANPA_CACHE, "Set-Cookie": cookieSesi(sesi.token, sesi.kedaluwarsa) } });
  } catch (galat) {
    return responsGalat(galat);
  }
}
