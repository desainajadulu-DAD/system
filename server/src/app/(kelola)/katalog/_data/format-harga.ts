import { ribuan, teksRupiah } from "@/komponen/format-rupiah";
import type { Varian } from "@/kontrak/katalog/kontrak";

/** Teks siap tampil untuk daftar harga varian (MST-05), dipakai layar dan rincian permintaan persetujuan. */

type Harga = NonNullable<Varian["harga"]>;
type Tingkat = Harga["tingkat"][number];

export function teksRentang(t: Tingkat, satuan: string): string {
  if (t.jumlahMaks === null) return `mulai ${ribuan(t.jumlahMin)} ${satuan}`;
  if (t.jumlahMaks === t.jumlahMin) return `${ribuan(t.jumlahMin)} ${satuan}`;
  return `${ribuan(t.jumlahMin)}–${ribuan(t.jumlahMaks)} ${satuan}`;
}

export function teksHargaTingkat(t: Tingkat, metode: Harga["metode"]): string {
  return `${teksRupiah(t.hargaRp)}${metode === "PER_M2" ? " per m²" : ""}`;
}

/** Satu baris ringkas, misalnya "2–11 PCS Rp 85.000; mulai 12 PCS Rp 75.000". */
export function teksHarga(harga: Harga | null, satuan: string): string {
  if (harga === null) return "Belum ada harga resmi (lewat penawaran)";
  return harga.tingkat.map((t) => `${teksRentang(t, satuan)} ${teksHargaTingkat(t, harga.metode)}`).join("; ");
}

export const LABEL_METODE_HARGA: Record<Harga["metode"], string> = {
  PER_SATUAN: "Per satuan jual",
  PER_M2: "Per m² (dihitung dari ukuran)",
};
