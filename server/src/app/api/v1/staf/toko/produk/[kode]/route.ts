import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ubahProdukTokoStaf } from "@/modul/toko/layanan-pengaturan-toko";

/**
 * PUT /api/v1/staf/toko/produk/{kode} (kontrak `toko-pengaturan.ubahProdukToko`). Isi produk: Owner dan Manager;
 * cara jual, aturan bayar, dan harga tambahan opsi hanya Owner, diperiksa layanan (N31).
 */
export const PUT = endpoint<{ kode: string }>(
  { jenis: "peran", peran: ["OWNER", "MANAGER"] },
  async ({ db, sesi, permintaan, params }) => {
    const produk = await ubahProdukTokoStaf(db, sesi.respons.pengguna, params.kode, await bacaJson(permintaan));
    return Response.json({ produk }, { headers: TANPA_CACHE });
  },
);
