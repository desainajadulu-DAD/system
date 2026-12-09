import { ambilDb } from "@/db/koneksi";
import { cookieWajibAman, HEADER_TANPA_CACHE } from "@/modul/akses/http";
import { AKSES_PUBLIK, denganIzin } from "@/modul/akses/izin";
import { keluar } from "@/modul/akses/sesi";
import { ambilTokenDariPermintaan, cookieHapusSesi } from "@/modul/akses/token-sesi";

/**
 * POST /api/v1/akses/keluar (kontrak `akses.keluar`). Cookie sesi web ikut dihapus.
 * Publik: token yang sudah tidak berlaku tetap dijawab berhasil agar aplikasi selalu bisa keluar.
 */
export const POST = denganIzin(AKSES_PUBLIK, async (permintaan) => {
  const hasil = await keluar(ambilDb(), ambilTokenDariPermintaan(permintaan));
  const headers = new Headers(HEADER_TANPA_CACHE);
  headers.append("Set-Cookie", cookieHapusSesi(cookieWajibAman()));
  return Response.json(hasil, { headers });
});
