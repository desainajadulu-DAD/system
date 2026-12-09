import { bacaJson, HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { denganIzin, hakAkses } from "@/modul/akses/izin";
import { cariJejakAudit } from "@/modul/audit/cari";

/**
 * POST /api/v1/jejak-audit/cari (kontrak `jejak-audit.cariJejakAudit`; APV-05).
 * Hanya Owner dan Manager: hak `APV SETUJUI` di matriks 0005 dipegang tepat kedua peran itu (keputusan terbuka N25).
 */
export const POST = denganIzin(hakAkses("APV", "SETUJUI"), async (permintaan, { db }) => {
  const hasil = await cariJejakAudit(db, await bacaJson(permintaan));
  return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
});
