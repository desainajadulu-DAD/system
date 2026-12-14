import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { transaksiSesi } from "@/modul/kasir/void";

/** GET /api/v1/kasir/sesi/{id}/transaksi (kontrak `kasir-void.transaksiSesiKasir`; TASK-117). KSR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await transaksiSesi(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
