import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarAntrean, PERAN_ANTREAN } from "@/modul/kasir/antrean";

/** GET /api/v1/kasir/antrean (kontrak `kasir.antreanKasir`; TASK-116). Staf toko menurut keputusan N42b. */
export const GET = endpoint({ jenis: "peran", peran: PERAN_ANTREAN }, async ({ db, sesi, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await daftarAntrean(db, sesi.respons.pengguna, kueri), { headers: TANPA_CACHE });
});
