import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { antreanQc } from "@/modul/qc/baca";

/** GET /api/v1/qc (kontrak `qc.antreanQc`; TASK-053, QC-02). QC LIHAT; jalur mengikuti peran pelaku. */
export const GET = endpoint({ jenis: "modul", modul: "QC", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) =>
  Response.json(await antreanQc(db, sesi.respons.pengguna, Object.fromEntries(new URL(permintaan.url).searchParams)), { headers: TANPA_CACHE }),
);
