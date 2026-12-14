import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { klienDariHeader, putuskanPenawaranPelanggan } from "@/modul/tautan/penawaran";

/** POST /api/v1/tautan/{kode}/penawaran/keputusan (kontrak `tautan-penawaran.keputusanPenawaranPelanggan`). */
export const POST = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan menyetujui atau menolak penawaran lewat tautan tanpa akun (TTS-04)." },
  async ({ db, permintaan, params }) => {
    const hasil = await putuskanPenawaranPelanggan(db, params.kode, await bacaJson(permintaan), klienDariHeader(permintaan.headers));
    return Response.json(hasil, { headers: TANPA_CACHE });
  },
);
