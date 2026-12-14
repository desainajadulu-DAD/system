import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaPenawaran } from "@/modul/penjualan/penawaran/baca";
import { ubahPenawaran } from "@/modul/penjualan/penawaran/simpan";

/** GET /api/v1/penawaran/{id} (kontrak `penawaran.detailPenawaran`). Owner, Manager, Admin (PNW LIHAT). */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PNW", tindakan: "LIHAT" }, async ({ db, params }) => {
  return Response.json(await bacaPenawaran(db, params.id, new Date()), { headers: TANPA_CACHE });
});

/** PUT /api/v1/penawaran/{id} (kontrak `penawaran.ubahPenawaran`). Hanya versi DRAF; Owner dan Admin (PNW KELOLA). */
export const PUT = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PNW", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await ubahPenawaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
