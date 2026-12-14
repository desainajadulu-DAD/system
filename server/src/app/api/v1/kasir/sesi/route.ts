import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bukaKasir } from "@/modul/kasir/kasir";

/** POST /api/v1/kasir/sesi (kontrak `kasir.bukaKasir`; KSR-01). Owner dan Admin (KSR KELOLA). */
export const POST = endpoint({ jenis: "modul", modul: "KSR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) => {
  const hasil = await bukaKasir(db, sesi.respons.pengguna, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});
