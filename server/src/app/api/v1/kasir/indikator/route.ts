import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { indikatorKasir } from "@/modul/kasir/kasir";

/** GET /api/v1/kasir/indikator (kontrak `kasir.indikatorKasir`; KSR-05). Owner, Manager, Admin (KSR LIHAT). */
export const GET = endpoint({ jenis: "modul", modul: "KSR", tindakan: "LIHAT" }, async ({ db }) =>
  Response.json(await indikatorKasir(db), { headers: TANPA_CACHE }),
);
