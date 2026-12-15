import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { putuskanDesainPelanggan } from "@/modul/desain/pelanggan";
import { klienDariHeader } from "@/modul/tautan/penawaran";

/** POST /api/v1/tautan/{kode}/desain/keputusan (kontrak `desain-pelanggan.keputusanDesainPelanggan`; TASK-051, DSN-04). */
export const POST = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan menyetujui draf desain atau meminta revisi lewat tautan tanpa akun (DSN-02, DSN-04)." },
  async ({ db, permintaan, params }) =>
    Response.json(await putuskanDesainPelanggan(db, params.kode, await bacaJson(permintaan), klienDariHeader(permintaan.headers)), {
      headers: TANPA_CACHE,
    }),
);
