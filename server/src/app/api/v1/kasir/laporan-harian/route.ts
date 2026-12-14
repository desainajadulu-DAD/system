import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { laporanHarianKasir } from "@/modul/kasir/laporan";

/** GET /api/v1/kasir/laporan-harian?tanggal= (kontrak `kasir-laporan.laporanHarianKasir`; TASK-119). Owner dan Manager (KSR SETUJUI). */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "SETUJUI" }, async ({ db, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await laporanHarianKasir(db, kueri), { headers: TANPA_CACHE });
});
