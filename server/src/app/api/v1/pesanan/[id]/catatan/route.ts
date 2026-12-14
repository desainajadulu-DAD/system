import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { ubahCatatanPesanan } from "@/modul/pesanan/simpan";

/** PUT /api/v1/pesanan/{id}/catatan (kontrak `pesanan.ubahCatatanPesanan`; TASK-034). PSN KELOLA. */
export const PUT = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PSN", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) =>
    Response.json(await ubahCatatanPesanan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
