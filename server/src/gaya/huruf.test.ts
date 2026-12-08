import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { muatTokenDad } from "../../tes/token-dad";

const folder = import.meta.dirname;
const keluarga = muatTokenDad().get("huruf.keluarga");

/** Semua blok @font-face di huruf.css. */
function blokFontFace(): string[] {
  const css = readFileSync(path.join(folder, "huruf.css"), "utf8");
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((cocok) => cocok[1]);
}

describe("huruf.css memuat berkas Plus Jakarta Sans", () => {
  it("menyediakan tepat ketebalan 400, 500, dan 600 dengan nama keluarga dari token", () => {
    const blok = blokFontFace();
    const ketebalan = blok.map((isi) => /font-weight:\s*(\d+);/.exec(isi)?.[1]).sort();
    expect(ketebalan).toEqual(["400", "500", "600"]);
    for (const isi of blok) {
      expect(isi).toContain(`font-family: "${String(keluarga)}";`);
      expect(isi).toContain("font-display: swap;");
    }
  });

  it("setiap berkas font yang dirujuk ada di repositori", () => {
    for (const isi of blokFontFace()) {
      const berkas = /url\("\.\/([^"]+)"\)/.exec(isi)?.[1];
      expect(berkas, "url() wajib relatif ke folder gaya").toBeDefined();
      expect(existsSync(path.join(folder, String(berkas))), String(berkas)).toBe(true);
    }
  });

  it("lisensi SIL Open Font License disertakan bersama berkas font", () => {
    const lisensi = readFileSync(path.join(folder, "font/OFL.txt"), "utf8");
    expect(lisensi).toContain("SIL Open Font License");
  });
});
