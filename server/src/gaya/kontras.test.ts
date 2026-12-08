import { describe, expect, it } from "vitest";
import { muatTokenDad, tokenBerawalan } from "../../tes/token-dad";
import { campurWarna, KONTRAS_MINIMAL, rasioKontras } from "./kontras";

const token = muatTokenDad();

// Semua nada teal dan oranye dari docs/desain/arah-visual.md bagian 2.
const TEAL_DAN_ORANYE = [
  "#EEF8F9", "#D4EEEF", "#A9DDE0", "#73C8CC", "#28AAB1", "#229096", "#1C777C", "#165E61", "#104447",
  "#FEF7ED", "#FCECD3", "#FAD9A6", "#F7C16F", "#F29F21", "#CE871C", "#A96F17", "#855712", "#61400D",
];
const PUTIH = "#FFFFFF";

function tokenWajib(kunci: string): string {
  const nilai = token.get(kunci);
  if (!nilai) throw new Error(`Token ${kunci} tidak ada`);
  return nilai;
}

type Pasangan = { nama: string; teks: string; latar: string };

/** Semua pasangan tulisan–latar yang dipakai tema untuk satu mode. */
function pasanganMode(mode: "terang" | "gelap"): Pasangan[] {
  const w = tokenBerawalan(token, `warna.${mode}.`);
  const ambil = (peran: string): string => {
    const nilai = w.get(peran);
    if (!nilai) throw new Error(`Token warna.${mode}.${peran} tidak ada`);
    return nilai;
  };
  const hasil: Pasangan[] = [];

  // Setiap peran onX berada di atas X (aturan Material 3).
  for (const peran of w.keys()) {
    const cocok = /^(inverse)?[oO]n(.+)$/.exec(peran);
    if (!cocok) continue;
    const latar = cocok[1] ? "inverseSurface" : cocok[2][0].toLowerCase() + cocok[2].slice(1);
    hasil.push({ nama: `${peran} di ${latar}`, teks: ambil(peran), latar: ambil(latar) });
  }
  // Teks utama di atas setiap lapisan permukaan.
  for (const peran of w.keys()) {
    if (peran.startsWith("surfaceContainer")) {
      hasil.push({ nama: `onSurface di ${peran}`, teks: ambil("onSurface"), latar: ambil(peran) });
    }
  }
  // Teks sekunder di permukaan utama dan tombol Batalkan di snackbar.
  hasil.push({ nama: "onSurfaceVariant di surface", teks: ambil("onSurfaceVariant"), latar: ambil("surface") });
  hasil.push({ nama: "inversePrimary di inverseSurface", teks: ambil("inversePrimary"), latar: ambil("inverseSurface") });
  // Tautan, teks di latar gradasi, dan teks di kartu kaca (dicampur dengan kedua ujung gradasi).
  for (const latar of ["surface", "background"]) {
    hasil.push({ nama: `tautan di ${latar}`, teks: ambil("tautan"), latar: ambil(latar) });
  }
  for (const ujung of ["latarGradasiAwal", "latarGradasiAkhir"]) {
    hasil.push({ nama: `onSurface di ${ujung}`, teks: ambil("onSurface"), latar: ambil(ujung) });
    hasil.push({
      nama: `onSurface di kaca atas ${ujung}`,
      teks: ambil("onSurface"),
      latar: campurWarna(ambil("kacaIsi"), ambil(ujung)),
    });
  }
  // Chip status dipakai di kedua mode dengan latarnya sendiri.
  for (const kelompok of ["draf", "menunggu", "dikerjakan", "bermasalah", "selesai"]) {
    hasil.push({
      nama: `status ${kelompok}`,
      teks: tokenWajib(`status.${kelompok}.teks`),
      latar: tokenWajib(`status.${kelompok}.latar`),
    });
  }
  return hasil;
}

describe("rasioKontras", () => {
  it("sesuai rumus WCAG untuk nilai yang diketahui", () => {
    expect(rasioKontras("#000000", PUTIH)).toBeCloseTo(21, 5);
    expect(rasioKontras(PUTIH, PUTIH)).toBeCloseTo(1, 5);
    // Angka dari docs/desain/arah-visual.md bagian 3.
    expect(rasioKontras(PUTIH, "#784FAF")).toBeCloseTo(5.94, 2);
    expect(rasioKontras(PUTIH, "#28AAB1")).toBeCloseTo(2.81, 2);
    expect(rasioKontras("#2D3136", "#F29F21")).toBeCloseTo(6.08, 2);
  });

  it("tidak bergantung pada urutan warna", () => {
    expect(rasioKontras("#2D3136", PUTIH)).toBe(rasioKontras(PUTIH, "#2D3136"));
  });

  it("menolak kode warna yang tidak sah", () => {
    expect(() => rasioKontras("ungu", PUTIH)).toThrow(/Kode warna tidak sah/);
  });
});

describe("campurWarna", () => {
  it("mencampur warna semi-transparan #AARRGGBB dengan latar padat", () => {
    expect(campurWarna("#FFFFFFFF", "#000000")).toBe("#FFFFFF");
    expect(campurWarna("#00FFFFFF", "#123456")).toBe("#123456");
    expect(campurWarna("#80FFFFFF", "#000000")).toBe("#808080");
  });
});

describe.each(["terang", "gelap"] as const)("kontras tema %s", (mode) => {
  const pasangan = pasanganMode(mode);

  it("mencakup semua pasangan peran Material 3, permukaan, kaca, dan status", () => {
    expect(pasangan.length).toBeGreaterThanOrEqual(30);
  });

  it.each(pasangan.map((p) => [p.nama, p] as const))(`%s minimal ${String(KONTRAS_MINIMAL)}:1`, (_nama, p) => {
    expect(rasioKontras(p.teks, p.latar)).toBeGreaterThanOrEqual(KONTRAS_MINIMAL);
  });

  it("teal dan oranye tidak pernah menjadi latar tulisan putih", () => {
    const terlarang = pasangan.filter(
      (p) => p.teks.toUpperCase() === PUTIH && TEAL_DAN_ORANYE.includes(p.latar.toUpperCase()),
    );
    expect(terlarang).toEqual([]);
  });
});
