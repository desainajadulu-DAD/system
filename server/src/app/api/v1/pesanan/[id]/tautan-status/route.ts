import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatTautanStatusStaf, tautanStatusStaf } from "@/modul/status-pesanan/layanan";

/**
 * Tautan status pesanan untuk staf (kontrak `status-pesanan.tautanStatusPesanan` dan `tautanStatusBaru`; TASK-058; TTS-01).
 * Hak kelola pesanan (PSN KELOLA) untuk melihat juga, karena halaman status menampilkan angka uang pesanan.
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, params }) =>
  Response.json(await tautanStatusStaf(db, params.id), { headers: TANPA_CACHE }),
);

export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "KELOLA" }, async ({ db, sesi, params }) =>
  Response.json(await buatTautanStatusStaf(db, sesi, params.id), { status: 201, headers: TANPA_CACHE }),
);
