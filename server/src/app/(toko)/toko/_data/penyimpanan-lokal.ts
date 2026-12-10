"use client";

import { useSyncExternalStore } from "react";
import contohPesananDp from "@/kontrak/toko/contoh/pesanan-dp-terverifikasi.json";
import contohPesanan from "@/kontrak/toko/contoh/pesanan-menunggu-pembayaran.json";
import { skemaPesananToko, type PesananToko } from "@/kontrak/toko/kontrak";
import type { BarisKeranjang } from "@/modul/toko/keranjang";

/**
 * Penyimpanan di browser untuk tahap frontend DEMO (TASK-130): keranjang, favorit, dan pesanan DEMO.
 * Keranjang dan favorit tetap di browser setelah backend tersambung; pesanan DEMO diganti API.
 * Data rusak atau berbentuk lama diabaikan, tidak membuat layar galat.
 */

const KUNCI_KERANJANG = "dad-toko-keranjang-v1";
const KUNCI_FAVORIT = "dad-toko-favorit-v1";
const KUNCI_PESANAN = "dad-toko-pesanan-demo-v1";
const PERISTIWA = "dad-toko-berubah";

function baca<T>(kunci: string, cadangan: T, periksa: (nilai: unknown) => T | null): T {
  if (typeof window === "undefined") return cadangan;
  try {
    const mentah = window.localStorage.getItem(kunci);
    if (mentah === null) return cadangan;
    return periksa(JSON.parse(mentah)) ?? cadangan;
  } catch {
    return cadangan;
  }
}

function tulis(kunci: string, nilai: unknown): void {
  window.localStorage.setItem(kunci, JSON.stringify(nilai));
  cache.delete(kunci);
  window.dispatchEvent(new Event(PERISTIWA));
}

/** Cache per kunci agar useSyncExternalStore mendapat objek yang sama selama isi tidak berubah. */
const cache = new Map<string, { mentah: string | null; nilai: unknown }>();

function bacaTercache<T>(kunci: string, cadangan: T, periksa: (nilai: unknown) => T | null): T {
  const mentah = typeof window === "undefined" ? null : window.localStorage.getItem(kunci);
  const ada = cache.get(kunci);
  if (ada?.mentah === mentah) return ada.nilai as T;
  const nilai = baca(kunci, cadangan, periksa);
  cache.set(kunci, { mentah, nilai });
  return nilai;
}

function langganan(ubah: () => void): () => void {
  window.addEventListener("storage", ubah);
  window.addEventListener(PERISTIWA, ubah);
  return () => {
    window.removeEventListener("storage", ubah);
    window.removeEventListener(PERISTIWA, ubah);
  };
}

// --- Keranjang ---------------------------------------------------------------------------------

const KERANJANG_KOSONG: BarisKeranjang[] = [];

function periksaKeranjang(nilai: unknown): BarisKeranjang[] | null {
  if (!Array.isArray(nilai)) return null;
  return nilai.filter(
    (b): b is BarisKeranjang =>
      typeof b === "object" &&
      b !== null &&
      typeof (b as BarisKeranjang).id === "string" &&
      typeof (b as BarisKeranjang).kodeProduk === "string" &&
      typeof (b as BarisKeranjang).jumlah === "number" &&
      typeof (b as BarisKeranjang).opsi === "object",
  );
}

export function bacaKeranjang(): BarisKeranjang[] {
  return bacaTercache(KUNCI_KERANJANG, KERANJANG_KOSONG, periksaKeranjang);
}

export function useKeranjang(): { baris: BarisKeranjang[]; siap: boolean } {
  const baris = useSyncExternalStore(langganan, bacaKeranjang, () => KERANJANG_KOSONG);
  const siap = useSyncExternalStore(langganan, () => true, () => false);
  return { baris, siap };
}

/** Baris dengan produk dan opsi yang sama digabung jumlahnya. */
export function tambahKeKeranjang(baru: Omit<BarisKeranjang, "id">): void {
  const daftar = bacaKeranjang();
  const kunciOpsi = JSON.stringify(Object.entries(baru.opsi).sort());
  const sama = daftar.find(
    (b) => b.kodeProduk === baru.kodeProduk && JSON.stringify(Object.entries(b.opsi).sort()) === kunciOpsi,
  );
  if (sama) {
    tulis(KUNCI_KERANJANG, daftar.map((b) => (b === sama ? { ...b, jumlah: b.jumlah + baru.jumlah } : b)));
    return;
  }
  tulis(KUNCI_KERANJANG, [...daftar, { ...baru, id: crypto.randomUUID() }]);
}

