import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { cocokkanDana } from "@/modul/keuangan/pembayaran/dana";

/** POST /api/v1/dana-belum-teridentifikasi/{id}/cocokkan (kontrak `cocokkanDanaBelumTeridentifikasi`; TASK-036, R16). BYR KELOLA. */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "BYR", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) =>
    Response.json(
      await cocokkanDana(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
        perangkat: permintaan.headers.get("user-agent"),
      }),
      { headers: TANPA_CACHE },
    ),
);
