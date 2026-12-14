import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { laporanKasirHarian } from "@/modul/kasir/laporan";

/**
 * GET /api/v1/laporan/kasir-harian (kontrak `laporan-kasir.laporanKasirHarian`; TASK-119). Gerbang KSR SETUJUI
 * (pemverifikasi tutup kasir: Owner dan Manager); layanan juga memeriksa LAP LIHAT.
 */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "SETUJUI" }, async ({ db, sesi, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await laporanKasirHarian(db, sesi.respons.pengguna, kueri), { headers: TANPA_CACHE });
});
