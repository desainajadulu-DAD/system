import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { cariAudit } from "@/modul/audit/layanan";

/** GET /api/v1/audit — cari jejak audit per orang, objek, dan rentang tanggal; hanya Owner dan Manager (APV-05). */
export const GET = endpoint({ jenis: "peran", peran: ["OWNER", "MANAGER"] }, async ({ db, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await cariAudit(db, kueri), { headers: TANPA_CACHE });
});
