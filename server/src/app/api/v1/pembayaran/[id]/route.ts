import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaDetailPembayaran } from "@/modul/keuangan/pembayaran/baca";

/** GET /api/v1/pembayaran/{id} (kontrak `pembayaran.detailPembayaran`; TASK-036). BYR LIHAT. */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, sesi, params }) =>
  Response.json(await bacaDetailPembayaran(db, sesi.respons.pengguna, params.id), { headers: TANPA_CACHE }),
);
