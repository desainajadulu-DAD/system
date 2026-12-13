import type { JenisPelanggan, JenisRiwayat, LabelAlamat, SumberPelanggan } from "@/kontrak/pelanggan/kontrak";

/** Label tampilan modul pelanggan (PLG-01, PLG-04). */

export const LABEL_JENIS_PELANGGAN: Record<JenisPelanggan, string> = {
  PERORANGAN: "Perorangan",
  UMKM: "UMKM",
  KORPORAT: "Korporat dan instansi",
};

export const LABEL_SUMBER_PELANGGAN: Record<SumberPelanggan, string> = {
  DATANG_LANGSUNG: "Datang langsung ke toko",
  WA: "WhatsApp langsung",
  GMAPS: "Google Maps",
  IG: "Instagram",
  TT: "TikTok",
  FB: "Facebook",
  YT: "YouTube",
  SITUS: "Situs desainajadulu.com",
  TOKOPEDIA: "Tokopedia",
  REKOMENDASI: "Rekomendasi pelanggan lain",
  LAINNYA: "Lainnya",
};

export const LABEL_ALAMAT: Record<LabelAlamat, string> = { KIRIM: "Alamat kirim", PASANG: "Alamat pasang" };

export const LABEL_RIWAYAT: Record<JenisRiwayat, string> = {
  PENAWARAN: "Penawaran",
  PESANAN: "Pesanan",
  PEMBAYARAN: "Pembayaran",
  KOMPLAIN: "Komplain",
};

export const DAFTAR_JENIS_PELANGGAN = Object.keys(LABEL_JENIS_PELANGGAN) as JenisPelanggan[];

export function adalahJenisPelanggan(nilai: unknown): nilai is JenisPelanggan {
  return typeof nilai === "string" && nilai in LABEL_JENIS_PELANGGAN;
}

export function opsiDari<K extends string>(label: Record<K, string>): { nilai: K; label: string }[] {
  return (Object.keys(label) as K[]).map((nilai) => ({ nilai, label: label[nilai] }));
}

/** `6281200001001` menjadi `0812-0000-1001`: format yang biasa dibaca dan didiktekan staf. */
export function tampilanWhatsapp(nomor: string): string {
  const lokal = nomor.startsWith("62") ? `0${nomor.slice(2)}` : nomor;
  return [lokal.slice(0, 4), lokal.slice(4, 8), lokal.slice(8)].filter((b) => b !== "").join("-");
}
