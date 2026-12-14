import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { pengaturanTokoStaf, ubahPengaturanTokoStaf } from "@/modul/toko/layanan-pengaturan-toko";

/** GET /api/v1/staf/toko/pengaturan (kontrak `toko-pengaturan.pengaturanTokoStaf`). Owner dan Manager (N31). */
export const GET = endpoint({ jenis: "peran", peran: ["OWNER", "MANAGER"] }, async ({ db, sesi }) =>
  Response.json(await pengaturanTokoStaf(db, sesi.respons.pengguna), { headers: TANPA_CACHE }),
);

/**
 * PUT /api/v1/staf/toko/pengaturan (kontrak `toko-pengaturan.ubahPengaturanToko`). Owner dan Manager; bagian
 * pembayaran dan checkout hanya Owner, diperiksa layanan (N31).
 */
export const PUT = endpoint({ jenis: "peran", peran: ["OWNER", "MANAGER"] }, async ({ db, sesi, permintaan }) =>
  Response.json(await ubahPengaturanTokoStaf(db, sesi.respons.pengguna, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
