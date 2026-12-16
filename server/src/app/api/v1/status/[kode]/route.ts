import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaStatusPublik } from "@/modul/status-pesanan/layanan";
import { klienDariHeader } from "@/modul/tautan/penawaran";

/** GET /api/v1/status/{kode} (kontrak `status-pesanan.statusPesanan`; TASK-058). */
export const GET = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan melihat status pesanannya lewat tautan berkode acak tanpa akun (TTS-01, TTS-06)." },
  async ({ db, permintaan, params }) =>
    Response.json(await bacaStatusPublik(db, params.kode, klienDariHeader(permintaan.headers)), { headers: TANPA_CACHE }),
);
