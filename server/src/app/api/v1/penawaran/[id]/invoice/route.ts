import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarInvoicePenawaran } from "@/modul/keuangan/invoice/baca";
import { buatInvoice } from "@/modul/keuangan/invoice/simpan";

/** GET /api/v1/penawaran/{id}/invoice (kontrak `invoice.daftarInvoicePenawaran`; TASK-035). BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, params }) =>
  Response.json(await daftarInvoicePenawaran(db, params.id), { headers: TANPA_CACHE }),
);

/** POST /api/v1/penawaran/{id}/invoice (kontrak `invoice.buatInvoice`; TASK-035, BYR-01). BYR KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(
    await buatInvoice(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }),
    { status: 201, headers: TANPA_CACHE },
  ),
);
