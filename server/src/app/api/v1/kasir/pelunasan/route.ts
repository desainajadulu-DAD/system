import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { cariPelunasan } from "@/modul/kasir/pelunasan";

/** GET /api/v1/kasir/pelunasan?q= (kontrak `kasir-pelunasan.cariPelunasanKasir`; TASK-118). KSR KELOLA. */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "KELOLA" }, async ({ db, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await cariPelunasan(db, kueri), { headers: TANPA_CACHE });
});
