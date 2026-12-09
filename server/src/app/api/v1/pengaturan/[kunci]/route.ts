import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";

/** PUT /api/v1/pengaturan/{kunci} (kontrak `pengaturan.ubahPengaturan`; PGT-02). Hanya Owner (PGT KELOLA, N16). */
export const PUT = endpoint<{ kunci: string }>(
  { jenis: "modul", modul: "PGT", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) => {
    const pengaturan = await ubahPengaturan(db, { id: sesi.penggunaId }, params.kunci, await bacaJson(permintaan));
    return Response.json({ pengaturan }, { headers: TANPA_CACHE });
  },
);
