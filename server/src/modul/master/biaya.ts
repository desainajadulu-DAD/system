import { z } from "zod";
import { buatGalat } from "@/umum/galat";

export const jenisBiaya = ["Bahan", "Tenaga kerja", "Mesin", "Finishing", "Subkontrak", "Overhead"] as const;
export const skemaBiaya = z.strictObject({
  varian: z.string().regex(/^[PW]\d{2}-V[1-9]\d*$/),
  hasilBaik: z.int().positive(),
  marginBp: z.int().min(0).max(9999).nullable(),
  baris: z
    .array(
      z.strictObject({
        jenis: z.enum(jenisBiaya),
        nama: z.string().trim().min(1).max(183),
        satuan: z.string().trim().min(1).max(30),
        jumlahMili: z.int().positive(),
        tarifRp: z.int().nonnegative(),
      }),
    )
    .min(1)
    .max(200),
});
export type Biaya = z.infer<typeof skemaBiaya>;

function bulat(angka: bigint, pembagi: bigint): number {
  const nilai = Number((angka + pembagi / BigInt(2)) / pembagi);
  if (!Number.isSafeInteger(nilai)) throw buatGalat("VALIDASI_GAGAL", "Jumlah biaya terlalu besar.");
  return nilai;
}

export function hitungBiaya(isi: Biaya): { totalRp: number; hppRp: number; saranRp: number | null } {
  const totalMili = isi.baris.reduce((total, b) => total + BigInt(b.jumlahMili) * BigInt(b.tarifRp), BigInt(0));
  const pembagi = BigInt(isi.hasilBaik) * BigInt(1000);
  return {
    totalRp: bulat(totalMili, BigInt(1000)),
    hppRp: bulat(totalMili, pembagi),
    saranRp: isi.marginBp === null ? null : bulat(totalMili * BigInt(10000), pembagi * BigInt(10000 - isi.marginBp)),
  };
}
