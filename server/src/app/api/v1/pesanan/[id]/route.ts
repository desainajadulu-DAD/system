import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaDetailPesanan } from "@/modul/pesanan/baca";

/** GET /api/v1/pesanan/{id} (kontrak `pesanan.detailPesanan`; TASK-034). PSN LIHAT; angka uang hanya untuk BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await bacaDetailPesanan(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
