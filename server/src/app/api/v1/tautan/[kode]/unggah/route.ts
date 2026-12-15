import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { klienDariHeader } from "@/modul/tautan/penawaran";
import { bacaUnggahPelanggan, unggahBerkasPelanggan } from "@/modul/tautan/unggah";

/** GET /api/v1/tautan/{kode}/unggah (kontrak `berkas.bacaUnggahPelanggan`; TASK-050). */
export const GET = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan membuka halaman unggah file asli lewat tautan berkode acak (DSN-01, TTS-06)." },
  async ({ db, permintaan, params }) =>
    Response.json(await bacaUnggahPelanggan(db, params.kode, klienDariHeader(permintaan.headers)), { headers: TANPA_CACHE }),
);

/** POST /api/v1/tautan/{kode}/unggah (kontrak `berkas.unggahBerkasPelanggan`): satu berkas biner per permintaan. */
export const POST = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan mengirim file asli tanpa kompresi WhatsApp lewat tautan berkode acak (DSN-01)." },
  async ({ db, permintaan, params }) =>
    Response.json(await unggahBerkasPelanggan(db, params.kode, permintaan, klienDariHeader(permintaan.headers)), {
      headers: TANPA_CACHE,
    }),
);
