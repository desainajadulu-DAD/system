import type { ProdukToko } from "@/kontrak/toko/kontrak";

/** Saringan katalog toko dari parameter alamat (TASK-130). Murni agar mudah dites dan dipakai server. */

export type JenisSaring = "SEMUA" | "SIAP_BELI" | "PENAWARAN";
export type UrutKatalog = "RELEVAN" | "NAMA" | "HARGA_NAIK" | "HARGA_TURUN";

export interface SaringanKatalog {
  q: string;
  kategori: string | null;
  jalur: ProdukToko["jalur"] | null;
  jenis: JenisSaring;
  hargaMinRp: number | null;
  hargaMaksRp: number | null;
  urut: UrutKatalog;
}

export const SARINGAN_AWAL: SaringanKatalog = {
  q: "",
  kategori: null,
  jalur: null,
  jenis: "SEMUA",
  hargaMinRp: null,
  hargaMaksRp: null,
  urut: "RELEVAN",
};

type Parameter = Record<string, string | string[] | undefined>;

function satu(nilai: string | string[] | undefined): string {
  return (Array.isArray(nilai) ? nilai[0] : nilai)?.trim() ?? "";
}

function rupiah(nilai: string): number | null {
  if (!/^\d{1,12}$/.test(nilai)) return null;
  return Number(nilai);
}

export function bacaSaringanKatalog(p: Parameter): SaringanKatalog {
  const jenis = satu(p.jenis);
  const jalur = satu(p.jalur);
  const urut = satu(p.urut);
  return {
    q: satu(p.q).slice(0, 100),
    kategori: satu(p.kategori) || null,
    jalur: jalur === "CETAK" || jalur === "PROYEK" ? jalur : null,
    jenis: jenis === "SIAP_BELI" || jenis === "PENAWARAN" ? jenis : "SEMUA",
    hargaMinRp: rupiah(satu(p.min)),
    hargaMaksRp: rupiah(satu(p.maks)),
    urut: urut === "NAMA" || urut === "HARGA_NAIK" || urut === "HARGA_TURUN" ? urut : "RELEVAN",
  };
}

function normal(teks: string): string {
  return teks.toLocaleLowerCase("id-ID").normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

/** Filter harga hanya berlaku untuk produk yang berharga; produk tanpa harga disembunyikan saat dipakai. */
export function saringKatalog(produk: readonly ProdukToko[], s: SaringanKatalog): ProdukToko[] {
  const kata = normal(s.q).split(/\s+/).filter(Boolean);
  const pakaiHarga = s.hargaMinRp !== null || s.hargaMaksRp !== null;
  const hasil = produk.filter((p) => {
    if (s.jalur !== null && p.jalur !== s.jalur) return false;
    if (s.kategori !== null && p.kategoriKode !== s.kategori) return false;
    if (s.jenis === "SIAP_BELI" && !p.bisaDibeli) return false;
    if (s.jenis === "PENAWARAN" && p.bisaDibeli) return false;
    if (pakaiHarga) {
      if (p.hargaRp === null) return false;
      if (s.hargaMinRp !== null && p.hargaRp < s.hargaMinRp) return false;
      if (s.hargaMaksRp !== null && p.hargaRp > s.hargaMaksRp) return false;
    }
    const teks = normal(`${p.nama} ${p.ringkasan} ${p.deskripsi}`);
    return kata.every((k) => teks.includes(k));
  });
  const harga = (p: ProdukToko, kosong: number): number => p.hargaRp ?? kosong;
  if (s.urut === "NAMA") hasil.sort((a, b) => a.nama.localeCompare(b.nama, "id-ID"));
  if (s.urut === "HARGA_NAIK") hasil.sort((a, b) => harga(a, Number.MAX_SAFE_INTEGER) - harga(b, Number.MAX_SAFE_INTEGER));
  if (s.urut === "HARGA_TURUN") hasil.sort((a, b) => harga(b, -1) - harga(a, -1));
  return hasil;
}

/** Menulis saringan kembali ke query alamat; nilai bawaan tidak ditulis. */
export function tulisSaringanKatalog(s: SaringanKatalog): string {
  const q = new URLSearchParams();
  if (s.q !== "") q.set("q", s.q);
  if (s.kategori !== null) q.set("kategori", s.kategori);
  if (s.jalur !== null) q.set("jalur", s.jalur);
  if (s.jenis !== "SEMUA") q.set("jenis", s.jenis);
  if (s.hargaMinRp !== null) q.set("min", String(s.hargaMinRp));
  if (s.hargaMaksRp !== null) q.set("maks", String(s.hargaMaksRp));
  if (s.urut !== "RELEVAN") q.set("urut", s.urut);
  const teks = q.toString();
  return teks === "" ? "" : `?${teks}`;
}

/** Hanya gunakan produk yang sudah lolos penyaringan katalog pelanggan. */
export function produkTerkait(aktif: ProdukToko, daftar: readonly ProdukToko[]): ProdukToko[] {
  return daftar.filter((p) =>
    p.kode !== aktif.kode && p.demo === aktif.demo && p.kategoriKode === aktif.kategoriKode,
  ).slice(0, 4);
}
