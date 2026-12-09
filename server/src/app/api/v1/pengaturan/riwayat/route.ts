import { HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { riwayatPengaturan } from "@/modul/pengaturan/baca";

/** GET /api/v1/pengaturan/riwayat (kontrak `pengaturan.riwayatPengaturan`; PGT-02). Hanya Owner (PGT LIHAT, N16). */
export const GET = denganIzin(hakAkses("PGT", "LIHAT"), async (_permintaan, { db }) => {
  const riwayat = await riwayatPengaturan(db);
  return Response.json({ riwayat }, { headers: HEADER_TANPA_CACHE });
});
