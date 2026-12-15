import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { jawabKlarifikasiSpk } from "@/modul/produksi/simpan";

/** POST /api/v1/spk/{id}/klarifikasi/jawab (kontrak `spk.jawabKlarifikasiSpk`; TASK-052, SPK-06). Pintu masuk SPK LIHAT; hak kelola diperiksa layanan. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "SPK", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await jawabKlarifikasiSpk(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    status: 200,
    headers: TANPA_CACHE,
  }),
);
