import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarProdukKasir } from "@/modul/kasir/kasir";

/** GET /api/v1/kasir/produk (kontrak `kasir.daftarProdukKasir`; KSR-02, KSR-03). Owner, Manager, Admin (KSR LIHAT). */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "LIHAT" }, async ({ db }) =>
  Response.json(await daftarProdukKasir(db), { headers: TANPA_CACHE }),
);
