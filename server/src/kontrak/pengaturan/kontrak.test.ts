import { describe, expect, it } from "vitest";
import { nilaiSesuaiJenis, skemaPengaturan, skemaPermintaanUbahPengaturan } from "@/kontrak/pengaturan/kontrak";

/** Aturan khusus kontrak pengaturan (PGT-01 sampai PGT-03) di luar tes data contoh umum. */

const surya = { id: "usr-surya", nama: "Surya" };
const dasar = {
  kunci: "batas_persetujuan_owner",
  label: "Batas persetujuan Owner",
  kelompok: "Persetujuan",
  keterangan: "Contoh",
  jenis: "rupiah",
  nilai: 30000,
  sumber: "Keputusan A5",
  berlakuSejak: "2026-12-06",
  diubahOleh: surya,
  diubahPada: "2026-12-06T10:00:00+07:00",
  terjadwal: null,
};

describe("nilai menurut jenis", () => {
  it.each([
    ["persen_bp", 5000, true],
    ["persen_bp", 10001, false],
    ["persen_bp", 50.5, false],
    ["rupiah", 30000, true],
    ["rupiah", 30000.5, false],
    ["rupiah", -1, false],
    ["meter", 0, false],
    ["teks", "BCA 123", true],
    ["teks", "   ", false],
    ["hari", "1", false],
  ] as const)("%s %j sah: %s", (jenis, nilai, sah) => {
    expect(nilaiSesuaiJenis(jenis, nilai)).toBe(sah);
  });
});

describe("item pengaturan", () => {
  it("menerima pengaturan yang belum diisi (nilai null, PGT-03)", () => {
    const kosong = { ...dasar, nilai: null, berlakuSejak: null, diubahOleh: null, diubahPada: null };
    expect(skemaPengaturan.safeParse(kosong).success).toBe(true);
  });

  it("menolak nilai yang tidak sesuai jenisnya", () => {
    expect(skemaPengaturan.safeParse({ ...dasar, nilai: "tiga puluh ribu" }).success).toBe(false);
  });

  it("perubahan terjadwal memakai jenis nilai yang sama", () => {
    const terjadwal = { nilai: 1.5, berlakuMulai: "2026-12-15", diubahOleh: surya, diubahPada: "2026-12-08T10:00:00+07:00" };
    expect(skemaPengaturan.safeParse({ ...dasar, terjadwal }).success).toBe(false);
  });
});

describe("ubah pengaturan", () => {
  it("wajib menyebut tanggal berlaku dan alasan (PGT-02)", () => {
    expect(skemaPermintaanUbahPengaturan.safeParse({ nilai: 35000 }).success).toBe(false);
    expect(skemaPermintaanUbahPengaturan.safeParse({ nilai: 35000, berlakuMulai: "2026-12-15", alasan: " " }).success).toBe(
      false,
    );
    expect(
      skemaPermintaanUbahPengaturan.safeParse({ nilai: 35000, berlakuMulai: "2026-12-15", alasan: "Evaluasi" }).success,
    ).toBe(true);
  });

  it("menolak tanggal yang bukan tanggal kalender", () => {
    expect(skemaPermintaanUbahPengaturan.safeParse({ nilai: 1, berlakuMulai: "15-12-2026", alasan: "x" }).success).toBe(
      false,
    );
  });
});
