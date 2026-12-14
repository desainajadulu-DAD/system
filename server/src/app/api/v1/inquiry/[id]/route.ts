import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailInquiry, ubahInquiry } from "@/modul/penjualan/inquiry";

/** GET /api/v1/inquiry/{id} (kontrak `penawaran.detailInquiry`). Owner, Manager, Admin (PNW LIHAT). */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PNW", tindakan: "LIHAT" }, async ({ db, params }) => {
  return Response.json(await detailInquiry(db, params.id), { headers: TANPA_CACHE });
});

/** PUT /api/v1/inquiry/{id} (kontrak `penawaran.ubahInquiry`). Owner dan Admin (PNW KELOLA). */
export const PUT = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PNW", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await ubahInquiry(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
