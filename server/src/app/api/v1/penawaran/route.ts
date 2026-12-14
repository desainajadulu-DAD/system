import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatPenawaran } from "@/modul/penjualan/penawaran/simpan";

/** POST /api/v1/penawaran (kontrak `penawaran.buatPenawaran`). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint({ jenis: "modul", modul: "PNW", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) => {
  const hasil = await buatPenawaran(db, sesi.respons.pengguna, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});
