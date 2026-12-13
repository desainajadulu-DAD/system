import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { konfirmasiChecklistProduk } from "@/modul/master/produk";

/**
 * POST /api/v1/master/produk/{kode}/konfirmasi (kontrak `master.konfirmasiChecklistProduk`). Pintu MST KELOLA;
 * aturan katalog menolak selain Owner (N30 butir e).
 */
export const POST = endpoint<{ kode: string }>(
  { jenis: "modul", modul: "MST", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const detail = await konfirmasiChecklistProduk(db, sesi.respons.pengguna, params.kode, await bacaJson(permintaan));
    return Response.json(detail, { headers: TANPA_CACHE });
  },
);
