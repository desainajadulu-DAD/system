import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatTautanUnggahStaf } from "@/modul/tautan/unggah";

/** POST /api/v1/pesanan/{id}/tautan-unggah (kontrak `berkas.tautanUnggahBaru`; TASK-050). Hak kelola pesanan (PSN KELOLA). */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, sesi, params }) =>
  Response.json(await buatTautanUnggahStaf(db, sesi, params.id), { status: 201, headers: TANPA_CACHE }),
);
