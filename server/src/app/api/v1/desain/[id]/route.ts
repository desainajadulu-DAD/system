import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailDesain } from "@/modul/desain/baca";

/** GET /api/v1/desain/{id} (kontrak `desain.detailDesain`; TASK-051). DSN LIHAT; tindakan hanya untuk DSN KELOLA. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await detailDesain(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
