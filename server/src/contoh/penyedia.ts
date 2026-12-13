import type { PenyediaData, SumberData } from "@/contoh/jenis";
import { buatPenyediaApi } from "@/contoh/penyedia-api";
import { buatPenyediaContoh } from "@/contoh/penyedia-contoh";
import { sumberDataDariEnv } from "@/contoh/sumber-data";

export { GalatKontrak } from "@/contoh/jenis";
export { bacaSumberData } from "@/contoh/sumber-data";
export type { HasilApi, OpsiPanggil, PenyediaData, SumberData } from "@/contoh/jenis";

export interface KonfigurasiPenyedia {
  sumber: SumberData;
  /** Awalan alamat API; kosong berarti server yang sama dengan web. */
  alamatDasar: string;
}

/** Konfigurasi dari variabel lingkungan. Nama `NEXT_PUBLIC_*` ditulis utuh agar Next.js bisa menyisipkannya. */
export function konfigurasiDariEnv(): KonfigurasiPenyedia {
  return {
    sumber: sumberDataDariEnv(),
    alamatDasar: process.env.NEXT_PUBLIC_ALAMAT_API ?? "",
  };
}

/** Penyedia data untuk layar web; sumbernya dipilih lewat konfigurasi. */
export function buatPenyediaData(konfigurasi: KonfigurasiPenyedia = konfigurasiDariEnv()): PenyediaData {
  return konfigurasi.sumber === "contoh"
    ? buatPenyediaContoh()
    : buatPenyediaApi({ alamatDasar: konfigurasi.alamatDasar });
}
