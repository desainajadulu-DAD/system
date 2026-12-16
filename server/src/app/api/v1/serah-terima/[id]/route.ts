import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailSerahTerima } from "@/modul/serah-terima/baca";

/** GET /api/v1/serah-terima/{id} (kontrak `serah-terima.detailSerahTerima`; TASK-054). Tanpa nominal uang. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "SRT", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await detailSerahTerima(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
