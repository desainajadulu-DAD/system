import { daftarDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaKunciTotp } from "@/modul/akses/totp";

/** POST /api/v1/akses/dua-langkah/pendaftaran — kode QR dan kode cadangan saat pertama kali masuk (TASK-012). */
export const POST = endpoint(
  { jenis: "publik", alasan: "Bagian dari login pertama; dijaga token tantangan dari langkah kata sandi." },
  async ({ db, permintaan }) =>
    Response.json(await daftarDuaLangkah(db, await bacaJson(permintaan), bacaKunciTotp()), { headers: TANPA_CACHE }),
);
