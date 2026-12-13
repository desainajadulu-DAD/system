import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatPelanggan, daftarPelanggan } from "@/modul/pelanggan/pelanggan";

/** GET /api/v1/pelanggan (kontrak `pelanggan.daftarPelanggan`; PLG-01). Owner, Manager, Admin (PLG LIHAT). */
export const GET = endpoint({ jenis: "modul", modul: "PLG", tindakan: "LIHAT" }, async ({ db, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await daftarPelanggan(db, kueri), { headers: TANPA_CACHE });
});

/** POST /api/v1/pelanggan (kontrak `pelanggan.buatPelanggan`; PLG-01 sampai PLG-03). Owner dan Admin (PLG KELOLA). */
export const POST = endpoint({ jenis: "modul", modul: "PLG", tindakan: "KELOLA" }, async ({ db, sesi, permintaan }) => {
  const hasil = await buatPelanggan(db, sesi.respons.pengguna, await bacaJson(permintaan));
  return Response.json(hasil, { status: 201, headers: TANPA_CACHE });
});
