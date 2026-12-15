import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarPembayaran } from "@/modul/keuangan/pembayaran/daftar";

/** GET /api/v1/pembayaran (kontrak `pembayaran.daftarPembayaran`; TASK-038). BYR LIHAT. */
export const GET = endpoint({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, sesi, permintaan }) =>
  Response.json(await daftarPembayaran(db, sesi.respons.pengguna, Object.fromEntries(new URL(permintaan.url).searchParams)), {
    headers: TANPA_CACHE,
  }),
);
