import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { eksporLaporanHarianKasir } from "@/modul/kasir/laporan";

/**
 * GET /api/v1/kasir/laporan-harian/ekspor?tanggal= — laporan harian kasir sebagai CSV untuk spreadsheet (TASK-119).
 * Isinya dibuat dari respons kontrak `kasir-laporan.laporanHarianKasir`. Owner dan Manager (KSR SETUJUI); dicatat di
 * jejak audit.
 */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "SETUJUI" }, async ({ db, sesi, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  const { tanggal, csv } = await eksporLaporanHarianKasir(db, sesi.respons.pengguna, kueri, {
    perangkat: permintaan.headers.get("user-agent"),
  });
  return new Response(csv, {
    headers: {
      ...TANPA_CACHE,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-kasir-${tanggal}.csv"`,
    },
  });
});
