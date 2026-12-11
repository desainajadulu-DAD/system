import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarPengaturan } from "@/modul/pengaturan/baca";

/** GET /api/v1/pengaturan (kontrak `pengaturan.daftarPengaturan`; PGT-01). Hanya Owner (PGT LIHAT, N16). */
export const GET = endpoint({ jenis: "modul", modul: "PGT", tindakan: "LIHAT" }, async ({ db }) => {
  const pengaturan = await daftarPengaturan(db, new Date());
  return Response.json({ pengaturan }, { headers: TANPA_CACHE });
});
