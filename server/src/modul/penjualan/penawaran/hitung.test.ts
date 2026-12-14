import { describe, expect, it } from "vitest";
import { bagiTermin, hitungPenawaran } from "./hitung";

const baris = (hargaSatuanRp: number, jumlah: number) => ({ hargaSatuanRp, jumlah });

describe("hitungPenawaran (sama dengan pratinjau Android, keputusan N47c)", () => {
  it("menjumlahkan baris dan biaya tambahan, lalu mengurangi diskon nominal", () => {
    const h = hitungPenawaran({
      baris: [baris(2_500_000, 2), baris(150_000, 12), baris(125_000, 2)],
      biayaTambahan: [{ nominalRp: 1_000_000 }],
      diskon: { jenis: "NOMINAL", nilaiBp: null, nominalRp: 805_000 },
      termin: [{ persenBp: 5000 }, { persenBp: 3000 }, { persenBp: 2000 }],
    });
    expect(h).toEqual({ subtotalRp: 8_050_000, diskonRp: 805_000, totalRp: 7_245_000, terminRp: [3_622_500, 2_173_500, 1_449_000] });
  });

  it("diskon persen dibulatkan ke bawah per rupiah", () => {
    const h = hitungPenawaran({
      baris: [baris(33_333, 1)],
      biayaTambahan: [],
      diskon: { jenis: "PERSEN", nilaiBp: 1000, nominalRp: null },
      termin: [{ persenBp: 10_000 }],
    });
    expect(h.diskonRp).toBe(3333);
    expect(h.totalRp).toBe(30_000);
  });

  it("tanpa diskon total sama dengan subtotal", () => {
    const h = hitungPenawaran({ baris: [baris(10_000, 3)], biayaTambahan: [], diskon: null, termin: [{ persenBp: 10_000 }] });
    expect(h).toMatchObject({ diskonRp: 0, totalRp: 30_000, terminRp: [30_000] });
  });
});

describe("bagiTermin", () => {
  it("membulatkan ke bawah dan memasukkan sisa ke termin terakhir", () => {
    expect(bagiTermin(100_001, [3333, 3333, 3334])).toEqual([33_330, 33_330, 33_341]);
    expect(bagiTermin(100_001, [3333, 3333, 3334]).reduce((a, b) => a + b, 0)).toBe(100_001);
  });
});
