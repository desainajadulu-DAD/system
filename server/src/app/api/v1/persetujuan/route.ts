import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarPersetujuan } from "@/modul/persetujuan/baca";

/**
 * GET /api/v1/persetujuan (kontrak `persetujuan.daftarPersetujuan`; APV-01; TASK-016). Owner, Manager, dan Admin
 * (APV LIHAT, N16); Admin hanya menerima permintaan yang ia ajukan.
 */
export const GET = endpoint({ jenis: "modul", modul: "APV", tindakan: "LIHAT" }, async ({ db, sesi }) =>
  Response.json({ permintaan: await daftarPersetujuan(db, sesi.respons.pengguna) }, { headers: TANPA_CACHE }),
);
