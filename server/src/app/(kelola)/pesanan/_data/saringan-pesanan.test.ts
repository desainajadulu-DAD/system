import { describe, expect, it } from "vitest";
import type { PesananContoh } from "./pesanan-contoh";
import {
  bacaSaringan,
  SARINGAN_BAWAAN,
  terapkanSaringan,
  tulisQuery,
  ubahSaringan,
} from "./saringan-pesanan";

// Saringan tabel disimpan di URL (WEB-02, WEB-03) agar tombol kembali dan muat ulang memulihkan layar.
describe("membaca saringan dari URL", () => {
  it("memakai nilai bawaan bila URL kosong", () => {
    expect(bacaSaringan({})).toEqual(SARINGAN_BAWAAN);
  });

  it("membaca semua saringan yang sah", () => {
    expect(
      bacaSaringan({
        status: "QC",
        jalur: "PROYEK",
        cari: "  toko  ",
        urut: "pelanggan",
        arah: "turun",
        halaman: "3",
      }),
    ).toEqual({ status: "QC", jalur: "PROYEK", cari: "toko", urut: "pelanggan", arah: "turun", halaman: 3 });
  });

  it("mengabaikan nilai yang tidak dikenal tanpa galat", () => {
    expect(
      bacaSaringan({ status: "HILANG", jalur: "lain", urut: "harga", arah: "acak", halaman: "-2" }),
    ).toEqual(SARINGAN_BAWAAN);
    expect(bacaSaringan({ halaman: "2.5" }).halaman).toBe(1);
    expect(bacaSaringan({ halaman: "abc" }).halaman).toBe(1);
  });

  it("memakai nilai pertama bila parameter berulang dan memotong kata cari yang terlalu panjang", () => {
    expect(bacaSaringan({ status: ["QC", "SELESAI"] }).status).toBe("QC");
    expect(bacaSaringan({ cari: "a".repeat(500) }).cari).toHaveLength(100);
  });
});

describe("menulis saringan ke URL", () => {
  it("menghasilkan URL bersih bila semua bawaan", () => {
    expect(tulisQuery(SARINGAN_BAWAAN)).toBe("");
  });

  it("hanya menulis nilai yang berbeda dari bawaan, dengan urutan tetap", () => {
    expect(tulisQuery({ ...SARINGAN_BAWAAN, halaman: 2, status: "QC", cari: "toko jaya" })).toBe(
      "?status=QC&cari=toko+jaya&halaman=2",
    );
  });

  it("bolak-balik baca dan tulis menghasilkan saringan yang sama", () => {
    const saringan = { status: "SELESAI", jalur: "CETAK", cari: "a&b", urut: "nomor", arah: "turun", halaman: 4 } as const;
    const query = new URLSearchParams(tulisQuery(saringan));
    expect(bacaSaringan(Object.fromEntries(query))).toEqual(saringan);
  });
});

describe("mengubah saringan", () => {
  it("kembali ke halaman 1 saat saringan selain halaman berubah", () => {
    const awal = { ...SARINGAN_BAWAAN, halaman: 3 };
    expect(ubahSaringan(awal, { status: "QC" }).halaman).toBe(1);
    expect(ubahSaringan(awal, { halaman: 4 }).halaman).toBe(4);
  });
});

describe("menerapkan saringan ke data", () => {
  const data: PesananContoh[] = [
    { nomor: "CONTOH-0001", pelanggan: "Toko Sinar", produk: "Spanduk", jalur: "CETAK", status: "QC", tenggat: "2026-12-10" },
    { nomor: "CONTOH-0002", pelanggan: "Kafe Senja", produk: "Neon box", jalur: "PROYEK", status: "PRODUKSI", tenggat: "2026-12-05" },
    { nomor: "CONTOH-0003", pelanggan: "Toko Makmur", produk: "Stiker", jalur: "CETAK", status: "QC", tenggat: "2026-12-20" },
  ];

  it("menyaring status, jalur, dan kata cari di nomor atau pelanggan tanpa membedakan huruf besar", () => {
    expect(terapkanSaringan(data, { ...SARINGAN_BAWAAN, status: "QC" }).baris.map((p) => p.nomor)).toEqual([
      "CONTOH-0001",
      "CONTOH-0003",
    ]);
    expect(terapkanSaringan(data, { ...SARINGAN_BAWAAN, jalur: "PROYEK" }).total).toBe(1);
    expect(terapkanSaringan(data, { ...SARINGAN_BAWAAN, cari: "TOKO" }).total).toBe(2);
    expect(terapkanSaringan(data, { ...SARINGAN_BAWAAN, cari: "0002" }).baris[0]?.nomor).toBe("CONTOH-0002");
  });

  it("mengurutkan naik dan turun tanpa mengubah data asal", () => {
    const naik = terapkanSaringan(data, SARINGAN_BAWAAN).baris.map((p) => p.nomor);
    expect(naik).toEqual(["CONTOH-0002", "CONTOH-0001", "CONTOH-0003"]);
    const turun = terapkanSaringan(data, { ...SARINGAN_BAWAAN, urut: "pelanggan", arah: "turun" });
    expect(turun.baris.map((p) => p.pelanggan)).toEqual(["Toko Sinar", "Toko Makmur", "Kafe Senja"]);
    expect(data[0]?.nomor).toBe("CONTOH-0001");
  });

  it("membagi halaman dan menjepit halaman di luar jangkauan", () => {
    const hasil = terapkanSaringan(data, { ...SARINGAN_BAWAAN, halaman: 2 }, 2);
    expect(hasil).toMatchObject({ total: 3, halaman: 2, jumlahHalaman: 2 });
    expect(hasil.baris).toHaveLength(1);
    expect(terapkanSaringan(data, { ...SARINGAN_BAWAAN, halaman: 9 }, 2).halaman).toBe(2);
    const kosong = terapkanSaringan(data, { ...SARINGAN_BAWAAN, cari: "tidak ada" }, 2);
    expect(kosong).toMatchObject({ total: 0, halaman: 1, jumlahHalaman: 1, baris: [] });
  });
});
