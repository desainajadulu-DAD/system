import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bayarPelunasan } from "@/modul/kasir/pelunasan";

/** POST /api/v1/kasir/pelunasan/{id}/bayar (kontrak `kasir-pelunasan.bayarPelunasanKasir`; TASK-118). Kasir pemilik sesi (KSR KELOLA). */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "KELOLA" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(
    await bayarPelunasan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { status: 201, headers: TANPA_CACHE },
  ),
);
