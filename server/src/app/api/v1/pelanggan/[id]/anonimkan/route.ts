import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { anonimkanPelanggan } from "@/modul/pelanggan/pelanggan";

/**
 * POST /api/v1/pelanggan/{id}/anonimkan (kontrak `pelanggan.anonimkanPelanggan`; PLG-05).
 * Hanya Owner (keputusan N34): tindakan ini menghapus data pribadi dan tidak bisa dibatalkan.
 */
export const POST = endpoint<{ id: string }>({ jenis: "peran", peran: ["OWNER"] }, async ({ db, sesi, permintaan, params }) => {
  const hasil = await anonimkanPelanggan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan));
  return Response.json(hasil, { headers: TANPA_CACHE });
});
