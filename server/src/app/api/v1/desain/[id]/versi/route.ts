import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatVersiDesain } from "@/modul/desain/simpan";

/** POST /api/v1/desain/{id}/versi (kontrak `desain.buatVersiDesain`; TASK-051, DSN-02). Hak kelola diperiksa layanan. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await buatVersiDesain(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    status: 201,
    headers: TANPA_CACHE,
  }),
);
