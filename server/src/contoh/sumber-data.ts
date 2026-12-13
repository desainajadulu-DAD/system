import type { SumberData } from "@/contoh/jenis";
import { GalatKonfigurasi } from "@/umum/konfigurasi";

/**
 * Tentukan sumber data web dari `NEXT_PUBLIC_SUMBER_DATA`.
 * Bila kosong: `contoh` saat pengembangan dan tes, `api` saat produksi, agar situs produksi
 * tidak pernah menampilkan data contoh tanpa sengaja.
 * Dipisah dari `penyedia.ts` agar `src/proxy.ts` bisa memakainya tanpa ikut memuat penyedia data.
 */
export function bacaSumberData(nilai: string | undefined, nodeEnv: string | undefined): SumberData {
  if (nilai === "contoh" || nilai === "api") return nilai;
  if (nilai === undefined || nilai === "") return nodeEnv === "production" ? "api" : "contoh";
  throw new GalatKonfigurasi("NEXT_PUBLIC_SUMBER_DATA harus berisi 'contoh' atau 'api'.");
}

/** Sumber data dari variabel lingkungan. Nama `NEXT_PUBLIC_*` ditulis utuh agar Next.js bisa menyisipkannya. */
export function sumberDataDariEnv(): SumberData {
  return bacaSumberData(process.env.NEXT_PUBLIC_SUMBER_DATA, process.env.NODE_ENV);
}
