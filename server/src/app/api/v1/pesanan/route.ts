import { skemaKueriDaftarPesanan } from "@/kontrak/pesanan/kontrak";
import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarPesanan } from "@/modul/pesanan/baca";
import { validasi } from "@/umum/galat";

/** GET /api/v1/pesanan (kontrak `pesanan.daftarPesanan`; TASK-034, PSN-09). PSN LIHAT; angka uang hanya untuk BYR LIHAT. */
export const GET = endpoint({ jenis: "modul", modul: "PSN", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) => {
  const kueri = validasi(skemaKueriDaftarPesanan, Object.fromEntries(new URL(permintaan.url).searchParams));
  return Response.json(await daftarPesanan(db, sesi.respons.pengguna, kueri), { headers: TANPA_CACHE });
});
