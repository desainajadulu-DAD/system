import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatTransaksiKasir } from "@/modul/kasir/kasir";

/** POST /api/v1/kasir/transaksi (kontrak `kasir.buatTransaksiKasir`; KSR-02, KSR-03). Kasir pemilik sesi (KSR KELOLA). */
export const POST = endpoint({ jenis: "modul", modul: "KSR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) => {
  const hasil = await buatTransaksiKasir(db, sesi.respons.pengguna, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});
