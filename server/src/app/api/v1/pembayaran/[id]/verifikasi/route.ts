import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { verifikasiPembayaran } from "@/modul/keuangan/pembayaran/verifikasi";

/** POST /api/v1/pembayaran/{id}/verifikasi (kontrak `pembayaran.verifikasiPembayaran`; TASK-037). BYR SETUJUI. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "SETUJUI" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await verifikasiPembayaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { headers: TANPA_CACHE },
  ),
);
