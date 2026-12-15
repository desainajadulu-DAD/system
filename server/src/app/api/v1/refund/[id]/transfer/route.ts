import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { catatTransferRefund } from "@/modul/keuangan/koreksi/refund";

/** POST /api/v1/refund/{id}/transfer (kontrak `pembayaran.catatTransferRefund`; TASK-038; BYR-10). BYR SETUJUI. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "SETUJUI" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await catatTransferRefund(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { headers: TANPA_CACHE },
  ),
);
