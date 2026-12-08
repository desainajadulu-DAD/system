import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { bacaJson, HEADER_TANPA_CACHE, opsiServer } from "@/modul/akses/http";
import { blokirPengguna } from "@/modul/akses/kelola-akun";
import { periksaSesi } from "@/modul/akses/sesi";
import { ambilTokenDariPermintaan } from "@/modul/akses/token-sesi";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/pengguna/{id}/blokir (kontrak `pengguna.blokirPengguna`; AKS-04). Hanya Owner. */
export async function POST(permintaan: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  await connection();
  try {
    const db = ambilDb();
    const { pelaku } = await periksaSesi(db, ambilTokenDariPermintaan(permintaan));
    const { id } = await params;
    const hasil = await blokirPengguna(db, pelaku, id, await bacaJson(permintaan), opsiServer());
    return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
