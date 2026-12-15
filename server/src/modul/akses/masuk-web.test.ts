import { describe, expect, it } from "vitest";
import { alamatMasuk, kelompokkanRahasia, namaPerangkatWeb, perluSesiWeb, tujuanSetelahMasuk } from "./masuk-web";

describe("tujuan setelah masuk", () => {
  it("menerima jalur di aplikasi ini", () => {
    expect(tujuanSetelahMasuk("/katalog/P01?tab=harga")).toBe("/katalog/P01?tab=harga");
    expect(tujuanSetelahMasuk(undefined)).toBe("/beranda");
  });

  it("menolak tujuan ke situs lain, halaman masuk, API, dan bentuk aneh", () => {
    for (const buruk of [
      "https://jahat.test",
      "//jahat.test",
      "/\\jahat.test",
      "masuk",
      "/masuk",
      "/masuk?lanjut=/x",
      "/api/v1/akses/keluar",
      "/a\nb",
      ["/a", "/b"],
    ]) {
      expect(tujuanSetelahMasuk(buruk)).toBe("/beranda");
    }
  });
});

describe("nama perangkat web", () => {
  it("membaca browser dan sistem operasi", () => {
    expect(
      namaPerangkatWeb(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      ),
    ).toBe("Chrome di Windows (web)");
    expect(
      namaPerangkatWeb(
        "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36",
      ),
    ).toBe("Samsung Internet di Android (web)");
    expect(namaPerangkatWeb(null)).toBe("Browser (web)");
  });
});

it("mengelompokkan kunci penyiapan per 4 huruf", () => {
  expect(kelompokkanRahasia("GEZDGNBVGY")).toBe("GEZD GNBV GY");
});

describe("jalur yang wajib sesi web", () => {
  it("menjaga halaman web manajemen", () => {
    for (const jalur of ["/beranda", "/katalog/P01", "/toko-online/pengaturan", "/galeri-komponen", "/tokoh"]) {
      expect(perluSesiWeb(jalur), jalur).toBe(true);
    }
  });

  it("membiarkan halaman masuk, toko, tautan status, API, dan berkas statis", () => {
    for (const jalur of ["/", "/layanan/workshop", "/masuk", "/toko", "/toko/produk/P01", "/s/ABC123", "/api/v1/sesi", "/_next/static/a.js", "/favicon.ico"]) {
      expect(perluSesiWeb(jalur), jalur).toBe(false);
    }
  });

  it("alamat masuk membawa halaman asal", () => {
    expect(alamatMasuk("/katalog/P01", "?tab=harga")).toBe("/masuk?lanjut=%2Fkatalog%2FP01%3Ftab%3Dharga");
    expect(alamatMasuk("/")).toBe("/masuk");
    expect(alamatMasuk("/beranda")).toBe("/masuk");
    expect(tujuanSetelahMasuk(decodeURIComponent(alamatMasuk("/katalog/P01").split("=")[1] ?? ""))).toBe("/katalog/P01");
  });
});
