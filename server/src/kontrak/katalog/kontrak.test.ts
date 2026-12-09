import { describe, expect, it } from "vitest";
import contohDaftar from "@/kontrak/katalog/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/katalog/contoh/detail-berhasil.json";
import {
  endpointHitungHarga,
  skemaHarga,
  skemaPermintaanHitungHarga,
  skemaProduk,
  type Hitungan,
  type PermintaanHitungHarga,
  type Produk,
} from "@/kontrak/katalog/kontrak";

/** Aturan khusus kontrak katalog (MST-02, MST-05 sampai MST-08, R14) di luar tes data contoh umum. */

const daftar = contohDaftar.produk as Produk[];

function cariVarian(varianId: string) {
  for (const produk of daftar) {
    const varian = produk.varian.find((v) => v.id === varianId);
    if (varian) return { produk, varian };
  }
  throw new Error(`Varian ${varianId} tidak ada di data contoh daftar produk.`);
}

function contohHitung(nama: string): unknown {
  const contoh = endpointHitungHarga.contoh.find((c) => c.nama === nama);
  if (!contoh) throw new Error(`Contoh ${nama} tidak ada.`);
  return contoh.data;
}

describe("daftar produk contoh", () => {
  it("memuat 18 produk P01–P12 dan W01–W06 (TASK-020)", () => {
    const kode = daftar.map((p) => p.kode);
    const harapan = [
      ...Array.from({ length: 12 }, (_, i) => `P${String(i + 1).padStart(2, "0")}`),
      ...Array.from({ length: 6 }, (_, i) => `W${String(i + 1).padStart(2, "0")}`),
    ];
    expect(kode).toEqual(harapan);
  });

  it("produk P berjalur CETAK dan produk W berjalur PROYEK (model dua jalur)", () => {
    for (const produk of daftar) {
      expect(produk.jalur).toBe(produk.kode.startsWith("P") ? "CETAK" : "PROYEK");
    }
  });

  it.each([
    ["P01", "Standar", 100],
    ["P02", "Standar", 100],
    ["P04", "DTF", 2],
    ["P04", "Sablon", 12],
    ["P07", "Nota NCR", 40],
    ["P11", "Standar", 100],
  ] as const)("MOQ %s varian %s = %i sesuai keputusan B4–B8 (MST-06)", (kode, namaVarian, moq) => {
    const produk = daftar.find((p) => p.kode === kode);
    expect(produk?.varian.find((v) => v.nama === namaVarian)?.moq).toBe(moq);
  });

  it.each([
    ["W01", { min: 3, maks: 7, satuan: "HARI_KERJA" }],
    ["W03", { min: 2, maks: 3, satuan: "MINGGU" }],
    ["W06", { min: 3, maks: 4, satuan: "MINGGU" }],
  ] as const)("estimasi %s sesuai keputusan B1–B3 (MST-06)", (kode, estimasi) => {
    expect(daftar.find((p) => p.kode === kode)?.estimasi).toEqual(estimasi);
  });

  it("adaHarga sama dengan ada atau tidaknya harga di salah satu varian (MST-08)", () => {
    for (const produk of daftar) {
      expect(produk.adaHarga).toBe(produk.varian.some((v) => v.harga !== null));
    }
  });

  it("detail contoh sama persis dengan produk yang sama di daftar", () => {
    expect(contohDetail.produk).toEqual(daftar.find((p) => p.id === contohDetail.produk.id));
  });
});

describe("produk", () => {
  const dasar = daftar.find((p) => p.kode === "P04") as Produk;

  it("wajib punya minimal satu varian", () => {
    expect(skemaProduk.safeParse({ ...dasar, varian: [] }).success).toBe(false);
  });

  it("estimasi maks tidak boleh lebih kecil dari min", () => {
    expect(skemaProduk.safeParse({ ...dasar, estimasi: { min: 4, maks: 3, satuan: "MINGGU" } }).success).toBe(false);
  });
});

