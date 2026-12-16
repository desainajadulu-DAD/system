import { skemaKueriAntreanDesain } from "@/kontrak/desain/kontrak";
import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { antreanDesain } from "@/modul/desain/baca";
import { validasi } from "@/umum/galat";

/** GET /api/v1/desain (kontrak `desain.antreanDesain`; TASK-051, DSN-02). DSN LIHAT. */
export const GET = endpoint({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) => {
  const kueri = validasi(skemaKueriAntreanDesain, Object.fromEntries(new URL(permintaan.url).searchParams));
  return Response.json(await antreanDesain(db, sesi.respons.pengguna, kueri), { headers: TANPA_CACHE });
});
