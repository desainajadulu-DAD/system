import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { kirimPenawaran } from "@/modul/penjualan/penawaran/simpan";

/** POST /api/v1/penawaran/{id}/kirim (kontrak `penawaran.kirimPenawaran`). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PNW", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await kirimPenawaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
