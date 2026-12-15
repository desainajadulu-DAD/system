import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaDetailRefund } from "@/modul/keuangan/koreksi/refund-baca";

/** GET /api/v1/refund/{id} (kontrak `pembayaran.detailRefund`; TASK-038). BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await bacaDetailRefund(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
