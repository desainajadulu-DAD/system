import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { TANPA_CACHE, wajibOwner } from "@/modul/akses/http";
import { cabutSesiPengguna } from "@/modul/akses/sesi";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/pengguna/{id}/cabut-sesi — keluarkan akun dari semua perangkat; akun tetap aktif. Hanya Owner (N16). */
export async function POST(permintaan: Request, konteks: { params: Promise<{ id: string }> }): Promise<Response> {
  await connection();
  try {
    const db = ambilDb();
    const sesi = await wajibOwner(db, permintaan);
    const { id } = await konteks.params;
    const pengguna = await cabutSesiPengguna(db, sesi.penggunaId, id);
    return Response.json({ pengguna }, { headers: TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
