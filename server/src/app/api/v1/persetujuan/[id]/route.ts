import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailPersetujuan } from "@/modul/persetujuan/baca";

/** GET /api/v1/persetujuan/{id} (kontrak `persetujuan.detailPersetujuan`; APV-02; TASK-016). APV LIHAT (N16). */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "APV", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json({ permintaan: await detailPersetujuan(db, sesi.respons.pengguna, params.id) }, { headers: TANPA_CACHE }),
);
