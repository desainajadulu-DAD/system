import { bacaJson, HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";

/** PUT /api/v1/pengaturan/{kunci} (kontrak `pengaturan.ubahPengaturan`; PGT-02). Hanya Owner (PGT KELOLA, N16). */
export const PUT = denganIzin<{ kunci: string }>(hakAkses("PGT", "KELOLA"), async (permintaan, { params, db, sesi }) => {
  const { kunci } = await params;
  const pengaturan = await ubahPengaturan(db, sesi.pelaku, kunci, await bacaJson(permintaan));
  return Response.json({ pengaturan }, { headers: HEADER_TANPA_CACHE });
});
