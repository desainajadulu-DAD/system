import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarVoid } from "@/modul/kasir/void";

/** GET /api/v1/kasir/void (kontrak `kasir-void.daftarVoidKasir`; TASK-117). KSR LIHAT. */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await daftarVoid(db, sesi.respons.pengguna, kueri), { headers: TANPA_CACHE });
});
