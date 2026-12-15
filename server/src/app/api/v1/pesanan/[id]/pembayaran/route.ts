import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaKeuanganPesanan } from "@/modul/keuangan/pembayaran/baca";
import { catatPembayaran } from "@/modul/keuangan/pembayaran/catat";

/** GET /api/v1/pesanan/{id}/pembayaran (kontrak `pembayaran.keuanganPesanan`; TASK-036, BYR-11). BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await bacaKeuanganPesanan(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);

/** POST /api/v1/pesanan/{id}/pembayaran (kontrak `pembayaran.catatPembayaran`; TASK-036, BYR-04). BYR KELOLA. */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "BYR", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) =>
    Response.json(
      await catatPembayaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
        perangkat: permintaan.headers.get("user-agent"),
      }),
      { status: 201, headers: TANPA_CACHE },
    ),
);
