import { describe, expect, it } from "vitest";
import { angkaAtauKosong, galatPerBidang, teksAtauNull } from "./isian";

describe("bantuan isian formulir katalog", () => {
  it("angka bulat dibaca, kosong menjadi null, selain itu salah", () => {
    expect(angkaAtauKosong(" 12 ")).toBe(12);
    expect(angkaAtauKosong("")).toBeNull();
    expect(angkaAtauKosong("1.000")).toBe("salah");
    expect(angkaAtauKosong("2,5")).toBe("salah");
    expect(angkaAtauKosong("-3")).toBe("salah");
  });

  it("teks kosong atau spasi menjadi null", () => {
    expect(teksAtauNull("  ")).toBeNull();
    expect(teksAtauNull(" Tas ")).toBe("Tas");
  });

  it("galat skema dipetakan ke kolom; pesan pertama per kolom yang dipakai", () => {
    const galat = galatPerBidang(
      [
        { path: ["varianAwal", "moq"], message: "MOQ minimal 1." },
        { path: ["varianAwal", "moq"], message: "Pesan kedua" },
        { path: ["satuanJual"], message: "Invalid input" },
        { path: ["tidakDikenal"], message: "Abaikan" },
      ],
      { "varianAwal.moq": "moq", satuanJual: "satuanJual" },
      "satuanJual",
      "Pilih satuan jual.",
    );
    expect(galat).toEqual({ moq: "MOQ minimal 1.", satuanJual: "Pilih satuan jual." });
  });
});
