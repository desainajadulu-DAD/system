import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";

/** POST /api/v1/penawaran/{id}/pesanan (kontrak `pesanan.buatPesananDariPenawaran`; TASK-034, PSN-01). PSN KELOLA. */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PSN", tindakan: "KELOLA" },
  async ({ db, sesi, permintaan, params }) =>
    Response.json(await buatPesananDariPenawaran(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan)), {
      status: 201,
      headers: TANPA_CACHE,
    }),
);