describe("harga", () => {
  it("menolak harga pecahan (uang bilangan bulat rupiah)", () => {
    const harga = { metode: "PER_SATUAN", tingkat: [{ jumlahMin: 1, jumlahMaks: null, hargaRp: 1500.5 }] };
    expect(skemaHarga.safeParse(harga).success).toBe(false);
  });

  it("rentang jumlah wajib berurutan tanpa tumpang tindih", () => {
    const tumpang = {
      metode: "PER_SATUAN",
      tingkat: [
        { jumlahMin: 1, jumlahMaks: 10, hargaRp: 2000 },
        { jumlahMin: 10, jumlahMaks: null, hargaRp: 1500 },
      ],
    };
    expect(skemaHarga.safeParse(tumpang).success).toBe(false);
  });

  it("hanya rentang terakhir yang boleh tanpa batas atas", () => {
    const terbuka = {
      metode: "PER_SATUAN",
      tingkat: [
        { jumlahMin: 1, jumlahMaks: null, hargaRp: 2000 },
        { jumlahMin: 11, jumlahMaks: null, hargaRp: 1500 },
      ],
    };
    expect(skemaHarga.safeParse(terbuka).success).toBe(false);
  });
});

describe("hitung harga", () => {
  it("menolak jumlah nol, pecahan, dan ukuran nol", () => {
    const dasar = { varianId: "var-p12-standar", jumlah: 1, ukuran: { lebarCm: 300, tinggiCm: 100 } };
    expect(skemaPermintaanHitungHarga.safeParse({ ...dasar, jumlah: 0 }).success).toBe(false);
    expect(skemaPermintaanHitungHarga.safeParse({ ...dasar, jumlah: 1.5 }).success).toBe(false);
    expect(skemaPermintaanHitungHarga.safeParse({ ...dasar, ukuran: { lebarCm: 0, tinggiCm: 100 } }).success).toBe(false);
  });

  // Tabel contoh TASK-021: hasil di data contoh dihitung ulang dari harga di daftar produk contoh.
  it.each([
    ["permintaan-banner", "banner"],
    ["permintaan-stiker", "stiker"],
    ["permintaan-nota", "nota"],
  ])("%s → %s cocok dengan harga daftar dan pembulatan ke rupiah terdekat", (namaPermintaan, namaHasil) => {
    const permintaan = contohHitung(namaPermintaan) as PermintaanHitungHarga;
    const { hitungan } = contohHitung(namaHasil) as { hitungan: Hitungan };
    const { produk, varian } = cariVarian(permintaan.varianId);
    const harga = varian.harga;
    if (!harga) throw new Error("Varian tabel contoh wajib punya harga.");
    const tingkat = harga.tingkat.find(
      (t) => permintaan.jumlah >= t.jumlahMin && (t.jumlahMaks === null || permintaan.jumlah <= t.jumlahMaks),
    );

    expect(hitungan.produkId).toBe(produk.id);
    expect(hitungan.varianId).toBe(varian.id);
    expect(hitungan.jumlah).toBe(permintaan.jumlah);
    expect(hitungan.hargaSatuanRp).toBe(tingkat?.hargaRp);
    if (harga.metode === "PER_M2") {
      const luas = (permintaan.ukuran?.lebarCm ?? 0) * (permintaan.ukuran?.tinggiCm ?? 0);
      expect(hitungan.luasCm2).toBe(luas);
      expect(hitungan.totalRp).toBe(Math.round((hitungan.hargaSatuanRp * luas * permintaan.jumlah) / 10_000));
    } else {
      expect(hitungan.luasCm2).toBeNull();
      expect(hitungan.totalRp).toBe(hitungan.hargaSatuanRp * permintaan.jumlah);
    }
    // Pembulatan masih nilai sementara sampai keputusan N4.
    expect(hitungan.pembulatan).toEqual({ aturan: "KE_RUPIAH_TERDEKAT", sementara: true });
  });

  it("kaos DTF 1 pcs ditolak karena di bawah MOQ 2 pcs (R14, tabel contoh TASK-021)", () => {
    const permintaan = contohHitung("permintaan-kaos-dtf") as PermintaanHitungHarga;
    expect(permintaan.jumlah).toBe(1);
    expect(cariVarian(permintaan.varianId).varian.moq).toBe(2);
    expect(contohHitung("kaos-dtf-di-bawah-moq")).toMatchObject({ kode: "JUMLAH_DI_BAWAH_MOQ" });
  });

  it("nota 40 blok diterima tepat di MOQ (tabel contoh TASK-021)", () => {
    const permintaan = contohHitung("permintaan-nota") as PermintaanHitungHarga;
    expect(permintaan.jumlah).toBe(40);
    expect(cariVarian(permintaan.varianId).varian.moq).toBe(40);
  });
});
