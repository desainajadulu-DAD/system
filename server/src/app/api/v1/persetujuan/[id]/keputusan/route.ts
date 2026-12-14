import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";

/**
 * POST /api/v1/persetujuan/{id}/keputusan (kontrak `persetujuan.keputusanPersetujuan`; APV-02, R09, N17; TASK-016).
 * Hanya pemegang APV SETUJUI (Owner dan Manager); pemohon tidak pernah memutuskan permintaannya sendiri.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "APV", tindakan: "SETUJUI" }, async ({ db, sesi, permintaan, params }) => {
  const perangkat = permintaan.headers.get("user-agent");
  const hasil = await putuskanPersetujuan(db, { ...sesi.respons.pengguna, perangkat }, params.id, await bacaJson(permintaan));
  return Response.json({ permintaan: hasil }, { headers: TANPA_CACHE });
});
