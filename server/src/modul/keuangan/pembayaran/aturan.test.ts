import { describe, expect, it } from "vitest";
import { hitungSaldoPesanan, rencanakanAlokasi, statusBayarInvoice } from "./aturan";

/** TASK-036: aturan murni alokasi (R16) dan saldo pesanan (BYR-11). Angka uang angka uji. */

describe("rencanakanAlokasi", () => {
  it("satu pembayaran menutup beberapa invoice berurutan tanpa melebihi nominalnya (kasus 6, R16)", () => {
    const hasil = rencanakanAlokasi(
      [{ id: "b1", sisaRp: 150 }],
      [
        { id: "i1", sisaRp: 100 },
        { id: "i2", sisaRp: 100 },
      ],
    );
    expect(hasil).toEqual([
      { pembayaranId: "b1", invoiceId: "i1", nominalRp: 100 },
      { pembayaranId: "b1", invoiceId: "i2", nominalRp: 50 },
    ]);
    expect(hasil.reduce((t, a) => t + a.nominalRp, 0)).toBeLessThanOrEqual(150);
  });

  it("bayar kurang hanya menutup sebagian invoice (kasus 3)", () => {
    expect(rencanakanAlokasi([{ id: "b1", sisaRp: 40 }], [{ id: "i1", sisaRp: 100 }])).toEqual([
      { pembayaranId: "b1", invoiceId: "i1", nominalRp: 40 },
    ]);
  });

  it("bayar lebih atau dua kali menyisakan dana tanpa alokasi (kasus 4 dan 5)", () => {
    const hasil = rencanakanAlokasi(
      [
        { id: "b1", sisaRp: 100 },
        { id: "b2", sisaRp: 100 },
      ],
      [{ id: "i1", sisaRp: 100 }],
    );
    expect(hasil).toEqual([{ pembayaranId: "b1", invoiceId: "i1", nominalRp: 100 }]);
  });

  it("tanpa invoice terbuka tidak ada alokasi", () => {
    expect(rencanakanAlokasi([{ id: "b1", sisaRp: 100 }], [])).toEqual([]);
    expect(rencanakanAlokasi([{ id: "b1", sisaRp: 0 }], [{ id: "i1", sisaRp: 100 }])).toEqual([]);
  });
});

describe("hitungSaldoPesanan (BYR-11)", () => {
  const bayar = (status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK", nominalRp: number, dibalik = false) => ({
    status,
    nominalRp,
    dibalik,
  });

  it("hanya dana terverifikasi yang belum dibalik mengurangi sisa", () => {
    const s = hitungSaldoPesanan(1000, 500, [
      bayar("TERVERIFIKASI", 300),
      bayar("MENUNGGU_VERIFIKASI", 700),
      bayar("DITOLAK", 200),
      bayar("TERVERIFIKASI", 400, true),
    ]);
    expect(s).toEqual({
      totalRp: 1000,
      terverifikasiRp: 300,
      menungguVerifikasiRp: 700,
      direfundRp: 0,
      sisaRp: 700,
      kelebihanRp: 0,
      dpSyaratRp: 500,
      dpTerverifikasi: false,
    });
  });

  it("kelebihan bayar dihitung dari dana bersih di atas total (kasus 4)", () => {
    expect(hitungSaldoPesanan(1000, 500, [bayar("TERVERIFIKASI", 1200)])).toMatchObject({
      sisaRp: 0,
      kelebihanRp: 200,
      dpTerverifikasi: true,
    });
    expect(hitungSaldoPesanan(1000, 500, [bayar("TERVERIFIKASI", 1200)], 200)).toMatchObject({ sisaRp: 0, kelebihanRp: 0 });
  });
});

describe("statusBayarInvoice", () => {
  it("terbit, sebagian, atau lunas menurut dana terverifikasi", () => {
    expect(statusBayarInvoice(100, 0)).toBe("TERBIT");
    expect(statusBayarInvoice(100, 1)).toBe("SEBAGIAN_DIBAYAR");
    expect(statusBayarInvoice(100, 100)).toBe("LUNAS");
  });
});
