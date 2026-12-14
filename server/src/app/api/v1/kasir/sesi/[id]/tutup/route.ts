import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { tutupKasir } from "@/modul/kasir/kasir";

/** POST /api/v1/kasir/sesi/{id}/tutup (kontrak `kasir.tutupKasir`; KSR-06). Kasir pemilik sesi (KSR KELOLA). */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await tutupKasir(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
