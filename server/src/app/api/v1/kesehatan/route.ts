import { ambilDb } from "@/db/koneksi";
import { AKSES_PUBLIK, denganIzin } from "@/modul/akses/izin";
import { periksaKesehatan } from "@/modul/kesehatan/layanan";

/**
 * GET /api/v1/kesehatan. Publik: dipakai pemantau server.
 * 200 `{ status: "sehat", basisData: "tersambung" }` atau 503 `{ kode, pesan }` bila basis data mati.
 */
export const GET = denganIzin(AKSES_PUBLIK, async () => {
  const hasil = await periksaKesehatan(ambilDb());
  return Response.json(hasil, { headers: { "Cache-Control": "no-store" } });
});
