import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { jalankanPembatalan } from "@/modul/pesanan/pembatalan";

/** POST /api/v1/pesanan/{id}/pembatalan/jalankan (kontrak `pembatalan-pesanan.jalankanPembatalan`; TASK-043a). PSN KELOLA. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await jalankanPembatalan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { headers: TANPA_CACHE },
  ),
);
