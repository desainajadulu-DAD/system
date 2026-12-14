import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { putuskanVoid } from "@/modul/kasir/void";

/** POST /api/v1/kasir/void/{id}/keputusan (kontrak `kasir-void.putuskanVoidKasir`; TASK-117, N21). KSR SETUJUI. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "SETUJUI" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await putuskanVoid(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
