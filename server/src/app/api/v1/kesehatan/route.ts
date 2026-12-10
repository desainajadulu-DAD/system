import { endpoint } from "@/modul/akses/izin";
import { periksaKesehatan } from "@/modul/kesehatan/layanan";

/**
 * GET /api/v1/kesehatan
 * 200 `{ status: "sehat", basisData: "tersambung" }` atau 503 `{ kode, pesan }` bila basis data mati.
 */
export const GET = endpoint(
  { jenis: "publik", alasan: "Pemantauan server dan basis data dari luar; tidak membuka data apa pun." },
  async ({ db }) => Response.json(await periksaKesehatan(db), { headers: { "Cache-Control": "no-store" } }),
);
