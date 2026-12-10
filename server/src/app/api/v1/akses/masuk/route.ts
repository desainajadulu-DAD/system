import { bacaJson, cookieSesi, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { masuk } from "@/modul/akses/sesi";

/**
 * POST /api/v1/akses/masuk — login nomor HP dan kata sandi (TASK-011).
 * Sesi selesai juga dipasang sebagai cookie `httpOnly` untuk web; Android memakai token di isi respons.
 */
export const POST = endpoint(
  { jenis: "publik", alasan: "Login dilakukan sebelum pengguna punya sesi." },
  async ({ db, permintaan }) => {
    const hasil = await masuk(db, await bacaJson(permintaan));
    const header = new Headers(TANPA_CACHE);
    if (hasil.langkah === "selesai") header.set("Set-Cookie", cookieSesi(hasil.sesi.token, hasil.sesi.kedaluwarsa));
    return Response.json(hasil, { headers: header });
  },
);
