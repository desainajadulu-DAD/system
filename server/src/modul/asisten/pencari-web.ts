import type { PencariWeb } from "./alat";
import type { KonfigurasiAsisten } from "./konfigurasi";

const MAKS_HASIL = 5;
const MAKS_TEKS = 1500;

interface HasilWeb {
  title?: string;
  url?: string;
  text?: string;
  published_date?: string;
}

/**
 * Pencarian web lewat Search API Gateway (`POST {alamat}/search/web`), dijalankan di server saja.
 * Kuota gratis 200 pencarian per bulan; sesudahnya memakai kredit. Galat dilempar dengan pesan layanan apa adanya.
 */
export function pencariWebGateway(konfigurasi: KonfigurasiAsisten, ambil: typeof fetch = fetch): PencariWeb {
  return async (kueri) => {
    const respons = await ambil(`${konfigurasi.alamatGateway}/search/web`, {
      method: "POST",
      headers: { Authorization: `Bearer ${konfigurasi.kunci}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: kueri, num_results: MAKS_HASIL, user_location: "ID" }),
    });
    if (!respons.ok) {
      const isi = (await respons.json().catch(() => null)) as { error?: { message?: string } } | null;
      throw new Error(`Pencarian web gagal (${String(respons.status)}): ${isi?.error?.message ?? "tanpa rincian"}`);
    }
    const { results } = (await respons.json()) as { results?: HasilWeb[] };
    return {
      sumber: "web",
      hasil: (results ?? []).map((h) => ({
        judul: h.title ?? "",
        alamat: h.url ?? "",
        tanggal: h.published_date,
        teks: h.text?.slice(0, MAKS_TEKS),
      })),
    };
  };
}
