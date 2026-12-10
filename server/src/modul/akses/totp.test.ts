import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  bacaKunciTotp,
  base32,
  buatKodeCadangan,
  dariBase32,
  cocokkanTotp,
  dekripsiRahasia,
  enkripsiRahasia,
  hashKodeCadangan,
  kodeTotp,
  langkahDari,
  uriOtpauth,
} from "./totp";

/** Vektor uji RFC 6238 lampiran B (SHA-1), dipotong ke 6 angka. */
const RAHASIA_RFC = Buffer.from("12345678901234567890", "ascii");

describe("TOTP RFC 6238", () => {
  it.each([
    [59, "287082"],
    [1111111109, "081804"],
    [1234567890, "005924"],
    [2000000000, "279037"],
  ])("detik %i menghasilkan %s", (detik, kode) => {
    expect(kodeTotp(RAHASIA_RFC, langkahDari(detik * 1000))).toBe(kode);
  });

  it("base32 sesuai RFC 4648 dan bisa dibaca balik", () => {
    expect(base32(RAHASIA_RFC)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    const acak = randomBytes(20);
    expect(dariBase32(base32(acak))).toEqual(acak);
  });

  it("menerima kode langkah sebelum dan sesudahnya, menolak yang lebih jauh", () => {
    const sekarang = 1_234_567_890_000;
    const langkah = langkahDari(sekarang);
    expect(cocokkanTotp(RAHASIA_RFC, kodeTotp(RAHASIA_RFC, langkah - 1), sekarang, null)).toBe(langkah - 1);
    expect(cocokkanTotp(RAHASIA_RFC, kodeTotp(RAHASIA_RFC, langkah + 1), sekarang, null)).toBe(langkah + 1);
    expect(cocokkanTotp(RAHASIA_RFC, kodeTotp(RAHASIA_RFC, langkah - 2), sekarang, null)).toBeNull();
  });

  it("menolak kode yang langkahnya sudah pernah dipakai (anti pakai ulang)", () => {
    const sekarang = 1_234_567_890_000;
    const langkah = langkahDari(sekarang);
    expect(cocokkanTotp(RAHASIA_RFC, kodeTotp(RAHASIA_RFC, langkah), sekarang, langkah)).toBeNull();
  });

  it("URI otpauth untuk kode QR memuat penerbit dan rahasia", () => {
    const uri = uriOtpauth(RAHASIA_RFC, "Admin Uji");
    expect(uri).toBe(
      "otpauth://totp/Desain%20Aja%20Dulu:Admin%20Uji?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Desain%20Aja%20Dulu&algorithm=SHA1&digits=6&period=30",
    );
  });
});

describe("enkripsi rahasia", () => {
  const kunci = randomBytes(32);

  it("bolak-balik dan terikat ke akunnya", () => {
    const rahasia = randomBytes(20);
    const sandi = enkripsiRahasia(kunci, rahasia, "akun-1");
    expect(sandi.includes(rahasia)).toBe(false);
    expect(dekripsiRahasia(kunci, sandi, "akun-1")).toEqual(rahasia);
    expect(() => dekripsiRahasia(kunci, sandi, "akun-2")).toThrow();
    expect(() => dekripsiRahasia(randomBytes(32), sandi, "akun-1")).toThrow();
  });

  it("kunci server wajib 32 byte base64", () => {
    expect(bacaKunciTotp({ KUNCI_RAHASIA_TOTP: kunci.toString("base64") })).toEqual(kunci);
    expect(() => bacaKunciTotp({})).toThrow(/KUNCI_RAHASIA_TOTP/);
    expect(() => bacaKunciTotp({ KUNCI_RAHASIA_TOTP: randomBytes(16).toString("base64") })).toThrow(/32 byte/);
  });
});

describe("kode cadangan", () => {
  it("bentuk XXXX-XXXX tanpa huruf atau angka yang mirip", () => {
    for (let i = 0; i < 50; i++) expect(buatKodeCadangan()).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });

  it("hash sama untuk huruf kecil dan tanpa tanda hubung", () => {
    expect(hashKodeCadangan("abcd-efgh")).toEqual(hashKodeCadangan("ABCDEFGH"));
  });
});
