import { describe, expect, it } from "vitest";
import { bacaRupiah, DIGIT_MAKSIMAL_RUPIAH, ribuan, teksRupiah } from "./format-rupiah";

// Setara FormatRupiahTest di Android (TASK-006): uang selalu bilangan bulat rupiah.
describe("format rupiah", () => {
  it("menyisipkan titik ribuan", () => {
    expect(ribuan(0)).toBe("0");
    expect(ribuan(999)).toBe("999");
    expect(ribuan(1000)).toBe("1.000");
    expect(ribuan(1250000)).toBe("1.250.000");
    expect(ribuan(-1250000)).toBe("-1.250.000");
  });

  it("menambah awalan Rp", () => {
    expect(teksRupiah(1250000)).toBe("Rp 1.250.000");
  });

  it("membaca ketikan dan tempelan berformat", () => {
    expect(bacaRupiah("1250000")).toEqual({ diterima: true, nilai: 1250000 });
    expect(bacaRupiah("Rp 1.250.000")).toEqual({ diterima: true, nilai: 1250000 });
    expect(bacaRupiah("rp1.000")).toEqual({ diterima: true, nilai: 1000 });
    expect(bacaRupiah("000")).toEqual({ diterima: true, nilai: 0 });
    expect(bacaRupiah("  ")).toEqual({ diterima: true, nilai: null });
  });

  it("menolak pecahan, huruf, minus, dan angka terlalu panjang", () => {
    expect(bacaRupiah("1250,50")).toEqual({ diterima: false });
    expect(bacaRupiah("12a")).toEqual({ diterima: false });
    expect(bacaRupiah("-500")).toEqual({ diterima: false });
    expect(bacaRupiah("9".repeat(DIGIT_MAKSIMAL_RUPIAH))).toEqual({
      diterima: true,
      nilai: Number("9".repeat(DIGIT_MAKSIMAL_RUPIAH)),
    });
    expect(bacaRupiah("1".repeat(DIGIT_MAKSIMAL_RUPIAH + 1))).toEqual({ diterima: false });
  });

  it("batas digit tetap aman untuk bilangan bulat JavaScript", () => {
    expect(Number.isSafeInteger(Number("9".repeat(DIGIT_MAKSIMAL_RUPIAH)))).toBe(true);
  });
});
