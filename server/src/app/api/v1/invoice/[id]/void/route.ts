import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { voidInvoice } from "@/modul/keuangan/invoice/simpan";

/**
 * POST /api/v1/invoice/{id}/void (kontrak `invoice.voidInvoice`; TASK-035, BYR-02). BYR KELOLA. Invoice terbit hanya
 * di-void langsung oleh Owner; peran lain mendapat permintaan persetujuan dan memanggil lagi setelah disetujui.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(
    await voidInvoice(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), { perangkat: permintaan.headers.get("user-agent") }),
    { headers: TANPA_CACHE },
  ),
);
