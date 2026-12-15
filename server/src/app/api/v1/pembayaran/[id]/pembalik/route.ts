import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { balikPembayaran } from "@/modul/keuangan/koreksi/pembalik";

/** POST /api/v1/pembayaran/{id}/pembalik (kontrak `pembayaran.balikPembayaran`; TASK-038). BYR SETUJUI. */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "SETUJUI" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await balikPembayaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { headers: TANPA_CACHE },
  ),
);
