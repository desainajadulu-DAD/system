import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ajukanRefund } from "@/modul/keuangan/koreksi/refund";

/** POST /api/v1/pesanan/{id}/refund (kontrak `pembayaran.ajukanRefund`; TASK-038; BYR-10). BYR KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "KELOLA" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await ajukanRefund(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { status: 201, headers: TANPA_CACHE },
  ),
);
