import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ajukanVoid } from "@/modul/kasir/void";

/**
 * POST /api/v1/kasir/transaksi/{id}/void (kontrak `kasir-void.ajukanVoidKasir`; TASK-117, N21). Gerbang KSR LIHAT;
 * layanan mewajibkan KSR SETUJUI, atau KSR KELOLA untuk sesi yang dibuka pengaju sendiri.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "KSR", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) => {
  const hasil = await ajukanVoid(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});
