import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaPerubahanOrder, catatPerubahanOrder } from "@/modul/pesanan/perubahan";

/**
 * GET /api/v1/pesanan/{id}/perubahan (kontrak `perubahan-order.bacaPerubahanOrder`; TASK-043b; PSN-06). PSN LIHAT;
 * data uang hanya untuk peran yang boleh melihat pembayaran.
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await bacaPerubahanOrder(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);

/** POST /api/v1/pesanan/{id}/perubahan (kontrak `perubahan-order.catatPerubahanOrder`; TASK-043b; PSN-06). PSN KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await catatPerubahanOrder(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { status: 201, headers: TANPA_CACHE },
  ),
);
