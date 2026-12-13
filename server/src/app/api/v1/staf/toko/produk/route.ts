import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { produkTokoStaf } from "@/modul/toko/layanan-pengaturan-toko";

/** GET /api/v1/staf/toko/produk (kontrak `toko-pengaturan.produkTokoStaf`). Owner dan Manager (N31). */
export const GET = endpoint({ jenis: "peran", peran: ["OWNER", "MANAGER"] }, async ({ db, sesi }) =>
  Response.json({ produk: await produkTokoStaf(db, sesi.respons.pengguna) }, { headers: TANPA_CACHE }),
);
