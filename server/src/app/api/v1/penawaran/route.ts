import { skemaKueriDaftarPenawaran } from "@/kontrak/penawaran/kontrak";
import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { daftarPenawaran } from "@/modul/penjualan/penawaran/daftar";
import { buatPenawaran } from "@/modul/penjualan/penawaran/simpan";
import { validasi } from "@/umum/galat";

/** POST /api/v1/penawaran (kontrak `penawaran.buatPenawaran`). Owner dan Admin (PNW KELOLA). */
export const POST = endpoint({ jenis: "modul", modul: "PNW", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) => {
  const hasil = await buatPenawaran(db, sesi.respons.pengguna, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});

/** GET /api/v1/penawaran (kontrak `penawaran.daftarPenawaran`; TASK-042a). Owner, Manager, dan Admin (PNW LIHAT). */
export const GET = endpoint({ jenis: "modul", modul: "PNW", tindakan: "LIHAT" }, async ({ db, permintaan }) => {
  const kueri = validasi(skemaKueriDaftarPenawaran, Object.fromEntries(new URL(permintaan.url).searchParams));
  return Response.json(await daftarPenawaran(db, kueri), { headers: TANPA_CACHE });
});
