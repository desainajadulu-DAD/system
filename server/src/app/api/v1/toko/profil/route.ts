import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { profilTokoPublik } from "@/modul/toko/layanan-katalog-publik";

/** GET /api/v1/toko/profil (kontrak `toko.profilToko`). Publik: nilai yang belum diatur Owner tetap `null`. */
export const GET = endpoint({ jenis: "publik", alasan: "Profil toko dibaca pelanggan sebelum punya akun." }, async ({ db }) =>
  Response.json({ profil: await profilTokoPublik(db) }, { headers: TANPA_CACHE }),
);
