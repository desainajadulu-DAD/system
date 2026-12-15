import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { catatDana, daftarDana } from "@/modul/keuangan/pembayaran/dana";

/** GET /api/v1/dana-belum-teridentifikasi (kontrak `dana-belum-teridentifikasi.daftarDanaBelumTeridentifikasi`; TASK-036). BYR LIHAT. */
export const GET = endpoint({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) =>
  Response.json(await daftarDana(db, sesi.respons.pengguna, Object.fromEntries(new URL(permintaan.url).searchParams)), {
    headers: TANPA_CACHE,
  }),
);

/** POST /api/v1/dana-belum-teridentifikasi (kontrak `catatDanaBelumTeridentifikasi`; TASK-036, BYR-08). BYR KELOLA. */
export const POST = endpoint({ jenis: "modul", modul: "BYR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) =>
  Response.json(
    await catatDana(db, sesi.respons.pengguna, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    {
      status: 201,
      headers: TANPA_CACHE,
    },
  ),
);
