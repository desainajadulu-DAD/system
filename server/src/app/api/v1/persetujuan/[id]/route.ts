import { HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { detailPersetujuan } from "@/modul/persetujuan/baca";

/** GET /api/v1/persetujuan/{id} (kontrak `persetujuan.detailPersetujuan`; APV-02). APV LIHAT (N16). */
export const GET = denganIzin<{ id: string }>(hakAkses("APV", "LIHAT"), async (_permintaan, { params, db, sesi }) => {
  const { id } = await params;
  const permintaan = await detailPersetujuan(db, sesi.pelaku, id);
  return Response.json({ permintaan }, { headers: HEADER_TANPA_CACHE });
});
