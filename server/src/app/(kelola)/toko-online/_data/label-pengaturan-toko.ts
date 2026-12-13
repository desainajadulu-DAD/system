import type { z } from "zod";
import type { AturanBayar, skemaJenisJual } from "@/kontrak/toko/kontrak";

type JenisJual = z.infer<typeof skemaJenisJual>;

/** Label layar pengaturan dan produk toko (TASK-134). */

export const BELUM_DIATUR = "Belum diatur";

export const LABEL_JENIS_JUAL: Record<JenisJual, string> = {
  SIAP_BELI: "Siap beli (checkout)",
  PENAWARAN: "Lewat penawaran",
};

export const LABEL_TIPE_BERKAS: Record<string, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "application/pdf": "PDF",
};

export function teksAturanBayar(a: AturanBayar | null): string {
  if (a === null) return BELUM_DIATUR;
  return a.jenis === "PENUH" ? "Bayar penuh" : `DP ${String(a.dpBp / 100)}%`;
}

export const PENJELASAN_KHUSUS_OWNER = "Hanya Owner yang dapat mengubah bagian ini (keputusan N31).";
