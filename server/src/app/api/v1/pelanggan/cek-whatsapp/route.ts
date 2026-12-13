import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { cekWhatsappPelanggan } from "@/modul/pelanggan/pelanggan";

/** GET /api/v1/pelanggan/cek-whatsapp (kontrak `pelanggan.cekWhatsappPelanggan`; PLG-02). Peran dengan PLG LIHAT. */
export const GET = endpoint({ jenis: "modul", modul: "PLG", tindakan: "LIHAT" }, async ({ db, permintaan }) => {
  const kueri = Object.fromEntries(new URL(permintaan.url).searchParams);
  return Response.json(await cekWhatsappPelanggan(db, kueri), { headers: TANPA_CACHE });
});
