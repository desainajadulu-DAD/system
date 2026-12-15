import { describe, expect, it } from "vitest";
import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import { skemaProdukToko } from "@/kontrak/toko/kontrak";
import { produkTerkait, bacaSaringanKatalog, SARINGAN_AWAL, saringKatalog, tulisSaringanKatalog } from "./katalog";

const katalog = contohKatalog.produk.map((p) => skemaProdukToko.parse(p));
const kode = (daftar: { kode: string }[]) => daftar.map((p) => p.kode);

describe("saringan katalog", () => {
  it("membaca parameter alamat dan mengabaikan nilai yang tidak sah", () => {
    expect(bacaSaringanKatalog({ q: " gerobak ", jenis: "X", min: "abc", maks: "100000", urut: "NAMA" })).toEqual({
      ...SARINGAN_AWAL,
      q: "gerobak",
      hargaMaksRp: 100_000,
      urut: "NAMA",
    });
  });

  it("mencari tanpa peduli huruf besar dan per kata", () => {
    expect(kode(saringKatalog(katalog, { ...SARINGAN_AWAL, q: "NEON box" }))).toEqual(["W05"]);
  });

  it("menyaring siap beli dan minta penawaran", () => {
    expect(kode(saringKatalog(katalog, { ...SARINGAN_AWAL, jenis: "SIAP_BELI" }))).toEqual(["DEMO-KN", "DEMO-STK"]);
    expect(saringKatalog(katalog, { ...SARINGAN_AWAL, jenis: "PENAWARAN" }).every((p) => !p.bisaDibeli)).toBe(true);
  });

  it("filter harga hanya memuat produk berharga dalam rentang", () => {
    expect(kode(saringKatalog(katalog, { ...SARINGAN_AWAL, hargaMinRp: 30_000, hargaMaksRp: 90_000 }))).toEqual([
      "DEMO-KN",
      "DEMO-XB",
    ]);
  });

  it("mengurutkan harga dengan produk tanpa harga di akhir", () => {
    const naik = saringKatalog(katalog, { ...SARINGAN_AWAL, urut: "HARGA_NAIK" });
    expect(kode(naik).slice(0, 3)).toEqual(["DEMO-STK", "DEMO-KN", "DEMO-XB"]);
    const turun = saringKatalog(katalog, { ...SARINGAN_AWAL, urut: "HARGA_TURUN" });
    expect(kode(turun).slice(0, 3)).toEqual(["DEMO-XB", "DEMO-KN", "DEMO-STK"]);
  });

  it("menulis kembali query tanpa nilai bawaan", () => {
    expect(tulisSaringanKatalog(SARINGAN_AWAL)).toBe("");
    expect(tulisSaringanKatalog({ ...SARINGAN_AWAL, kategori: "W02", q: "kopi" })).toBe("?q=kopi&kategori=W02");
  });
});

it("menyarankan maksimal empat produk sekategori tanpa mencampur sumber atau produk aktif", () => {
  const aktif = katalog[0];
  const lain = Array.from({ length: 5 }, (_, n) => ({ ...aktif, kode: "tes-" + String(n) }));
  expect(kode(produkTerkait(aktif, [
    aktif,
    { ...aktif, kode: "beda", kategoriKode: "kategori-lain" },
    { ...aktif, kode: "sumber", demo: !aktif.demo },
    ...lain,
  ]))).toEqual(["tes-0", "tes-1", "tes-2", "tes-3"]);
  expect(produkTerkait(aktif, [aktif])).toEqual([]);
});
