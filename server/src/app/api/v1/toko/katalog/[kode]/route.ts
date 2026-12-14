import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailProdukTokoPublik } from "@/modul/toko/layanan-katalog-publik";

/** GET /api/v1/toko/katalog/{kode} (kontrak `toko.detailProdukToko`). Publik: produk yang tidak tampil = tidak ditemukan. */
export const GET = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Detail produk toko dibaca pelanggan tanpa akun." },
  async ({ db, params }) => Response.json({ produk: await detailProdukTokoPublik(db, params.kode) }, { headers: TANPA_CACHE }),
);
