import { describe, expect, it } from "vitest";
import contohDetail from "@/kontrak/master-produk/contoh/detail-berhasil.json";
import contohRiwayat from "@/kontrak/master-produk/contoh/riwayat-berhasil.json";
import {
  BUTIR_CHECKLIST,
  skemaPermintaanBuatProduk,
  skemaPermintaanUbahStatusProduk,
  skemaProdukKelola,
  skemaRiwayatHarga,
} from "@/kontrak/master-produk/kontrak";

/** Aturan khusus kontrak master produk (MST-02, MST-03, MST-05, MST-09) di luar tes data contoh umum. */

const produk = contohDetail.produk;
const riwayat = contohRiwayat.riwayat[0];

describe("skema produk kelola", () => {
  it("checklist memuat 13 butir bagian 9 dalam urutan tetap", () => {
    expect(BUTIR_CHECKLIST).toHaveLength(13);
    expect(skemaProdukKelola.safeParse({ ...produk, checklist: [...produk.checklist].reverse() }).success).toBe(false);
    expect(skemaProdukKelola.safeParse({ ...produk, checklist: produk.checklist.slice(1) }).success).toBe(false);
  });

  it("kode P wajib Jalur Cetak dan kode W wajib Jalur Proyek", () => {
    expect(skemaProdukKelola.safeParse({ ...produk, jalur: "PROYEK" }).success).toBe(false);
  });

  it("NONAKTIF wajib beralasan dan status lain tanpa alasan nonaktif", () => {
    expect(skemaProdukKelola.safeParse({ ...produk, status: "NONAKTIF" }).success).toBe(false);
    expect(skemaProdukKelola.safeParse({ ...produk, status: "NONAKTIF", alasanNonaktif: "Musim sepi" }).success).toBe(true);
    expect(skemaProdukKelola.safeParse({ ...produk, alasanNonaktif: "Musim sepi" }).success).toBe(false);
  });

  it("adaHarga harus sesuai harga varian", () => {
    expect(skemaProdukKelola.safeParse({ ...produk, adaHarga: false }).success).toBe(false);
  });
});

describe("permintaan", () => {
  const buat = {
    kode: "P13",
    nama: "Kalender",
    kategori: "Media Cetak",
    subkategori: null,
    satuanJual: "PCS",
    satuanProduksi: null,
    bolehKasir: false,
    estimasi: null,
    varianAwal: { nama: "Standar", moq: null, kelipatan: null, catatan: null },
  };

  it("satuan wajib dari Master Satuan ditambah BLOK (MST-01, A4)", () => {
    expect(skemaPermintaanBuatProduk.safeParse({ ...buat, satuanJual: "BLOK" }).success).toBe(true);
    expect(skemaPermintaanBuatProduk.safeParse({ ...buat, satuanJual: "RIM" }).success).toBe(false);
  });

  it("MOQ dan kelipatan bilangan bulat positif atau kosong (R14)", () => {
    expect(skemaPermintaanBuatProduk.safeParse({ ...buat, varianAwal: { ...buat.varianAwal, moq: 0 } }).success).toBe(false);
    expect(skemaPermintaanBuatProduk.safeParse({ ...buat, varianAwal: { ...buat.varianAwal, kelipatan: 1.5 } }).success).toBe(false);
  });

  it("menonaktifkan wajib beralasan", () => {
    expect(skemaPermintaanUbahStatusProduk.safeParse({ status: "NONAKTIF", alasan: null }).success).toBe(false);
    expect(skemaPermintaanUbahStatusProduk.safeParse({ status: "NONAKTIF", alasan: "  " }).success).toBe(false);
  });
});

describe("riwayat harga", () => {
  it("harga berlaku wajib bertanggal berlaku; menunggu wajib punya permintaan persetujuan", () => {
    expect(skemaRiwayatHarga.safeParse({ ...riwayat, berlakuSejak: null }).success).toBe(false);
    expect(skemaRiwayatHarga.safeParse({ ...riwayat, status: "MENUNGGU", berlakuSejak: null }).success).toBe(false);
  });

  it("tanpa permintaan persetujuan hanya untuk perubahan langsung Owner (N29e)", () => {
    const manager = { ...riwayat, pemohon: { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" } };
    expect(skemaRiwayatHarga.safeParse(manager).success).toBe(false);
  });

  it("ditolak wajib punya alasan penolakan", () => {
    const ditolak = {
      ...riwayat,
      status: "DITOLAK",
      berlakuSejak: null,
      persetujuan: { id: "apv-0008", nomor: "APV-0008" },
      diputuskan: { oleh: { id: "usr-surya", nama: "Surya" }, waktu: "2026-12-09T10:00:00+07:00", alasan: null },
    };
    expect(skemaRiwayatHarga.safeParse(ditolak).success).toBe(false);
    expect(
      skemaRiwayatHarga.safeParse({ ...ditolak, diputuskan: { ...ditolak.diputuskan, alasan: "Belum waktunya" } }).success,
    ).toBe(true);
  });
});
