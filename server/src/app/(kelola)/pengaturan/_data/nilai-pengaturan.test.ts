import { describe, expect, it } from "vitest";
import { bacaMasukanNilai, masukanDariNilai, tampilNilai } from "./nilai-pengaturan";

describe("tampilNilai", () => {
  it.each([
    ["persen_bp", 5000, "50%"],
    ["persen_bp", 1250, "12,5%"],
    ["rupiah", 30000, "Rp30.000"],
    ["hari", 1, "1 hari"],
    ["kali", 3, "3 kali"],
    ["meter", 100, "100 m"],
    ["teks", "BCA 123", "BCA 123"],
  ] as const)("%s %j → %s", (jenis, nilai, teks) => {
    expect(tampilNilai(jenis, nilai).replace(/\s/g, "")).toBe(teks.replace(/\s/g, ""));
  });

  it("nilai kosong ditampilkan sebagai belum diisi", () => {
    expect(tampilNilai("rupiah", null)).toBe("Belum diisi");
  });
});

describe("bacaMasukanNilai", () => {
  it("persen diketik dalam persen dan disimpan dalam basis poin", () => {
    expect(bacaMasukanNilai("persen_bp", "50")).toEqual({ ok: true, nilai: 5000 });
    expect(bacaMasukanNilai("persen_bp", "12,5")).toEqual({ ok: true, nilai: 1250 });
  });

  it("rupiah boleh memakai titik ribuan", () => {
    expect(bacaMasukanNilai("rupiah", "35.000")).toEqual({ ok: true, nilai: 35000 });
  });

  it.each([
    ["persen_bp", "101"],
    ["persen_bp", "12,345"],
    ["hari", "1,5"],
    ["meter", "0"],
    ["kali", ""],
    ["teks", "   "],
  ] as const)("masukan %s %j ditolak dengan pesan", (jenis, masukan) => {
    const hasil = bacaMasukanNilai(jenis, masukan);
    expect(hasil.ok).toBe(false);
    expect(hasil.ok ? "" : hasil.pesan).not.toBe("");
  });

  it("masukanDariNilai kebalikan bacaMasukanNilai", () => {
    expect(masukanDariNilai("persen_bp", 1250)).toBe("12,5");
    expect(masukanDariNilai("rupiah", 30000)).toBe("30000");
    expect(masukanDariNilai("teks", null)).toBe("");
  });
});
