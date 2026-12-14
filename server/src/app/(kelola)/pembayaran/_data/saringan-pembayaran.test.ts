import { describe, expect, it } from "vitest";
import { adaSaringan, bacaSaringan, keKueri, SARINGAN_BAWAAN, tulisQuery, ubahSaringan } from "./saringan-pembayaran";

describe("saringan pembayaran di URL", () => {
  it("bawaan adalah antrean menunggu verifikasi tanpa saringan lain", () => {
    expect(bacaSaringan({})).toEqual(SARINGAN_BAWAAN);
    expect(SARINGAN_BAWAAN.status).toBe("MENUNGGU_VERIFIKASI");
    expect(keKueri(SARINGAN_BAWAAN)).toEqual({ status: "MENUNGGU_VERIFIKASI" });
  });

  it("membaca nilai sah dan mengganti nilai asing dengan bawaan", () => {
    expect(bacaSaringan({ status: "DITOLAK", metode: "QRIS", cari: "  sari ", kursor: "k_2" })).toEqual({
      status: "DITOLAK",
      metode: "QRIS",
      cari: "sari",
      kursor: "k_2",
    });
    expect(bacaSaringan({ status: "LUNAS", metode: "KARTU_KREDIT", kursor: "<x>" })).toEqual(SARINGAN_BAWAAN);
  });

  it("membatasi kata cari 100 huruf dan memakai nilai pertama bila parameter ganda", () => {
    expect(bacaSaringan({ cari: "x".repeat(150) }).cari).toHaveLength(100);
    expect(bacaSaringan({ metode: ["TUNAI", "QRIS"] }).metode).toBe("TUNAI");
  });

  it("menulis query hanya untuk nilai di luar bawaan, bolak-balik tanpa kehilangan nilai", () => {
    expect(tulisQuery(SARINGAN_BAWAAN)).toBe("");
    const s = bacaSaringan({ status: "TERVERIFIKASI", metode: "TRANSFER", cari: "a&b" });
    expect(tulisQuery(s)).toBe("?status=TERVERIFIKASI&metode=TRANSFER&cari=a%26b");
    expect(bacaSaringan(Object.fromEntries(new URLSearchParams(tulisQuery(s))))).toEqual(s);
  });

  it("mengubah saringan kembali ke halaman pertama, pindah halaman saja tidak", () => {
    const halaman2 = ubahSaringan(SARINGAN_BAWAAN, { kursor: "k2" });
    expect(halaman2.kursor).toBe("k2");
    expect(ubahSaringan(halaman2, { metode: "QRIS" }).kursor).toBeNull();
    expect(adaSaringan(halaman2)).toBe(false);
    expect(adaSaringan(ubahSaringan(halaman2, { cari: "psn" }))).toBe(true);
  });

  it("kueri kontrak memuat semua saringan yang terisi", () => {
    expect(keKueri({ status: "DITOLAK", metode: "TUNAI", cari: "budi", kursor: "k3" })).toEqual({
      status: "DITOLAK",
      metode: "TUNAI",
      cari: "budi",
      kursor: "k3",
    });
  });
});
