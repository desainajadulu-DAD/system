import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ajukanPembatalan, bacaPratinjauPembatalan } from "@/modul/pesanan/pembatalan";

/** GET /api/v1/pesanan/{id}/pembatalan (kontrak `pembatalan-pesanan.pratinjauPembatalan`; TASK-043a; PSN-07). PSN KELOLA. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, sesi, params }) =>
  Response.json(await bacaPratinjauPembatalan(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);

/** POST /api/v1/pesanan/{id}/pembatalan (kontrak `pembatalan-pesanan.ajukanPembatalan`; TASK-043a; PSN-07). PSN KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await ajukanPembatalan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { status: 201, headers: TANPA_CACHE },
  ),
);
