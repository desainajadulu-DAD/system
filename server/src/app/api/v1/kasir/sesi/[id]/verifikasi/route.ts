import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { verifikasiTutupKasir } from "@/modul/kasir/kasir";

/**
 * POST /api/v1/kasir/sesi/{id}/verifikasi (kontrak `kasir.verifikasiTutupKasir`; KSR-06).
 * Owner dan Manager (KSR SETUJUI), bukan kasir yang menutup sesi itu.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "SETUJUI" }, async ({ db, sesi, permintaan, params }) =>
  Response.json(await verifikasiTutupKasir(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
