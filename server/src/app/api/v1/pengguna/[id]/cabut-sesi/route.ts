import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import { HEADER_TANPA_CACHE, opsiServer } from "@/modul/akses/http";
import { cabutSemuaSesi } from "@/modul/akses/kelola-akun";
import { periksaSesi } from "@/modul/akses/sesi";
import { ambilTokenDariPermintaan } from "@/modul/akses/token-sesi";
import { responsGalat } from "@/umum/galat";

/** POST /api/v1/pengguna/{id}/cabut-sesi (kontrak `pengguna.cabutSesiPengguna`; AKS-04). Hanya Owner. */
export async function POST(permintaan: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  await connection();
  try {
    const db = ambilDb();
    const { pelaku } = await periksaSesi(db, ambilTokenDariPermintaan(permintaan));
    const { id } = await params;
    const hasil = await cabutSemuaSesi(db, pelaku, id, opsiServer());
    return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
  } catch (galat) {
    return responsGalat(galat);
  }
}
