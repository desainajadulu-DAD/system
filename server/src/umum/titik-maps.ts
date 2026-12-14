/**
 * Membaca titik lokasi (lintang, bujur) dari tautan Google Maps yang ditempel staf (PLG-01, TASK-025a).
 *
 * Dipakai bersama oleh layar (pratinjau saat mengetik) dan server (yang menyimpan titik), agar keduanya
 * selalu sepakat. Tidak ada panggilan jaringan: tautan pendek (`maps.app.goo.gl`, `goo.gl/maps`) tidak bisa
 * dibuka di sini, jadi tautannya tetap disimpan tanpa titik dan staf diminta menempel tautan lengkap.
 */

export interface TitikLokasi {
  lintang: number;
  bujur: number;
}

export type AlasanTanpaTitik =
  /** Teks bukan alamat web http/https. */
  | "BUKAN_TAUTAN"
  /** Alamat web, tetapi bukan Google Maps (termasuk situs yang meniru namanya). */
  | "BUKAN_GOOGLE_MAPS"
  /** Tautan pendek yang baru berisi titik setelah dibuka di browser. */
  | "TAUTAN_PENDEK"
  /** Tautan Google Maps tanpa koordinat yang bisa dibaca. */
  | "TITIK_TIDAK_ADA";

export type HasilTitikMaps = { ok: true; titik: TitikLokasi } | { ok: false; alasan: AlasanTanpaTitik };

/** Pesan untuk staf, satu per alasan. */
export const PESAN_TANPA_TITIK: Record<AlasanTanpaTitik, string> = {
  BUKAN_TAUTAN: "Tempel tautan dari Google Maps, diawali https://.",
  BUKAN_GOOGLE_MAPS: "Tautan ini bukan dari Google Maps.",
  TAUTAN_PENDEK:
    "Tautan pendek belum berisi titik. Buka tautannya, lalu salin alamat lengkap dari bilah alamat browser.",
  TITIK_TIDAK_ADA: "Titik lokasi tidak terbaca dari tautan ini. Tekan lama lokasinya di Google Maps, lalu bagikan tautannya.",
};

/** Enam angka desimal ≈ 11 cm, lebih dari cukup untuk alamat pemasangan. */
const DESIMAL = 6;
const ANGKA = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const POLA_PIN = new RegExp(String.raw`!3d${ANGKA}!4d${ANGKA}`);
const POLA_PUSAT = new RegExp(String.raw`@${ANGKA},${ANGKA}`);
const POLA_PASANGAN = new RegExp(String.raw`^\s*${ANGKA}\s*,\s*${ANGKA}\s*$`);
const PARAMETER_TITIK = ["q", "query", "ll", "center", "destination"] as const;

function bulatkan(n: number): number {
  const faktor = 10 ** DESIMAL;
  return Math.round(n * faktor) / faktor;
}

function titikSah(lintangTeks: string | undefined, bujurTeks: string | undefined): TitikLokasi | null {
  if (lintangTeks === undefined || bujurTeks === undefined) return null;
  const lintang = Number(lintangTeks);
  const bujur = Number(bujurTeks);
  if (!Number.isFinite(lintang) || !Number.isFinite(bujur)) return null;
  if (Math.abs(lintang) > 90 || Math.abs(bujur) > 180) return null;
  return { lintang: bulatkan(lintang), bujur: bulatkan(bujur) };
}

function adalahGoogle(host: string): boolean {
  // `google.com`, `www.google.com`, `maps.google.co.id`, dan sejenisnya; bukan `google.com.penipu.id`.
  return /^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|com\.[a-z]{2}|co\.[a-z]{2})$/.test(host);
}

function bacaUrl(teks: string): URL | null {
  const bersih = teks.trim();
  if (bersih === "" || /\s/.test(bersih)) return null;
  const dengan = /^[a-z][a-z0-9+.-]*:/i.test(bersih) ? bersih : `https://${bersih}`;
  try {
    const url = new URL(dengan);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

export function bacaTitikMaps(tautan: string): HasilTitikMaps {
  const url = bacaUrl(tautan);
  if (url === null) return { ok: false, alasan: "BUKAN_TAUTAN" };
  const host = url.hostname.toLowerCase();

  if (host === "maps.app.goo.gl" || (host === "goo.gl" && url.pathname.startsWith("/maps"))) {
    return { ok: false, alasan: "TAUTAN_PENDEK" };
  }
  const halamanMaps = host.startsWith("maps.") || url.pathname === "/maps" || url.pathname.startsWith("/maps/");
  if (!adalahGoogle(host) || !halamanMaps) return { ok: false, alasan: "BUKAN_GOOGLE_MAPS" };

  const jalur = decodeURIComponent(url.pathname);
  // Pin tempat lebih tepat daripada pusat tampilan peta, jadi dibaca lebih dulu.
  for (const pola of [POLA_PIN, POLA_PUSAT]) {
    const cocok = pola.exec(jalur);
    if (cocok) {
      const titik = titikSah(cocok[1], cocok[2]);
      return titik === null ? { ok: false, alasan: "TITIK_TIDAK_ADA" } : { ok: true, titik };
    }
  }
  for (const nama of PARAMETER_TITIK) {
    const nilai = url.searchParams.get(nama);
    const cocok = nilai === null ? null : POLA_PASANGAN.exec(nilai);
    if (cocok) {
      const titik = titikSah(cocok[1], cocok[2]);
      return titik === null ? { ok: false, alasan: "TITIK_TIDAK_ADA" } : { ok: true, titik };
    }
  }
  return { ok: false, alasan: "TITIK_TIDAK_ADA" };
}

/** Tautan yang boleh disimpan: dari Google Maps, walaupun titiknya belum terbaca (tautan pendek). */
export function tautanMapsBolehDisimpan(tautan: string): boolean {
  const hasil = bacaTitikMaps(tautan);
  return hasil.ok || hasil.alasan === "TAUTAN_PENDEK" || hasil.alasan === "TITIK_TIDAK_ADA";
}

/** Tautan untuk membuka titik di Google Maps (tombol "Buka di Google Maps"). */
export function tautanBukaTitik(titik: TitikLokasi): string {
  return `https://www.google.com/maps/search/?api=1&query=${String(titik.lintang)}%2C${String(titik.bujur)}`;
}
