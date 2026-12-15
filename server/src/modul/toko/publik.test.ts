import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("penawaran publik meneruskan konteks produk tanpa mengubah karakter khusus", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUMBER_DATA", "api");
  const { penawaran, tokoPublik } = await import("./publik");
  expect(tokoPublik).toBe(true);
  const tautan = new URL(penawaran({ nama: "Cetak & potong #2", kode: "A+1" }));
  expect(tautan.origin).toBe("https://wa.me");
  expect(tautan.searchParams.get("text")).toContain("Cetak & potong #2 (A+1)");
});

it("penawaran simulasi tetap berada di alur demo", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUMBER_DATA", "contoh");
  const { penawaran } = await import("./publik");
  expect(penawaran({ nama: "Contoh", kode: "A+1" })).toBe("/toko/penawaran?produk=A%2B1");
});
