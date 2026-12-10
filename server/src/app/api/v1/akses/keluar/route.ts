import { ambilToken, hapusCookieSesi, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { keluar } from "@/modul/akses/sesi";

/** POST /api/v1/akses/keluar — akhiri sesi di perangkat ini; selalu berhasil dan menghapus cookie sesi. */
export const POST = endpoint(
  { jenis: "publik", alasan: "Keluar harus selalu berhasil, termasuk saat sesinya sudah berakhir atau dicabut." },
  async ({ db, permintaan }) => {
    const hasil = await keluar(db, ambilToken(permintaan));
    return Response.json(hasil, { headers: { ...TANPA_CACHE, "Set-Cookie": hapusCookieSesi() } });
  },
);
