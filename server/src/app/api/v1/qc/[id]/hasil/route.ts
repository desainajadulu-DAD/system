import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { simpanHasilQc } from "@/modul/qc/simpan";

/** POST /api/v1/qc/{id}/hasil (kontrak `qc.hasilQc`; TASK-053, QC-03). Pintu masuk QC LIHAT; hak kelola diperiksa layanan. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "QC", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await simpanHasilQc(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    headers: TANPA_CACHE,
  }),
);
