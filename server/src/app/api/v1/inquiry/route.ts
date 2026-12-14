import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatInquiry } from "@/modul/penjualan/inquiry";

/** POST /api/v1/inquiry (kontrak `penawaran.buatInquiry`; PSN-10, PNW-01). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint({ jenis: "modul", modul: "PNW", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) => {
  const hasil = await buatInquiry(db, sesi.respons.pengguna, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});
