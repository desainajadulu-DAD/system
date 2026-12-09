import { ambilDb } from "@/db/koneksi";
import { daftarDuaLangkah } from "@/modul/akses/dua-langkah";
import { bacaJson, HEADER_TANPA_CACHE, opsiServerDuaLangkah } from "@/modul/akses/http";
import { AKSES_PUBLIK, denganIzin } from "@/modul/akses/izin";

/**
 * POST /api/v1/akses/dua-langkah/pendaftaran (kontrak `akses.pendaftaranDuaLangkah`). Publik: dijaga token tantangan.
 * Jawaban berisi rahasia TOTP dan kode cadangan, jadi tidak boleh disimpan di cache mana pun.
 */
export const POST = denganIzin(AKSES_PUBLIK, async (permintaan) => {
  const hasil = await daftarDuaLangkah(ambilDb(), await bacaJson(permintaan), opsiServerDuaLangkah());
  return Response.json(hasil, { headers: HEADER_TANPA_CACHE });
});
