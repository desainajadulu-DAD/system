import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { putuskanHargaProduk } from "@/modul/master/harga";

/**
 * POST /api/v1/master/harga/{id}/keputusan (kontrak `master.putuskanHargaProduk`; MST-05, APV-02).
 * Pintu MST KELOLA; aturan katalog menolak selain Owner dan menolak pengaju memutuskan usulannya sendiri.
 */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "MST", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const usulan = await putuskanHargaProduk(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json({ usulan }, { headers: TANPA_CACHE });
  },
);
