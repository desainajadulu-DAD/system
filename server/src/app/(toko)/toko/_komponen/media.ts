import { galeri } from "@/app/layanan/galeri";
import type { ProdukToko } from "@/kontrak/toko/kontrak";

const studio: Partial<Record<string, string[]>> = {
  P01: ["P01", "P01-putih", "P01-detail", "P01-bahan", "P01-produksi"],
  P02: ["P02"],
  P03: ["P03"],
  P08: ["P08"],
  P09: ["P09"],
  P10: ["P10"],
  W02: ["W02"],
};
export function mediaProduk(p: ProdukToko): ProdukToko["foto"] {
  if (p.foto.length || p.demo) return p.foto;
  const panduan = galeri(p.kode);
  if (!panduan) return [];
  const urls = studio[p.kode]?.map((n) => "/toko/studio/" + n + ".webp") ?? [];
  return [...urls, ...panduan.foto].map((url, i) => ({ url, alt: "Konsep " + p.nama + " · " + String(i + 1) }));
}
