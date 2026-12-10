import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { blokirPengguna } from "@/modul/akses/sesi";

/** POST /api/v1/pengguna/{id}/blokir — blokir akun dan cabut semua sesinya (AKS-04). Kelola akun hanya Owner (N16, matriks AKS). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "AKS", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const pengguna = await blokirPengguna(db, sesi.penggunaId, params.id, await bacaJson(permintaan));
    return Response.json({ pengguna }, { headers: TANPA_CACHE });
  },
);
