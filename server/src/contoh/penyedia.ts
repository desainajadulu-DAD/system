import type { PenyediaData, SumberData } from "@/contoh/jenis";
import { buatPenyediaApi } from "@/contoh/penyedia-api";
import { buatPenyediaContoh } from "@/contoh/penyedia-contoh";
import { GalatKonfigurasi } from "@/umum/konfigurasi";

export { GalatKontrak } from "@/contoh/jenis";
export type { HasilApi, OpsiPanggil, PenyediaData, SumberData } from "@/contoh/jenis";

/**
 * Tentukan sumber data web dari `NEXT_PUBLIC_SUMBER_DATA`.
 * Bila kosong: `contoh` saat pengembangan dan tes, `api` saat produksi, agar situs produksi
 * tidak pernah menampilkan data contoh tanpa sengaja.
 */
export function bacaSumberData(nilai: string | undefined, nodeEnv: string | undefined): SumberData {
  if (nilai === "contoh" || nilai === "api") return nilai;
  if (nilai === undefined || nilai === "") return nodeEnv === "production" ? "api" : "contoh";
  throw new GalatKonfigurasi("NEXT_PUBLIC_SUMBER_DATA harus berisi 'contoh' atau 'api'.");
}

export interface KonfigurasiPenyedia {
  sumber: SumberData;
  /** Awalan alamat API; kosong berarti server yang sama dengan web. */
  alamatDasar: string;
}

/** Konfigurasi dari variabel lingkungan. Nama `NEXT_PUBLIC_*` ditulis utuh agar Next.js bisa menyisipkannya. */
export function konfigurasiDariEnv(): KonfigurasiPenyedia {
  return {
    sumber: bacaSumberData(process.env.NEXT_PUBLIC_SUMBER_DATA, process.env.NODE_ENV),
    alamatDasar: process.env.NEXT_PUBLIC_ALAMAT_API ?? "",
  };
}

/** Penyedia data untuk layar web; sumbernya dipilih lewat konfigurasi. */
export function buatPenyediaData(konfigurasi: KonfigurasiPenyedia = konfigurasiDariEnv()): PenyediaData {
  return konfigurasi.sumber === "contoh"
    ? buatPenyediaContoh()
    : buatPenyediaApi({ alamatDasar: konfigurasi.alamatDasar });
}
