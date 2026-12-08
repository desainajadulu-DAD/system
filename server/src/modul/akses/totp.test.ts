import { describe, expect, it } from "vitest";
import {
  buatRahasiaTotp,
  cariLangkahCocok,
  dekodeBase32,
  enkodeBase32,
  kodeTotp,
  langkahWaktu,
  uriOtpauth,
} from "./totp";

/**
 * TOTP (RFC 6238) untuk verifikasi dua langkah (TASK-012; AKS-03).
 * Vektor uji diambil dari RFC 6238 lampiran B (SHA-1, rahasia "12345678901234567890"),
 * dipotong ke 6 angka terakhir karena kontrak memakai kode 6 angka.
 */

const RAHASIA_RFC = Buffer.from("12345678901234567890", "ascii");
const detik = (s: number) => new Date(s * 1000);

describe("base32 (RFC 4648)", () => {
  it("mengodekan rahasia RFC 6238 sesuai rujukan", () => {
    expect(enkodeBase32(RAHASIA_RFC)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });

  it("dekode adalah kebalikan enkode, tidak peka huruf besar dan spasi", () => {
    const acak = buatRahasiaTotp();
    expect(dekodeBase32(enkodeBase32(acak))).toEqual(acak);
    expect(dekodeBase32("gezd gnbv gy3t qojq gezd gnbv gy3t qojq")).toEqual(RAHASIA_RFC);
  });

  it("menolak karakter di luar abjad base32", () => {
    expect(() => dekodeBase32("GEZD1")).toThrow();
  });
});

describe("kode TOTP", () => {
  it.each([
    [59, "287082"],
    [1_111_111_109, "081804"],
    [1_111_111_111, "050471"],
    [1_234_567_890, "005924"],
    [2_000_000_000, "279037"],
  ])("pada detik %i kodenya %s (RFC 6238)", (s, kode) => {
    expect(kodeTotp(RAHASIA_RFC, langkahWaktu(detik(s)))).toBe(kode);
  });

  it("rahasia baru 20 byte acak (160 bit, RFC 4226)", () => {
    const a = buatRahasiaTotp();
    expect(a).toHaveLength(20);
    expect(buatRahasiaTotp()).not.toEqual(a);
  });
});

describe("mencocokkan kode", () => {
  const sekarang = detik(1_111_111_111);
  const langkah = langkahWaktu(sekarang);
  const kodePada = (l: number) => kodeTotp(RAHASIA_RFC, l);

  it("kode langkah sekarang diterima dan mengembalikan nomor langkahnya", () => {
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah), sekarang, null)).toBe(langkah);
  });

  it("batas: selisih jam satu langkah (30 detik) ke depan atau ke belakang masih diterima", () => {
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah - 1), sekarang, null)).toBe(langkah - 1);
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah + 1), sekarang, null)).toBe(langkah + 1);
  });

  it("terlarang: kode dua langkah atau lebih dari sekarang ditolak", () => {
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah - 2), sekarang, null)).toBeNull();
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah + 2), sekarang, null)).toBeNull();
  });

  it("terlarang: kode yang langkahnya sudah pernah dipakai tidak bisa dipakai ulang", () => {
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah), sekarang, langkah)).toBeNull();
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah - 1), sekarang, langkah)).toBeNull();
    expect(cariLangkahCocok(RAHASIA_RFC, kodePada(langkah + 1), sekarang, langkah)).toBe(langkah + 1);
  });

  it("terlarang: kode yang bukan 6 angka ditolak", () => {
    expect(cariLangkahCocok(RAHASIA_RFC, "05047", sekarang, null)).toBeNull();
    expect(cariLangkahCocok(RAHASIA_RFC, "0504711", sekarang, null)).toBeNull();
  });
});

describe("URI otpauth untuk kode QR", () => {
  it("memuat rahasia base32, penerbit, dan nama akun yang dikodekan", () => {
    const uri = new URL(uriOtpauth({ rahasia: RAHASIA_RFC, namaAkun: "Surya Owner" }));
    expect(uri.protocol).toBe("otpauth:");
    expect(uri.host).toBe("totp");
    expect(decodeURIComponent(uri.pathname)).toBe("/Desain Aja Dulu:Surya Owner");
    expect(uri.searchParams.get("secret")).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(uri.searchParams.get("issuer")).toBe("Desain Aja Dulu");
    expect(uri.searchParams.get("algorithm")).toBe("SHA1");
    expect(uri.searchParams.get("digits")).toBe("6");
    expect(uri.searchParams.get("period")).toBe("30");
  });
});
