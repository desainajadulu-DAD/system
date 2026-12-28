import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "./proxy";

describe("layanan toko yang belum menerima transaksi produksi", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["/toko/penawaran/PNW.123", "/#kontak"],
    ["/toko/pesanan/PSN.99", "/#kontak"],
    ["/toko/akun", "/#kontak"],
    ["/toko/checkout", "/toko/keranjang"],
  ])("mengalihkan %s tanpa menyalin data kueri", (jalur, tujuan) => {
    vi.stubEnv("NEXT_PUBLIC_SUMBER_DATA", "api");
    const asal = "https://desainajadulu.com";
    const url = asal + jalur + "?sumber=tes";
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    expect(proxy(new NextRequest(url)).headers.get("location")).toBe(asal + tujuan);
  });

  it.each([
    ["api", "/toko/pesanan/lacak"],
    ["api", "/toko/status/abcdefghijklmnopqrstuvwxyz"],
    ["api", "/toko"],
    ["api", "/toko/keranjang"],
    ["contoh", "/toko/akun"],
  ])("mempertahankan akses %s ke %s", (sumber, jalur) => {
    vi.stubEnv("NEXT_PUBLIC_SUMBER_DATA", sumber);
    expect(proxy(new NextRequest("https://desainajadulu.com" + jalur)).headers.has("location")).toBe(false);
  });
});
