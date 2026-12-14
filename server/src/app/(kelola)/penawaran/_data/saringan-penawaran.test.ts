import { describe, expect, it } from "vitest";
import { adaSaringan, bacaSaringan, keKueri, tulisQuery, ubahSaringan } from "./saringan-penawaran";

describe("saringan penawaran di URL", () => {
  it("membaca nilai sah dan mengabaikan nilai asing", () => {
    expect(bacaSaringan({ status: "TERKIRIM", jalur: "PROYEK", cari: "  sari ", kursor: "abc_1" })).toEqual({
      status: "TERKIRIM",
      jalur: "PROYEK",
      cari: "sari",
      kursor: "abc_1",
    });
    expect(bacaSaringan({ status: "ASAL", jalur: "GABUNGAN", kursor: "a b" })).toEqual({ status: null, jalur: null, cari: "", kursor: null });
  });

  it("menulis query berurutan tetap dan pulang-pergi tanpa berubah", () => {
    const s = bacaSaringan({ cari: "kopi", status: "DRAF", jalur: "CETAK" });
    expect(tulisQuery(s)).toBe("?status=DRAF&jalur=CETAK&cari=kopi");
    expect(bacaSaringan(Object.fromEntries(new URLSearchParams(tulisQuery(s))))).toEqual(s);
    expect(keKueri(s)).toEqual({ status: "DRAF", jalur: "CETAK", cari: "kopi" });
  });

  it("perubahan saringan kembali ke halaman pertama, pindah halaman tidak mengubah saringan", () => {
    const s = { ...bacaSaringan({ status: "DRAF" }), kursor: "k1" };
    expect(ubahSaringan(s, { jalur: "CETAK" }).kursor).toBeNull();
    expect(ubahSaringan(s, { kursor: "k2" })).toEqual({ ...s, kursor: "k2" });
    expect(adaSaringan({ ...bacaSaringan({}), kursor: "k1" })).toBe(false);
  });
});
