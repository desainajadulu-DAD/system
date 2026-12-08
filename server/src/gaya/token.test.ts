import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { muatTokenDad } from "../../tes/token-dad";

const css = readFileSync(path.resolve(import.meta.dirname, "token.css"), "utf8");
const token = muatTokenDad();

const PEMILIH_TERANG = ':root[data-tema="terang"] {';
const PEMILIH_GELAP_OTOMATIS = ':root:not([data-tema="terang"]) {';
const PEMILIH_GELAP_PILIHAN = ':root[data-tema="gelap"] {';

/** Mengambil variabel CSS di dalam blok yang diawali pemilih tertentu. */
function variabelDiBlok(pemilih: string): Map<string, string> {
  const awal = css.indexOf(pemilih);
  if (awal === -1) throw new Error(`Blok "${pemilih}" tidak ditemukan di token.css`);
  const isi = css.slice(awal + pemilih.length, css.indexOf("}", awal));
  const hasil = new Map<string, string>();
  for (const cocok of isi.matchAll(/(--dad-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    hasil.set(cocok[1], cocok[2].trim());
  }
  return hasil;
}

const keKebab = (teks: string): string => teks.replace(/[A-Z]/g, (huruf) => `-${huruf.toLowerCase()}`);

/** `#AARRGGBB` (format token, sama dengan Android) menjadi `#RRGGBBAA` (format CSS). */
function warnaCss(nilai: string): string {
  return nilai.length === 9 ? `#${nilai.slice(3)}${nilai.slice(1, 3)}` : nilai;
}

/** Nama variabel dan nilai CSS yang diharapkan untuk satu token bukan warna mode. */
function harapanUmum(kunci: string, nilai: string): [string, string] | null {
  const bagian = kunci.split(".");
  const nama = `--dad-${bagian.map(keKebab).join("-")}`;
  switch (bagian[0]) {
    case "status":
      return [nama, nilai];
    case "huruf":
      if (kunci === "huruf.keluarga") return [nama, `"${nilai}", system-ui, sans-serif`];
      return [nama, bagian[2] === "tebal" ? nilai : `${nilai}px`];
    case "jarak":
    case "sudut":
    case "kaca":
      return [nama, `${nilai}px`];
    case "bayangan":
      // Elevasi dp hanya untuk Android; web memakai bayangan.web.N.
      return bagian[1] === "web" ? [`--dad-bayangan-${bagian[2]}`, nilai] : null;
    case "animasi":
      return bagian[1].startsWith("kurva") ? [nama, `cubic-bezier(${nilai.split(",").join(", ")})`] : [nama, `${nilai}ms`];
    default:
      return null;
  }
}

describe("token.css sama nilainya dengan docs/desain/token-dad.json", () => {
  it("setiap token umum (status, huruf, jarak, sudut, bayangan, kaca, animasi) ada di blok terang", () => {
    const terang = variabelDiBlok(PEMILIH_TERANG);
    let jumlah = 0;
    for (const [kunci, nilai] of token) {
      const harapan = harapanUmum(kunci, nilai);
      if (!harapan) continue;
      jumlah++;
      expect(terang.get(harapan[0]), `${kunci} → ${harapan[0]}`).toBe(harapan[1]);
    }
    expect(jumlah).toBeGreaterThan(40);
  });

  it.each([
    ["terang", PEMILIH_TERANG],
    ["gelap", PEMILIH_GELAP_OTOMATIS],
    ["gelap", PEMILIH_GELAP_PILIHAN],
  ])("setiap warna mode %s ada di blok %s", (mode, pemilih) => {
    const blok = variabelDiBlok(pemilih);
    const awalan = `warna.${mode}.`;
    const warnaMode = [...token].filter(([kunci]) => kunci.startsWith(awalan));
    expect(warnaMode.length).toBeGreaterThan(30);
    for (const [kunci, nilai] of warnaMode) {
      const nama = `--dad-warna-${keKebab(kunci.slice(awalan.length))}`;
      expect(blok.get(nama), `${kunci} → ${nama}`).toBe(warnaCss(nilai));
    }
  });

  it("tidak ada variabel di token.css yang tidak berasal dari token", () => {
    const dikenal = new Set<string>();
    for (const [kunci, nilai] of token) {
      const harapan = harapanUmum(kunci, nilai);
      if (harapan) dikenal.add(harapan[0]);
      const warna = /^warna\.(terang|gelap)\.(.+)$/.exec(kunci);
      if (warna) dikenal.add(`--dad-warna-${keKebab(warna[2])}`);
    }
    for (const cocok of css.matchAll(/(--dad-[a-z0-9-]+)\s*:/g)) {
      expect(dikenal.has(cocok[1]), `${cocok[1]} tidak ada di token-dad.json`).toBe(true);
    }
  });

  it("durasi animasi menjadi 0ms bila pengguna memilih pengurangan animasi", () => {
    const awal = css.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(awal).toBeGreaterThan(-1);
    const blok = css.slice(awal, css.indexOf("}", awal));
    for (const durasi of ["mikro", "standar", "penekanan", "intro-maksimal"]) {
      expect(blok).toMatch(new RegExp(`--dad-animasi-${durasi}\\s*:\\s*0ms;`));
    }
  });
});
