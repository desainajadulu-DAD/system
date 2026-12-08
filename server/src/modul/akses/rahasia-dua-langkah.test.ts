import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buatKodeCadangan,
  dekripsiRahasia,
  enkripsiRahasia,
  hashKodeCadangan,
  JUMLAH_KODE_CADANGAN,
  uraikanKunciDuaLangkah,
} from "./rahasia-dua-langkah";

/** Rahasia TOTP terenkripsi dan kode cadangan sekali pakai (TASK-012; AKS-03). */

const kunci = randomBytes(32);
const rahasia = randomBytes(20);

describe("enkripsi rahasia TOTP (AES-256-GCM)", () => {
  it("bisa dibuka lagi dengan kunci yang sama", () => {
    expect(dekripsiRahasia(kunci, enkripsiRahasia(kunci, rahasia))).toEqual(rahasia);
  });

  it("hasil enkripsi tidak memuat rahasia aslinya dan berbeda tiap kali", () => {
    const a = enkripsiRahasia(kunci, rahasia);
    expect(a.includes(rahasia)).toBe(false);
    expect(enkripsiRahasia(kunci, rahasia)).not.toEqual(a);
  });

  it("terlarang: kunci lain atau data yang diubah gagal dibuka", () => {
    const sandi = enkripsiRahasia(kunci, rahasia);
    expect(() => dekripsiRahasia(randomBytes(32), sandi)).toThrow();
    const rusak = Buffer.from(sandi);
    rusak[rusak.length - 1] ^= 1;
    expect(() => dekripsiRahasia(kunci, rusak)).toThrow();
  });
});

describe("kunci dari variabel lingkungan DUA_LANGKAH_KUNCI", () => {
  it("menerima 32 byte dalam base64", () => {
    expect(uraikanKunciDuaLangkah(kunci.toString("base64"))).toEqual(kunci);
  });

  it.each(["", "pendek", randomBytes(16).toString("base64")])("menolak %j", (nilai) => {
    expect(() => uraikanKunciDuaLangkah(nilai)).toThrow(/DUA_LANGKAH_KUNCI/);
  });
});

describe("kode cadangan sekali pakai", () => {
  it("dibuat sejumlah JUMLAH_KODE_CADANGAN, semuanya berbeda, berbentuk XXXXX-XXXXX", () => {
    const kode = buatKodeCadangan();
    expect(kode).toHaveLength(JUMLAH_KODE_CADANGAN);
    expect(new Set(kode).size).toBe(kode.length);
    for (const k of kode) expect(k).toMatch(/^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/);
  });

  it("hash sama walau diketik huruf kecil, tanpa tanda hubung, atau dengan spasi", () => {
    const [kode] = buatKodeCadangan();
    const hash = hashKodeCadangan(kode);
    expect(hash).toHaveLength(32);
    expect(hashKodeCadangan(kode.toLowerCase())).toEqual(hash);
    expect(hashKodeCadangan(kode.replace("-", ""))).toEqual(hash);
    expect(hashKodeCadangan(` ${kode.replace("-", " ")} `)).toEqual(hash);
  });

  it("kode berbeda menghasilkan hash berbeda", () => {
    const [a, b] = buatKodeCadangan();
    expect(hashKodeCadangan(a)).not.toEqual(hashKodeCadangan(b));
  });
});
