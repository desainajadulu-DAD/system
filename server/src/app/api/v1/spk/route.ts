import { skemaKueriAntreanSpk } from "@/kontrak/spk/kontrak";
import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { antreanSpk } from "@/modul/produksi/baca";
import { validasi } from "@/umum/galat";

/** GET /api/v1/spk (kontrak `spk.antreanSpk`; TASK-052, SPK-03). SPK LIHAT; tab mengikuti peran pelaku. */
export const GET = endpoint({ jenis: "modul", modul: "SPK", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) => {
  const kueri = validasi(skemaKueriAntreanSpk, Object.fromEntries(new URL(permintaan.url).searchParams));
  return Response.json(await antreanSpk(db, sesi.respons.pengguna, kueri), { headers: TANPA_CACHE });
});
