import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { katalogTokoPublik } from "@/modul/toko/layanan-katalog-publik";

/** GET /api/v1/toko/katalog (kontrak `toko.katalogToko`). Publik: hanya produk aktif yang ditampilkan staf. */
export const GET = endpoint({ jenis: "publik", alasan: "Katalog toko dibaca pelanggan tanpa akun." }, async ({ db }) =>
  Response.json(await katalogTokoPublik(db), { headers: TANPA_CACHE }),
);
