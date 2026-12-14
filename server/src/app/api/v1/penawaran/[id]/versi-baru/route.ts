import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { versiBaruPenawaran } from "@/modul/penjualan/penawaran/simpan";

/** POST /api/v1/penawaran/{id}/versi-baru (kontrak `penawaran.versiBaruPenawaran`). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PNW", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await versiBaruPenawaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
  },
);
