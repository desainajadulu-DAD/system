import type { TipeBerkasDb } from "@/db/skema";

/**
 * Deteksi jenis berkas dari isinya (TASK-050; NFR-03; keputusan N68). Tipe dari kepala `Content-Type` dan nama berkas
 * tidak dipercaya: server membaca tanda tangan biner di awal berkas, lalu memastikan ekstensi nama berkas cocok.
 * Hanya gambar dan PDF yang bisa dipratinjau di HP yang diterima; skrip, HTML, SVG, arsip, dan program selalu ditolak.
 */

export const TIPE_BERKAS = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const satisfies readonly TipeBerkasDb[];

const EKSTENSI: Record<TipeBerkasDb, readonly string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

function diawali(isi: Uint8Array, tanda: readonly number[], mulai = 0): boolean {
  return isi.length >= mulai + tanda.length && tanda.every((b, i) => isi[mulai + i] === b);
}

const ASCII = (teks: string): number[] => Array.from(Buffer.from(teks, "ascii"));

/** Tipe berkas menurut isinya, atau `null` bila bukan gambar atau PDF yang dikenal. */
export function deteksiTipe(isi: Uint8Array): TipeBerkasDb | null {
  if (diawali(isi, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (diawali(isi, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (diawali(isi, ASCII("RIFF")) && diawali(isi, ASCII("WEBP"), 8)) return "image/webp";
  if (diawali(isi, ASCII("%PDF-"))) return "application/pdf";
  return null;
}

export function ekstensi(nama: string): string {
  const titik = nama.lastIndexOf(".");
  return titik < 0 ? "" : nama.slice(titik + 1).toLowerCase();
}

export function ekstensiCocok(nama: string, tipe: TipeBerkasDb): boolean {
  return EKSTENSI[tipe].includes(ekstensi(nama));
}

/**
 * Nama tampilan yang aman: tanpa folder, karakter kendali, atau tanda kutip, paling panjang 200 huruf dengan ekstensi
 * tetap utuh. `null` bila tidak ada nama yang tersisa.
 */
export function rapikanNama(mentah: string): string | null {
  const dasar = mentah.split(/[\\/]/).pop() ?? "";
  const bersih = dasar.replace(/[\u0000-\u001f\u007f"<>]/g, "").replace(/\s+/g, " ").trim();
  if (bersih === "" || bersih === "." || bersih === "..") return null;
  if (bersih.length <= 200) return bersih;
  const eks = ekstensi(bersih);
  const akhir = eks === "" ? "" : `.${eks.slice(0, 10)}`;
  return `${bersih.slice(0, 200 - akhir.length).trimEnd()}${akhir}`;
}

/** Teks ukuran berkas untuk pesan dan layar, misalnya `4,2 MB`. */
export function teksUkuranBerkas(byte: number): string {
  if (byte >= 1_000_000) return `${(Math.round(byte / 100_000) / 10).toLocaleString("id-ID")} MB`;
  return `${String(Math.max(1, Math.round(byte / 1000)))} KB`;
}
