import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailProdukMaster, ubahProdukMaster } from "@/modul/master/produk";

/** GET /api/v1/master/produk/{kode} (kontrak `master.detailProdukMaster`). Peran dengan MST LIHAT. */
export const GET = endpoint<{ kode: string }>({ jenis: "modul", modul: "MST", tindakan: "LIHAT" }, async ({ db, params }) => {
  const detail = await detailProdukMaster(db, params.kode, new Date());
  return Response.json(detail, { headers: TANPA_CACHE });
});

/** PUT /api/v1/master/produk/{kode} (kontrak `master.ubahProdukMaster`). Owner dan Manager (MST KELOLA, N30). */
export const PUT = endpoint<{ kode: string }>(
  { jenis: "modul", modul: "MST", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const detail = await ubahProdukMaster(db, sesi.respons.pengguna, params.kode, await bacaJson(permintaan));
    return Response.json(detail, { headers: TANPA_CACHE });
  },
);
