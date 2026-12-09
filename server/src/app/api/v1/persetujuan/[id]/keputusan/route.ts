import { bacaJson, HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";

/**
 * POST /api/v1/persetujuan/{id}/keputusan (kontrak `persetujuan.keputusanPersetujuan`; APV-02, R09, N17).
 * Hanya peran pemegang APV SETUJUI (Owner dan Manager); pemohon tidak pernah memutuskan permintaannya sendiri.
 */
export const POST = denganIzin<{ id: string }>(hakAkses("APV", "SETUJUI"), async (permintaan, { params, db, sesi }) => {
  const { id } = await params;
  const hasil = await putuskanPersetujuan(
    db,
    { ...sesi.pelaku, namaPerangkat: sesi.namaPerangkat },
    id,
    await bacaJson(permintaan),
  );
  return Response.json({ permintaan: hasil }, { headers: HEADER_TANPA_CACHE });
});
