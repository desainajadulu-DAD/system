import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { tugaskanSurvei } from "@/modul/penjualan/inquiry";

/** POST /api/v1/inquiry/{id}/survei/petugas (kontrak `penawaran.tugaskanSurvei`; PSN-10). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PNW", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await tugaskanSurvei(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
