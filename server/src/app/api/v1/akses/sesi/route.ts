import { HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { AKSES_SESI, denganIzin } from "@/modul/akses/izin";

/** GET /api/v1/akses/sesi (kontrak `akses.periksaSesi`). Sesi berlaku dari peran apa pun. */
export const GET = denganIzin(AKSES_SESI, (_permintaan, { sesi }) =>
  Promise.resolve(Response.json(sesi.respons, { headers: HEADER_TANPA_CACHE })),
);
