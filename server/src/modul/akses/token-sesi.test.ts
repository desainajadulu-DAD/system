import { describe, expect, it } from "vitest";
import { ambilTokenDariPermintaan, buatToken, cookieHapusSesi, cookieSesi, hashToken } from "./token-sesi";

const minta = (headers: Record<string, string>) => new Request("http://localhost/api/v1/akses/sesi", { headers });

describe("token sesi", () => {
  it("token acak 43 karakter base64url, selalu berbeda", () => {
    const a = buatToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(buatToken()).not.toBe(a);
  });

  it("hash SHA-256 berukuran 32 byte sesuai CHECK tabel sesi", () => {
    expect(hashToken("abc")).toHaveLength(32);
    expect(hashToken("abc").equals(hashToken("abc"))).toBe(true);
  });
});

describe("ambilTokenDariPermintaan", () => {
  it("membaca header Bearer dari Android", () => {
    expect(ambilTokenDariPermintaan(minta({ authorization: "Bearer tok-123" }))).toBe("tok-123");
  });

  it("membaca cookie dad_sesi dari web", () => {
    expect(ambilTokenDariPermintaan(minta({ cookie: "lain=1; dad_sesi=tok-web; x=2" }))).toBe("tok-web");
  });

  it("header Authorization yang salah bentuk tidak jatuh ke cookie", () => {
    expect(ambilTokenDariPermintaan(minta({ authorization: "Basic abc", cookie: "dad_sesi=tok" }))).toBeNull();
  });

  it("tanpa token mengembalikan null", () => {
    expect(ambilTokenDariPermintaan(minta({}))).toBeNull();
    expect(ambilTokenDariPermintaan(minta({ cookie: "dad_sesi=" }))).toBeNull();
  });
});

describe("cookie sesi web", () => {
  it("httpOnly, SameSite=Lax, dan Secure bila aman", () => {
    const nilai = cookieSesi("tok", new Date("2027-01-07T01:00:00Z"), true);
    expect(nilai).toContain("dad_sesi=tok");
    expect(nilai).toContain("HttpOnly");
    expect(nilai).toContain("SameSite=Lax");
    expect(nilai).toContain("Secure");
    expect(nilai).toContain("Expires=Thu, 07 Jan 2027 01:00:00 GMT");
    expect(cookieSesi("tok", new Date(), false)).not.toContain("Secure");
  });

  it("cookie hapus langsung kedaluwarsa", () => {
    expect(cookieHapusSesi(false)).toContain("Max-Age=0");
  });
});
