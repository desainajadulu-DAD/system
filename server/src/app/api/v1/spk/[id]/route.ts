import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailSpk } from "@/modul/produksi/baca";

/** GET /api/v1/spk/{id} (kontrak `spk.detailSpk`; TASK-052, SPK-02). SPK LIHAT; jalur mengikuti peran pelaku. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "SPK", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await detailSpk(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
