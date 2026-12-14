import { describe, expect, it } from "vitest";
import { adaSaringan, bacaSaringan, keKueri, SARINGAN_BAWAAN, tulisQuery, ubahSaringan } from "./saringan-pesanan";

describe("saringan pesanan di URL", () => {
  it("membaca nilai sah dan mengganti nilai asing dengan bawaan", () => {
    expect(bacaSaringan({})).toEqual(SARINGAN_BAWAAN);
    expect(
      bacaSaringan({ status: "PRODUKSI", jalur: "GABUNGAN", pj: "SAYA", tenggat: "TUJUH_HARI", terlambat: "ya", cari: "  kopi ", kursor: "abc_1" }),
    ).toEqual({ status: "PRODUKSI", jalur: "GABUNGAN", penanggungJawab: "SAYA", tenggat: "TUJUH_HARI", terlambat: true, cari: "kopi", kursor: "abc_1" });
    expect(bacaSaringan({ status: "NGAWUR", jalur: "LAIN", pj: "a b", tenggat: "BESOK", terlambat: "1", kursor: "<x>" })).toEqual(SARINGAN_BAWAAN);
  });

  it("membatasi kata cari 100 huruf dan memakai nilai pertama bila parameter ganda", () => {
    expect(bacaSaringan({ cari: "x".repeat(150) }).cari).toHaveLength(100);
    expect(bacaSaringan({ jalur: ["PROYEK", "CETAK"] }).jalur).toBe("PROYEK");
  });

  it("menulis query dengan urutan tetap dan bolak-balik tanpa kehilangan nilai", () => {
    const s = bacaSaringan({ cari: "a&b", terlambat: "ya", jalur: "CETAK", status: "QC" });
    expect(tulisQuery(s)).toBe("?status=QC&jalur=CETAK&terlambat=ya&cari=a%26b");
    expect(bacaSaringan(Object.fromEntries(new URLSearchParams(tulisQuery(s))))).toEqual(s);
    expect(tulisQuery(SARINGAN_BAWAAN)).toBe("");
  });

  it("mengubah saringan mengembalikan ke halaman pertama, pindah halaman saja tidak", () => {
    const halaman2 = ubahSaringan(SARINGAN_BAWAAN, { kursor: "k2" });
    expect(halaman2.kursor).toBe("k2");
    expect(ubahSaringan(halaman2, { jalur: "PROYEK" }).kursor).toBeNull();
    expect(adaSaringan(halaman2)).toBe(false);
    expect(adaSaringan(ubahSaringan(halaman2, { terlambat: true }))).toBe(true);
  });

  it("menjadi kueri kontrak tanpa kunci kosong", () => {
    expect(keKueri(SARINGAN_BAWAAN)).toEqual({});
    expect(keKueri(bacaSaringan({ pj: "SAYA", terlambat: "ya", tenggat: "HARI_INI" }))).toEqual({
      penanggungJawab: "SAYA",
      terlambat: "ya",
      tenggat: "HARI_INI",
    });
  });
});
