import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ajukanHargaProduk } from "@/modul/master/harga";

/**
 * POST /api/v1/master/produk/{kode}/harga (kontrak `master.ajukanHargaProduk`; MST-05). Owner dan Manager
 * (MST KELOLA, N30). Usulan Manager menunggu Owner; harga dari Owner langsung tercatat disetujui.
 */
export const POST = endpoint<{ kode: string }>(
  { jenis: "modul", modul: "MST", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const usulan = await ajukanHargaProduk(db, sesi.respons.pengguna, params.kode, await bacaJson(permintaan));
    return Response.json({ usulan }, { status: 201, headers: TANPA_CACHE });
  },
);
