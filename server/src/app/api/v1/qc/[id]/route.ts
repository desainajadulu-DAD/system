import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { detailQc } from "@/modul/qc/baca";

/** GET /api/v1/qc/{id} (kontrak `qc.detailQc`; TASK-053, QC-01). QC LIHAT; jalur mengikuti peran pelaku. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "QC", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await detailQc(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
