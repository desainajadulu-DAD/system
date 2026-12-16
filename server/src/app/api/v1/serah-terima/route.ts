import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { antreanSerahTerima } from "@/modul/serah-terima/baca";

/** GET /api/v1/serah-terima (kontrak `serah-terima.antreanSerahTerima`; TASK-054, SRT-05). SRT LIHAT; jalur mengikuti peran. */
export const GET = endpoint({ jenis: "modul", modul: "SRT", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) =>
  Response.json(await antreanSerahTerima(db, sesi.respons.pengguna, Object.fromEntries(new URL(permintaan.url).searchParams)), { headers: TANPA_CACHE }),
);
