import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { sesiAktif } from "@/modul/kasir/kasir";

/** GET /api/v1/kasir/sesi-aktif (kontrak `kasir.sesiKasirAktif`; KSR-01). Owner, Manager, Admin (KSR LIHAT). */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "LIHAT" }, async ({ db, sesi }) =>
  Response.json(await sesiAktif(db, sesi.respons.pengguna), { headers: TANPA_CACHE }),
);
