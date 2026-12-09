import { HEADER_TANPA_CACHE, opsiServer } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { cabutSemuaSesi } from "@/modul/akses/kelola-akun";

/** POST /api/v1/pengguna/{id}/cabut-sesi (kontrak `pengguna.cabutSesiPengguna`; AKS-04). Hanya Owner (AKS KELOLA, N16). */
export const POST = denganIzin<{ id: string }>(hakAkses("AKS", "KELOLA"), async (_permintaan, { params, db, sesi }) => {
  const { id } = await params;
  const hasil = await cabutSemuaSesi(db, sesi.pelaku, id, opsiServer());
  return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
});
