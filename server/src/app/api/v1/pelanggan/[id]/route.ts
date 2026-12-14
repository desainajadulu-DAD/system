import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailPelanggan, ubahPelanggan } from "@/modul/pelanggan/pelanggan";

/** GET /api/v1/pelanggan/{id} (kontrak `pelanggan.detailPelanggan`; PLG-01, PLG-04). Peran dengan PLG LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PLG", tindakan: "LIHAT" }, async ({ db, params }) => {
  return Response.json(await detailPelanggan(db, params.id), { headers: TANPA_CACHE });
});

/** PUT /api/v1/pelanggan/{id} (kontrak `pelanggan.ubahPelanggan`). Owner dan Admin (PLG KELOLA). */
export const PUT = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PLG", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await ubahPelanggan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
