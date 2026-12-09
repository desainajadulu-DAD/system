import { HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { daftarPengaturan } from "@/modul/pengaturan/baca";

/** GET /api/v1/pengaturan (kontrak `pengaturan.daftarPengaturan`; PGT-01). Hanya Owner (PGT LIHAT, N16). */
export const GET = denganIzin(hakAkses("PGT", "LIHAT"), async (_permintaan, { db }) => {
  const pengaturan = await daftarPengaturan(db, new Date());
  return Response.json({ pengaturan }, { headers: HEADER_TANPA_CACHE });
});
