import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bukaBlokirPengguna } from "@/modul/akses/sesi";

/** POST /api/v1/pengguna/{id}/buka-blokir — aktifkan lagi akun yang diblokir. Kelola akun hanya Owner (N16, matriks AKS). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "AKS", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const pengguna = await bukaBlokirPengguna(db, sesi.penggunaId, params.id, await bacaJson(permintaan));
    return Response.json({ pengguna }, { headers: TANPA_CACHE });
  },
);
