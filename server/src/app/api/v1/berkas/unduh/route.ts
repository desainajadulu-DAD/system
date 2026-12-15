import { endpoint } from "@/modul/akses/izin";
import { bacaBerkas, responsIsiBerkas } from "@/modul/berkas/layanan";
import { periksaTokenUnduh } from "@/modul/berkas/tanda";
import { buatGalat } from "@/umum/galat";

/**
 * GET /api/v1/berkas/unduh?t=…: isi berkas lewat URL bertanda tangan berumur 5 menit (TASK-050; keputusan N68).
 * URL hanya dibuat sesudah hak staf atau tautan pelanggan diperiksa. Token rusak, palsu, atau kedaluwarsa dijawab
 * `TIDAK_DITEMUKAN` tanpa membedakan sebabnya.
 */
export const GET = endpoint(
  { jenis: "publik", alasan: "Unduhan berkas lewat URL bertanda tangan berumur pendek (TASK-050)." },
  async ({ db, permintaan }) => {
    const id = periksaTokenUnduh(new URL(permintaan.url).searchParams.get("t") ?? "");
    const b = id === null ? undefined : await bacaBerkas(db, id);
    if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Tautan berkas tidak berlaku atau sudah kedaluwarsa. Muat ulang halamannya.");
    return responsIsiBerkas(b);
  },
);
