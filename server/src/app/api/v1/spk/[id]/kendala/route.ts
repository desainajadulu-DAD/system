import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { catatKendalaSpk } from "@/modul/produksi/simpan";

/** POST /api/v1/spk/{id}/kendala (kontrak `spk.kendalaSpk`; TASK-052, SPK-04). Pintu masuk SPK LIHAT; hak kelola diperiksa layanan. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "SPK", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await catatKendalaSpk(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }), {
    status: 201,
    headers: TANPA_CACHE,
  }),
);
