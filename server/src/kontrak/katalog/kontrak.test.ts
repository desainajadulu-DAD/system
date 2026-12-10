import { describe, expect, it } from "vitest";
import {
  skemaHasilHitungHarga,
  skemaProdukKatalog,
  skemaVarianProdukKatalog,
} from "@/kontrak/katalog/kontrak";
import contohDaftar from "./contoh/daftar-berhasil.json";
import contohBanner from "./contoh/hitung-banner-berhasil.json";
import contohNota from "./contoh/hitung-nota-berhasil.json";
import contohStiker from "./contoh/hitung-stiker-berhasil.json";

describe("kontrak katalog", () => {
  it("memuat produk contoh TASK-021 (P01, P03, P04, P07, W01)", () => {
    const kode = contohDaftar.produk.map((p) => p.kode);
    expect(kode).toEqual(["P01", "P03", "P04", "P07", "W01"]);
  });

  it("menolak varian tanpa harga resmi yang tetap mengisi harga satuan", () => {
    const tidakSah = {
      id: "var-x",
      nama: "Varian",
      catatan: null,
      punyaHargaResmi: false,
      hargaSatuanRp: 10000,
      tingkatHarga: [],
    };
    expect(skemaVarianProdukKatalog.safeParse(tidakSah).success).toBe(false);
  });

  it("menolak produk cara hitung PENAWARAN yang ditandai punya harga resmi", () => {
    const w01 = contohDaftar.produk.find((p) => p.kode === "W01");
    expect(w01).toBeDefined();
    expect(skemaProdukKatalog.safeParse({ ...w01, punyaHargaResmi: true }).success).toBe(false);
  });

  it("menolak total harga luas yang tidak sesuai pembulatan rupiah", () => {
    expect(skemaHasilHitungHarga.safeParse({ ...contohBanner, totalRp: 75001 }).success).toBe(false);
  });

  it("menolak total harga jumlah yang salah hitung", () => {
    expect(skemaHasilHitungHarga.safeParse({ ...contohStiker, totalRp: 70000 }).success).toBe(false);
    expect(skemaHasilHitungHarga.safeParse({ ...contohNota, totalRp: 400000 }).success).toBe(false);
  });
});
