import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { lihatDesainPelanggan } from "@/modul/desain/pelanggan";
import { klienDariHeader } from "@/modul/tautan/penawaran";

/** GET /api/v1/tautan/{kode}/desain (kontrak `desain-pelanggan.lihatDesainPelanggan`; TASK-051). */
export const GET = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan melihat draf desain lewat tautan berkode acak tanpa akun (DSN-02)." },
  async ({ db, permintaan, params }) =>
    Response.json(await lihatDesainPelanggan(db, params.kode, klienDariHeader(permintaan.headers)), { headers: TANPA_CACHE }),
);
