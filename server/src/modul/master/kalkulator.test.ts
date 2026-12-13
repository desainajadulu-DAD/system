import { describe, expect, it } from "vitest";
import type { Produk, UsulanHarga } from "@/kontrak/master/kontrak";
import { buatProdukAwal } from "./data-awal";
import { hitungHarga } from "./kalkulator";

/**
 * Tabel contoh TASK-021 (MST-07, MST-08, R14). PERHATIAN: semua harga di berkas ini adalah angka uji fiktif
 * untuk memeriksa rumus, bukan harga DAD. Harga resmi hanya dari Owner lewat daftar harga.
 */

const produkAwal = new Map(buatProdukAwal().map((p) => [p.kode, p]));
function produk(kode: string, ubah: Partial<Produk> = {}): Produk {
  const p = produkAwal.get(kode);
  if (p === undefined) throw new Error(`Produk uji ${kode} tidak ada.`);
  return { ...p, ...ubah };
}

function hargaUji(kodeProduk: string, tingkat: UsulanHarga["tingkat"]): UsulanHarga {
  const oleh = { id: "uji-owner", nama: "Owner uji", peran: "OWNER" as const };
  return {
    id: `HRG-${kodeProduk}-1`,
    kodeProduk,
    status: "DISETUJUI",
    tingkat,
    berlakuMulai: "2026-12-13",
    alasan: "Harga uji fiktif",
    diajukan: { oleh, pada: "2026-12-13T09:00:00+07:00" },
    keputusan: { oleh, pada: "2026-12-13T09:00:00+07:00", catatan: null },
  };
}

