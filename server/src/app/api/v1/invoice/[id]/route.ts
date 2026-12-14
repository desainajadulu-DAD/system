import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaInvoice } from "@/modul/keuangan/invoice/baca";

/** GET /api/v1/invoice/{id} (kontrak `invoice.detailInvoice`; TASK-035). BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, params }) =>
  Response.json(await bacaInvoice(db, params.id), { headers: TANPA_CACHE }),
);
