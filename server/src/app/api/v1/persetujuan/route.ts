import { HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { daftarPersetujuan } from "@/modul/persetujuan/baca";

/**
 * GET /api/v1/persetujuan (kontrak `persetujuan.daftarPersetujuan`; APV-01). Owner, Manager, dan Admin (APV LIHAT,
 * N16); Admin hanya menerima permintaan yang ia ajukan.
 */
export const GET = denganIzin(hakAkses("APV", "LIHAT"), async (_permintaan, { db, sesi }) => {
  const permintaan = await daftarPersetujuan(db, sesi.pelaku);
  return Response.json({ permintaan }, { headers: HEADER_TANPA_CACHE });
});
