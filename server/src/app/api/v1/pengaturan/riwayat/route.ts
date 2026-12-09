import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { riwayatPengaturan } from "@/modul/pengaturan/baca";

/** GET /api/v1/pengaturan/riwayat (kontrak `pengaturan.riwayatPengaturan`; PGT-02). Hanya Owner (PGT LIHAT, N16). */
export const GET = endpoint({ jenis: "modul", modul: "PGT", tindakan: "LIHAT" }, async ({ db }) => {
  const riwayat = await riwayatPengaturan(db);
  return Response.json({ riwayat }, { headers: TANPA_CACHE });
});
