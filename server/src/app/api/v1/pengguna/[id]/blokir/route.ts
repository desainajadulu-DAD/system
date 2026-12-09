import { bacaJson, HEADER_TANPA_CACHE, opsiServer } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { blokirPengguna } from "@/modul/akses/kelola-akun";

/** POST /api/v1/pengguna/{id}/blokir (kontrak `pengguna.blokirPengguna`; AKS-04). Hanya Owner (AKS KELOLA, N16). */
export const POST = denganIzin<{ id: string }>(hakAkses("AKS", "KELOLA"), async (permintaan, { params, db, sesi }) => {
  const { id } = await params;
  const hasil = await blokirPengguna(db, sesi.pelaku, id, await bacaJson(permintaan), opsiServer());
  return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
});
