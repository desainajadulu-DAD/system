import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ubahStatusProdukMaster } from "@/modul/master/produk";

/**
 * POST /api/v1/master/produk/{kode}/status (kontrak `master.ubahStatusProduk`; MST-03). Pintu MST KELOLA;
 * aturan katalog menolak selain Owner dan menolak aktivasi sebelum checklist lengkap.
 */
export const POST = endpoint<{ kode: string }>(
  { jenis: "modul", modul: "MST", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const detail = await ubahStatusProdukMaster(db, sesi.respons.pengguna, params.kode, await bacaJson(permintaan));
    return Response.json(detail, { headers: TANPA_CACHE });
  },
);
