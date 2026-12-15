import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaDana } from "@/modul/keuangan/pembayaran/dana";

/** GET /api/v1/dana-belum-teridentifikasi/{id} (kontrak `detailDanaBelumTeridentifikasi`; TASK-036). BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await bacaDana(db, sesi.respons.pengguna, params.id), {
    headers: TANPA_CACHE,
  }),
);
