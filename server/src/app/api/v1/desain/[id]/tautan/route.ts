import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatTautanDesainStaf, tautanDesainStaf } from "@/modul/desain/simpan";

/** GET /api/v1/desain/{id}/tautan (kontrak `desain.tautanDesain`; TASK-051). DSN LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, params }) =>
  Response.json(await tautanDesainStaf(db, params.id), { headers: TANPA_CACHE }),
);

/** POST /api/v1/desain/{id}/tautan (kontrak `desain.buatTautanDesain`): tautan baru, tautan lama dicabut. DSN KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "KELOLA" }, async ({ db, sesi, params }) =>
  Response.json(await buatTautanDesainStaf(db, sesi.respons.pengguna, params.id), { status: 201, headers: TANPA_CACHE }),
);
