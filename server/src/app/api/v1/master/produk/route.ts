import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarProdukMaster } from "@/modul/master/produk";

/** GET /api/v1/master/produk (kontrak `master.daftarProdukMaster`; MST-02). Owner, Manager, Admin, Periklanan (MST LIHAT). */
export const GET = endpoint({ jenis: "modul", modul: "MST", tindakan: "LIHAT" }, async ({ db }) => {
  const hasil = await daftarProdukMaster(db, new Date());
  return Response.json(hasil, { headers: TANPA_CACHE });
});
