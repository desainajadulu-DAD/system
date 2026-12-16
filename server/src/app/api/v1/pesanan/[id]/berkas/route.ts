import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { berkasPesananStaf } from "@/modul/tautan/unggah";

/** GET /api/v1/pesanan/{id}/berkas (kontrak `berkas.berkasPesanan`; TASK-050). Hak lihat desain (DSN LIHAT). */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await berkasPesananStaf(db, sesi, params.id), { headers: TANPA_CACHE }),
);
