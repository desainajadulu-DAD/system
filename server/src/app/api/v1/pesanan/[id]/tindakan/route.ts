import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { jalankanTindakanPesanan } from "@/modul/pesanan/simpan";

/**
 * POST /api/v1/pesanan/{id}/tindakan (kontrak `pesanan.tindakanPesanan`; TASK-034, PSN-02, PSN-04).
 * Pintu masuk PSN LIHAT; hak tiap tindakan (PSN, DSN, SPK, atau QC KELOLA) diperiksa layanan.
 */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "PSN", tindakan: "LIHAT" },
  async ({ db, sesi, permintaan, params }) =>
    Response.json(await jalankanTindakanPesanan(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan)), { headers: TANPA_CACHE }),
);
