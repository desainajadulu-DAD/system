import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { PERAN_ANTREAN, ubahTahapAntrean } from "@/modul/kasir/antrean";

/** POST /api/v1/kasir/antrean/{nomor}/tahap (kontrak `kasir.ubahTahapAntreanKasir`; TASK-116). Staf toko (N42b). */
export const POST = endpoint<{ nomor: string }>({ jenis: "peran", peran: PERAN_ANTREAN }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await ubahTahapAntrean(db, sesi.respons.pengguna, params.nomor, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
