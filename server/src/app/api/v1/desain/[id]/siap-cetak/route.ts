import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { siapCetakDesain } from "@/modul/desain/simpan";

/** PUT /api/v1/desain/{id}/siap-cetak (kontrak `desain.siapCetakDesain`; TASK-051, DSN-05). */
export const PUT = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await siapCetakDesain(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    headers: TANPA_CACHE,
  }),
);
