import type { z } from "zod";
import type { KontrakEndpoint, ResponsGalatKontrak } from "@/kontrak/jenis";

/** Asal data layar web: data contoh dari kontrak, atau API server sungguhan. */
export type SumberData = "contoh" | "api";

/** Hasil satu panggilan; bentuknya sama untuk data contoh maupun API. */
export type HasilApi<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; galat: ResponsGalatKontrak };

export interface OpsiPanggil {
  /** Nama contoh di kontrak (misalnya `basis-data-mati`); hanya dipakai penyedia data contoh. */
  skenario?: string;
  /** Isi permintaan untuk endpoint yang punya skema permintaan. */
  isi?: unknown;
}

/**
 * Pintu tunggal layar web untuk mengambil data. Layar tidak tahu apakah datanya contoh atau API,
 * sehingga peralihan ke API di tahap backend tidak mengubah kode layar.
 */
export interface PenyediaData {
  readonly sumber: SumberData;
  panggil<S extends z.ZodType>(endpoint: KontrakEndpoint<S>, opsi?: OpsiPanggil): Promise<HasilApi<z.output<S>>>;
}

/** Data tidak sesuai kontrak: kesalahan program, bukan kesalahan pengguna. */
export class GalatKontrak extends Error {
  constructor(pesan: string, opsi?: { cause?: unknown }) {
    super(pesan, opsi);
    this.name = "GalatKontrak";
  }
}
