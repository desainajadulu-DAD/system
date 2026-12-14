import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { tautanBaruPenawaran } from "@/modul/tautan/penawaran";

/** POST /api/v1/penawaran/{id}/tautan-baru (kontrak `penawaran.tautanBaruPenawaran`). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PNW", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const hasil = await tautanBaruPenawaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    });
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
