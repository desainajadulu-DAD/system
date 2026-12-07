/** Batas kontras WCAG AA untuk teks biasa (docs/desain/arah-visual.md bagian 3). */
export const KONTRAS_MINIMAL = 4.5;

/** Mengurai `#RRGGBB` atau `#AARRGGBB` (format token DAD) menjadi kanal 0–255 dan keburaman 0–1. */
function uraiWarna(hex: string): { r: number; g: number; b: number; a: number } {
  const cocok = /^#([0-9a-f]{2})?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!cocok) throw new Error(`Kode warna tidak sah: "${hex}". Gunakan #RRGGBB atau #AARRGGBB.`);
  const [, alfa, r, g, b] = cocok;
  return {
    r: parseInt(r, 16),
    g: parseInt(g, 16),
    b: parseInt(b, 16),
    // Grup alfa tidak ikut cocok untuk #RRGGBB sehingga nilainya kosong.
    a: alfa ? parseInt(alfa, 16) / 255 : 1,
  };
}

const keHex = (n: number): string => Math.round(n).toString(16).padStart(2, "0").toUpperCase();

/** Luminans relatif menurut rumus WCAG 2.x. Keburaman diabaikan; campur dulu dengan latar bila perlu. */
export function luminansRelatif(hex: string): number {
  const { r, g, b } = uraiWarna(hex);
  const [lr, lg, lb] = [r, g, b].map((kanal) => {
    const nilai = kanal / 255;
    return nilai <= 0.03928 ? nilai / 12.92 : ((nilai + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** Rasio kontras WCAG antara dua warna padat (1 sampai 21). */
export function rasioKontras(a: string, b: string): number {
  const [terang, gelap] = [luminansRelatif(a), luminansRelatif(b)].sort((x, y) => y - x);
  return (terang + 0.05) / (gelap + 0.05);
}

/** Mencampur warna semi-transparan `#AARRGGBB` di atas latar padat, hasilnya `#RRGGBB`. */
export function campurWarna(atas: string, latar: string): string {
  const w = uraiWarna(atas);
  const l = uraiWarna(latar);
  const campur = (x: number, y: number): number => x * w.a + y * (1 - w.a);
  return `#${keHex(campur(w.r, l.r))}${keHex(campur(w.g, l.g))}${keHex(campur(w.b, l.b))}`;
}
