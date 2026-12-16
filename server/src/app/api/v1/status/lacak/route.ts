import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { lacakStatus } from "@/modul/status-pesanan/layanan";
import { klienDariHeader } from "@/modul/tautan/penawaran";

/** POST /api/v1/status/lacak (kontrak `status-pesanan.lacakPesanan`; TASK-058). */
export const POST = endpoint(
  { jenis: "publik", alasan: "Pelanggan yang kehilangan tautan melacak pesanan dengan nomor pesanan dan 4 angka WhatsApp (TTS-06)." },
  async ({ db, permintaan }) =>
    Response.json(await lacakStatus(db, await bacaJson(permintaan), klienDariHeader(permintaan.headers)), { headers: TANPA_CACHE }),
);
