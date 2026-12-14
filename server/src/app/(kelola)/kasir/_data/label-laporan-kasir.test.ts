import { describe, expect, it } from "vitest";
import { porsiMetode, teksSelisih, teksVoid } from "./label-laporan-kasir";

const metode = (tunai: number, qris: number, transfer: number) => [
  { metode: "TUNAI" as const, jumlahTransaksi: tunai > 0 ? 1 : 0, totalRp: tunai },
  { metode: "QRIS" as const, jumlahTransaksi: qris > 0 ? 1 : 0, totalRp: qris },
  { metode: "TRANSFER" as const, jumlahTransaksi: transfer > 0 ? 1 : 0, totalRp: transfer },
];

describe("label laporan kasir", () => {
  it("selisih ditulis dengan kata, bukan hanya tanda minus", () => {
    expect(teksSelisih(0)).toBe("Cocok");
    expect(teksSelisih(-1000)).toBe("Kurang Rp 1.000");
    expect(teksSelisih(2500)).toBe("Lebih Rp 2.500");
  });

  it("porsi metode berjumlah 100 persen dan nol bila belum ada penjualan", () => {
    const p = porsiMetode(metode(1, 1, 1));
    expect(p.reduce((t, m) => t + m.persen, 0)).toBe(100);
    expect(porsiMetode(metode(135_000, 111_000, 150_000)).map((m) => m.persen)).toEqual([34, 28, 38]);
    expect(porsiMetode(metode(0, 0, 0)).map((m) => m.persen)).toEqual([0, 0, 0]);
  });

  it("ringkasan void hanya menyebut yang ada", () => {
    expect(teksVoid({ disetujui: 0, ditolak: 0, menunggu: 0, kedaluwarsa: 0, tunaiDikembalikanRp: 0 })).toBe("Tidak ada");
    expect(teksVoid({ disetujui: 1, ditolak: 0, menunggu: 0, kedaluwarsa: 2, tunaiDikembalikanRp: 0 })).toBe("1 dibatalkan, 2 kedaluwarsa");
  });
});
