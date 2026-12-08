import { describe, expect, it } from "vitest";
import { BATAS_GAGAL_MASUK, LAMA_KUNCI_MD, akibatGagalMasuk } from "./aturan-masuk";

/** Aturan AKS-06: lima kali gagal berturut-turut mengunci akun 15 menit. */

const SEKARANG = new Date("2026-12-08T03:00:00.000Z");

describe("akibatGagalMasuk (AKS-06)", () => {
  it("angka aturan sesuai PRD: 5 kali gagal, kunci 15 menit", () => {
    expect(BATAS_GAGAL_MASUK).toBe(5);
    expect(LAMA_KUNCI_MD).toBe(15 * 60 * 1000);
  });

  it("gagal pertama sampai keempat hanya menambah hitungan, belum mengunci", () => {
    for (let sebelumnya = 0; sebelumnya < 4; sebelumnya++) {
      expect(akibatGagalMasuk(sebelumnya, SEKARANG)).toEqual({ gagalBerturut: sebelumnya + 1, terkunciSampai: null });
    }
  });

  it("gagal kelima mengunci tepat 15 menit dari sekarang", () => {
    const hasil = akibatGagalMasuk(4, SEKARANG);
    expect(hasil.terkunciSampai).toEqual(new Date("2026-12-08T03:15:00.000Z"));
  });

  it("saat dikunci hitungan kembali nol: satu kali salah setelah kunci habis tidak langsung mengunci lagi", () => {
    const kunci = akibatGagalMasuk(4, SEKARANG);
    expect(kunci.gagalBerturut).toBe(0);
    expect(akibatGagalMasuk(kunci.gagalBerturut, new Date("2026-12-08T03:20:00.000Z")).terkunciSampai).toBeNull();
  });
});