/** Banner uji: belum ada di data awal, jadi dibentuk dari P10 dengan satuan jual M2. */
const banner = produk("P10", {
  kode: "P90",
  nama: "Banner uji",
  satuanJual: "M2",
  varian: [{ id: "P90-V1", nama: "Flexi uji", spesifikasi: "Uji", moq: 1, kelipatan: 1, aktif: true }],
});
const hargaBanner = hargaUji("P90", [{ idVarian: "P90-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 25_000 }]);

describe("tabel contoh TASK-021", () => {
  it("banner 300 × 100 cm: 3 m² × harga per m²", () => {
    expect(hitungHarga(banner, hargaBanner, { cara: "LUAS", idVarian: "P90-V1", lebarCm: 300, tinggiCm: 100, jumlah: 1 })).toEqual({
      ok: true,
      totalRp: 75_000,
      hargaSatuanRp: 25_000,
      kuantitas: 30_000,
      pembulatan: "RUPIAH_TERDEKAT_SEMENTARA_N4",
    });
  });

  it("stiker A3 per lembar", () => {
    const stiker = produk("P10");
    const harga = hargaUji("P10", [
      { idVarian: "P10-V1", jumlahMin: 1, jumlahMaks: 9, hargaRp: 12_000 },
      { idVarian: "P10-V1", jumlahMin: 10, jumlahMaks: null, hargaRp: 10_000 },
    ]);
    expect(hitungHarga(stiker, harga, { cara: "JUMLAH", idVarian: "P10-V1", jumlah: 5 })).toMatchObject({ ok: true, totalRp: 60_000 });
    expect(hitungHarga(stiker, harga, { cara: "JUMLAH", idVarian: "P10-V1", jumlah: 10 })).toMatchObject({ ok: true, totalRp: 100_000 });
  });

  it("kaos DTF 1 pcs ditolak karena di bawah MOQ 2 (B6)", () => {
    const kaos = produk("P04");
    const harga = hargaUji("P04", [
      { idVarian: "P04-V1", jumlahMin: 2, jumlahMaks: null, hargaRp: 80_000 },
      { idVarian: "P04-V2", jumlahMin: 12, jumlahMaks: null, hargaRp: 60_000 },
    ]);
    expect(hitungHarga(kaos, harga, { cara: "JUMLAH", idVarian: "P04-V1", jumlah: 1 })).toMatchObject({
      ok: false,
      alasan: "DI_BAWAH_MOQ",
      pesan: "Jumlah minimal pesanan 2 PCS.",
    });
  });

  it("nota 40 blok diterima (MOQ 40 blok, A4 dan B7)", () => {
    const nota = produk("P07");
    const harga = hargaUji("P07", [{ idVarian: "P07-V1", jumlahMin: 40, jumlahMaks: null, hargaRp: 7_500 }]);
    expect(hitungHarga(nota, harga, { cara: "JUMLAH", idVarian: "P07-V1", jumlah: 40 })).toMatchObject({ ok: true, totalRp: 300_000 });
    expect(hitungHarga(nota, harga, { cara: "JUMLAH", idVarian: "P07-V1", jumlah: 39 })).toMatchObject({ ok: false, alasan: "DI_BAWAH_MOQ" });
  });
});

describe("aturan kalkulator", () => {
  it("produk tanpa harga resmi: harga lewat penawaran (MST-08)", () => {
    expect(hitungHarga(produk("P01"), null, { cara: "JUMLAH", idVarian: "P01-V1", jumlah: 100 })).toMatchObject({
      ok: false,
      alasan: "HARGA_LEWAT_PENAWARAN",
    });
  });

  it("kelipatan order dihitung sesudah MOQ, terpisah dari MOQ", () => {
    const p = produk("P01", { varian: [{ id: "P01-V1", nama: "Utama", spesifikasi: "Uji", moq: 50, kelipatan: 50, aktif: true }] });
    const harga = hargaUji("P01", [{ idVarian: "P01-V1", jumlahMin: 50, jumlahMaks: null, hargaRp: 3_000 }]);
    expect(hitungHarga(p, harga, { cara: "JUMLAH", idVarian: "P01-V1", jumlah: 100 })).toMatchObject({ ok: true, totalRp: 300_000 });
    expect(hitungHarga(p, harga, { cara: "JUMLAH", idVarian: "P01-V1", jumlah: 75 })).toMatchObject({ ok: false, alasan: "BUKAN_KELIPATAN" });
  });

  it("luas pecahan dihitung dari cm² dan dibulatkan sekali ke rupiah terdekat", () => {
    // 150 × 75 cm = 11.250 cm² = 1,125 m² → 28.125
    expect(hitungHarga(banner, hargaBanner, { cara: "LUAS", idVarian: "P90-V1", lebarCm: 150, tinggiCm: 75, jumlah: 1 })).toMatchObject({
      ok: true,
      totalRp: 28_125,
    });
    // 1 × 3 cm × Rp25.000/m² = 7,5 → 8 (setengah ke atas); 1 × 1 cm = 2,5 → 3
    const hargaKecil = hargaUji("P90", [{ idVarian: "P90-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 25_000 }]);
    expect(hitungHarga(banner, hargaKecil, { cara: "LUAS", idVarian: "P90-V1", lebarCm: 1, tinggiCm: 3, jumlah: 1 })).toMatchObject({
      totalRp: 8,
    });
    expect(hitungHarga(banner, hargaKecil, { cara: "LUAS", idVarian: "P90-V1", lebarCm: 1, tinggiCm: 1, jumlah: 1 })).toMatchObject({
      totalRp: 3,
    });
  });

  it("angka desimal, nol, atau negatif ditolak; cara hitung harus sesuai satuan jual", () => {
    const stiker = produk("P10");
    const harga = hargaUji("P10", [{ idVarian: "P10-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 10_000 }]);
    for (const jumlah of [0, -1, 1.5, Number.NaN]) {
      expect(hitungHarga(stiker, harga, { cara: "JUMLAH", idVarian: "P10-V1", jumlah })).toMatchObject({ ok: false, alasan: "ANGKA_TIDAK_SAH" });
    }
    expect(hitungHarga(stiker, harga, { cara: "LUAS", idVarian: "P10-V1", lebarCm: 10, tinggiCm: 10, jumlah: 1 })).toMatchObject({
      ok: false,
      alasan: "CARA_TIDAK_SESUAI",
    });
    expect(hitungHarga(banner, hargaBanner, { cara: "JUMLAH", idVarian: "P90-V1", jumlah: 3 })).toMatchObject({
      ok: false,
      alasan: "CARA_TIDAK_SESUAI",
    });
  });

  it("varian nonaktif dan jumlah di luar rentang ditolak", () => {
    const stiker = produk("P10", { varian: [{ id: "P10-V1", nama: "A3", spesifikasi: "A3", moq: 1, kelipatan: 1, aktif: false }] });
    const harga = hargaUji("P10", [{ idVarian: "P10-V1", jumlahMin: 1, jumlahMaks: 9, hargaRp: 10_000 }]);
    expect(hitungHarga(stiker, harga, { cara: "JUMLAH", idVarian: "P10-V1", jumlah: 1 })).toMatchObject({ alasan: "VARIAN_TIDAK_AKTIF" });
    expect(hitungHarga(produk("P10"), harga, { cara: "JUMLAH", idVarian: "P10-V1", jumlah: 10 })).toMatchObject({ alasan: "DI_LUAR_RENTANG" });
  });
});
