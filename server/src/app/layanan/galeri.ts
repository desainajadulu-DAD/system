import type { Layanan } from "./pilihan";
import { daftar } from "./pilihan";

const layanan: Record<string, string> = {
  P01: "paper-bag",
  P02: "tote-bag",
  P03: "paper-cup",
  P04: "kaos",
  P05: "id-card",
  P06: "stempel",
  P07: "nota",
  P08: "kemasan",
  P09: "brosur",
  P10: "stiker",
  P11: "undangan",
  P12: "banner",
  W01: "desain-3d",
  W02: "gerobak",
  W03: "container",
  W04: "furnitur",
  W05: "neon-box",
  W06: "interior",
};
export function galeri(kode: string): (Layanan & { foto: string[] }) | null {
  const produk = daftar[kode.startsWith("W") ? "workshop" : "printshop"].find((l) => l.id === layanan[kode]);
  if (!produk) return null;
  return {
    ...produk,
    foto: Array.from({ length: kode === "P01" ? 5 : 2 }, (_, i) => "/produk/" + kode + "-" + String(i) + ".webp"),
  };
}
export const kodeGaleri = Object.keys(layanan);

export function alamatGaleri(id:string):string|null{
 const kode=kodeGaleri.find(k=>layanan[k]===id);
 return kode?"/layanan/galeri/"+kode:null;
}