export function ubahBarisKeranjang(id: string, ubah: Partial<Pick<BarisKeranjang, "jumlah" | "catatan">>): void {
  tulis(
    KUNCI_KERANJANG,
    bacaKeranjang().map((b) => (b.id === id ? { ...b, ...ubah } : b)),
  );
}

export function hapusBarisKeranjang(id: string): void {
  tulis(
    KUNCI_KERANJANG,
    bacaKeranjang().filter((b) => b.id !== id),
  );
}

export function hapusBanyakBaris(id: readonly string[]): void {
  tulis(
    KUNCI_KERANJANG,
    bacaKeranjang().filter((b) => !id.includes(b.id)),
  );
}

// --- Favorit -----------------------------------------------------------------------------------

const FAVORIT_KOSONG: string[] = [];

function bacaFavorit(): string[] {
  return bacaTercache(KUNCI_FAVORIT, FAVORIT_KOSONG, (n) =>
    Array.isArray(n) ? n.filter((x): x is string => typeof x === "string") : null,
  );
}

export function useFavorit(): string[] {
  return useSyncExternalStore(langganan, bacaFavorit, () => FAVORIT_KOSONG);
}

export function alihFavorit(kode: string): void {
  const daftar = bacaFavorit();
  tulis(KUNCI_FAVORIT, daftar.includes(kode) ? daftar.filter((k) => k !== kode) : [...daftar, kode]);
}

// --- Pesanan DEMO ------------------------------------------------------------------------------

interface SimpananPesanan {
  pesanan: Record<string, PesananToko>;
  /** kunci idempotensi → nomor, agar kirim ganda tidak membuat pesanan kedua. */
  kunci: Record<string, string>;
}

const PESANAN_KOSONG: SimpananPesanan = { pesanan: {}, kunci: {} };

function periksaSimpanan(nilai: unknown): SimpananPesanan | null {
  if (typeof nilai !== "object" || nilai === null) return null;
  const n = nilai as Partial<SimpananPesanan>;
  const pesanan: Record<string, PesananToko> = {};
  for (const [nomor, isi] of Object.entries(n.pesanan ?? {})) {
    const hasil = skemaPesananToko.safeParse(isi);
    if (hasil.success) pesanan[nomor] = hasil.data;
  }
  return { pesanan, kunci: typeof n.kunci === "object" ? n.kunci : {} };
}

function bacaSimpanan(): SimpananPesanan {
  return bacaTercache(KUNCI_PESANAN, PESANAN_KOSONG, periksaSimpanan);
}

/** Pesanan contoh kontrak tetap bisa dibuka (DEMO-TK-0001, DEMO-PR-0001). */
const PESANAN_CONTOH: Record<string, PesananToko> = Object.fromEntries(
  [contohPesanan.pesanan, contohPesananDp.pesanan].map((p) => {
    const sah = skemaPesananToko.parse(p);
    return [sah.nomor, sah];
  }),
);

export function usePesananDemo(nomor: string): { pesanan: PesananToko | undefined; siap: boolean } {
  const simpanan = useSyncExternalStore(langganan, bacaSimpanan, () => PESANAN_KOSONG);
  const siap = useSyncExternalStore(langganan, () => true, () => false);
  return { pesanan: simpanan.pesanan[nomor] ?? PESANAN_CONTOH[nomor], siap };
}

export function useDaftarPesananDemo(): PesananToko[] {
  const simpanan = useSyncExternalStore(langganan, bacaSimpanan, () => PESANAN_KOSONG);
  return Object.values(simpanan.pesanan).sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));
}

export function nomorPesananBerikut(awalan: "DEMO-TK" | "DEMO-INQ"): string {
  const acak = crypto.getRandomValues(new Uint16Array(1)).at(0) ?? 0;
  return `${awalan}-${String(Date.now()).slice(-6)}${String(acak % 100).padStart(2, "0")}`;
}

export function cariNomorDariKunci(kunci: string): string | undefined {
  return bacaSimpanan().kunci[kunci];
}

export function simpanPesananDemo(pesanan: PesananToko, kunciIdempotensi?: string): void {
  const s = bacaSimpanan();
  tulis(KUNCI_PESANAN, {
    pesanan: { ...s.pesanan, [pesanan.nomor]: pesanan },
    kunci: kunciIdempotensi === undefined ? s.kunci : { ...s.kunci, [kunciIdempotensi]: pesanan.nomor },
  });
}
