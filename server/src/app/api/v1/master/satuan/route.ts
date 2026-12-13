import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarSatuan } from "@/modul/master/satuan";

/**
 * GET /api/v1/master/satuan (kontrak `master.daftarSatuan`; MST-01). Semua peran internal yang masuk boleh
 * membaca (TASK-019 langkah 3), karena satuan dipakai di pesanan, SPK, dan stok. Satuan baru ditambahkan
 * lewat migrasi setelah keputusan Owner (A3), bukan lewat layar.
 */
export const GET = endpoint({ jenis: "login" }, async ({ db }) => {
  const satuan = await daftarSatuan(db);
  return Response.json({ satuan }, { headers: TANPA_CACHE });
});
