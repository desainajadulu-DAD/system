import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaTagihanPelunasan } from "@/modul/kasir/pelunasan";

/** GET /api/v1/kasir/pelunasan/{id} (kontrak `kasir-pelunasan.tagihanPelunasanKasir`; TASK-118). KSR KELOLA. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "KELOLA" }, async ({ db, params }) =>
  Response.json(await bacaTagihanPelunasan(db, params.id), { headers: TANPA_CACHE }),
);
