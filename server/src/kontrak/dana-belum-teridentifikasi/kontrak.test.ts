import { describe, expect, it } from "vitest";
import { skemaDana, skemaPermintaanCocokkanDana } from "@/kontrak/dana-belum-teridentifikasi/kontrak";
import contohCocokkan from "./contoh/cocokkan-berhasil.json";
import contohDetail from "./contoh/detail-berhasil.json";
import contohPermintaan from "./contoh/cocokkan-permintaan.json";

/** Aturan khusus kontrak dana belum teridentifikasi (TASK-036, N59) di luar tes data contoh umum. */

const sah = (data: unknown) => skemaDana.safeParse(data).success;
const sebagian = contohDetail.dana;

describe("kontrak dana belum teridentifikasi", () => {
  it("dicocokkan ditambah sisa harus sama dengan nominal", () => {
    expect(sah(sebagian)).toBe(true);
    expect(sah({ ...sebagian, sisaRp: 300000 })).toBe(false);
  });

  it("pembayaran ditolak atau dibalik tidak memakai dana", () => {
    const ditolak = sebagian.pembayaran.map((p) => ({ ...p, status: "DITOLAK" }));
    expect(sah({ ...sebagian, pembayaran: ditolak })).toBe(false);
    expect(
      sah({ ...sebagian, pembayaran: ditolak, dicocokkanRp: 0, sisaRp: 750000, status: "BELUM_DICOCOKKAN" }),
    ).toBe(true);
    const dibalik = sebagian.pembayaran.map((p) => ({ ...p, dibalik: true }));
    expect(sah({ ...sebagian, pembayaran: dibalik, dicocokkanRp: 0, sisaRp: 750000, status: "BELUM_DICOCOKKAN" })).toBe(true);
  });

  it("status mengikuti nominal yang dicocokkan; dana habis tidak bisa dicocokkan lagi", () => {
    expect(sah({ ...sebagian, status: "DICOCOKKAN" })).toBe(false);
    expect(sah(contohCocokkan.dana)).toBe(true);
    expect(sah({ ...contohCocokkan.dana, bolehCocokkan: true, alasanTidakBolehCocokkan: null })).toBe(false);
  });

  it("satu pesanan hanya sekali dalam satu pencocokan", () => {
    expect(skemaPermintaanCocokkanDana.safeParse(contohPermintaan).success).toBe(true);
    const ganda = { ...contohPermintaan, alokasi: [contohPermintaan.alokasi[0], contohPermintaan.alokasi[0]] };
    expect(skemaPermintaanCocokkanDana.safeParse(ganda).success).toBe(false);
  });
});
