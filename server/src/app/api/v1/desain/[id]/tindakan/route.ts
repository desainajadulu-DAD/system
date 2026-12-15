import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { tindakanDesain } from "@/modul/desain/simpan";

/** POST /api/v1/desain/{id}/tindakan (kontrak `desain.tindakanDesain`; TASK-051, DSN-02, DSN-03). */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await tindakanDesain(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    headers: TANPA_CACHE,
  }),
);
