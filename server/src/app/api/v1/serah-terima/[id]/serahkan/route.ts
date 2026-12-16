import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { serahkan } from "@/modul/serah-terima/simpan";

/** POST /api/v1/serah-terima/{id}/serahkan (kontrak `serah-terima.serahkan`; TASK-054, SRT-01 sampai SRT-04, U07). Hak kelola diperiksa layanan. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "SRT", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await serahkan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    status: 201,
    headers: TANPA_CACHE,
  }),
);
