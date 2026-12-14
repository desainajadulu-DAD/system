import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { terbitkanInvoice } from "@/modul/keuangan/invoice/simpan";

/** POST /api/v1/invoice/{id}/terbit (kontrak `invoice.terbitkanInvoice`; TASK-035, BYR-01, BYR-03). BYR KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(
    await terbitkanInvoice(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }),
    { headers: TANPA_CACHE },
  ),
);
