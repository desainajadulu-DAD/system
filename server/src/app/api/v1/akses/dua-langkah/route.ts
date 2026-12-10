import { verifikasiDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, cookieSesi, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaKunciTotp } from "@/modul/akses/totp";

/**
 * POST /api/v1/akses/dua-langkah — kode TOTP atau kode cadangan untuk Owner dan Manager (TASK-012; AKS-03).
 * Kode benar memberi sesi baru; untuk web juga dipasang sebagai cookie `httpOnly`.
 */
export const POST = endpoint(
  { jenis: "publik", alasan: "Langkah kedua login; dijaga token tantangan dari langkah kata sandi." },
  async ({ db, permintaan }) => {
    const sesi = await verifikasiDuaLangkah(db, await bacaJson(permintaan), bacaKunciTotp());
    return Response.json(sesi, { headers: { ...TANPA_CACHE, "Set-Cookie": cookieSesi(sesi.token, sesi.kedaluwarsa) } });
  },
);
