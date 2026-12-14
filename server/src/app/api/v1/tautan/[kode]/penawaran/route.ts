import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaPenawaranPelanggan, klienDariHeader } from "@/modul/tautan/penawaran";

/** GET /api/v1/tautan/{kode}/penawaran (kontrak `tautan-penawaran.penawaranPelanggan`). */
export const GET = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan membuka penawaran lewat tautan berkode acak tanpa akun (TTS-01)." },
  async ({ db, permintaan, params }) => {
    const { penawaran } = await bacaPenawaranPelanggan(db, params.kode, klienDariHeader(permintaan.headers));
    return Response.json({ penawaran }, { headers: { ...TANPA_CACHE, "X-Robots-Tag": "noindex" } });
  },
);
