import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { bacaJson, TANPA_CACHE, wajibOwner } from "@/modul/akses/http";
import { blokirPengguna } from "@/modul/akses/sesi";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/pengguna/{id}/blokir — blokir akun dan cabut semua sesinya (AKS-04). Hanya Owner (N16). */
export async function POST(permintaan: Request, konteks: { params: Promise<{ id: string }> }): Promise<Response> {
  await connection();
  try {
    const db = ambilDb();
    const sesi = await wajibOwner(db, permintaan);
    const { id } = await konteks.params;
    const pengguna = await blokirPengguna(db, sesi.penggunaId, id, await bacaJson(permintaan));
    return Response.json({ pengguna }, { headers: TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
