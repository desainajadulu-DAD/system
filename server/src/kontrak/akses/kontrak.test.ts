import { describe, expect, it } from "vitest";
import {
  skemaPengguna,
  skemaPermintaanDuaLangkah,
  skemaPermintaanMasuk,
  skemaResponsMasuk,
} from "@/kontrak/akses/kontrak";

/** Aturan khusus kontrak akses (AKS-02, AKS-03) di luar tes data contoh umum. */

const permintaanSah = { nomorHp: "081200000001", kataSandi: "rahasia", namaPerangkat: "HP Contoh" };
const penggunaSah = { id: "u1", nama: "Contoh", peran: "ADMIN" };

describe("permintaan masuk", () => {
  it.each(["081200000001", "6281200000001", "+6281200000001"])("menerima nomor HP %s", (nomorHp) => {
    expect(skemaPermintaanMasuk.safeParse({ ...permintaanSah, nomorHp }).success).toBe(true);
  });

  it.each(["0212345678", "81200000001", "0812-0000-0001", ""])("menolak nomor HP %s", (nomorHp) => {
    expect(skemaPermintaanMasuk.safeParse({ ...permintaanSah, nomorHp }).success).toBe(false);
  });

  it("menolak kata sandi kosong", () => {
    expect(skemaPermintaanMasuk.safeParse({ ...permintaanSah, kataSandi: "" }).success).toBe(false);
  });

  it("tidak menerima PIN: PIN hanya dipakai di HP dan tidak dikirim ke server", () => {
    expect(skemaPermintaanMasuk.safeParse({ ...permintaanSah, pin: "123456" }).success).toBe(false);
  });
});

describe("verifikasi dua langkah", () => {
  const tokenTantangan = "contoh-token-tantangan-owner-bukan-rahasia";

  it("menerima kode tepat 6 angka", () => {
    expect(skemaPermintaanDuaLangkah.safeParse({ tokenTantangan, kode: "012345" }).success).toBe(true);
  });

  it.each(["12345", "1234567", "12a456", "12 456"])("menolak kode %s", (kode) => {
    expect(skemaPermintaanDuaLangkah.safeParse({ tokenTantangan, kode }).success).toBe(false);
  });
});

describe("respons masuk", () => {
  it("langkah verifikasi dua langkah tidak membawa token sesi", () => {
    const hasil = skemaResponsMasuk.safeParse({
      langkah: "verifikasi_dua_langkah",
      tokenTantangan: "contoh-token-tantangan-owner-bukan-rahasia",
      kedaluwarsa: "2026-12-08T08:05:00+07:00",
      sesi: { token: "x".repeat(40), kedaluwarsa: "2027-01-07T08:00:00+07:00", pengguna: penggunaSah },
    });
    expect(hasil.success).toBe(false);
  });

  it("menolak langkah yang tidak dikenal", () => {
    expect(skemaResponsMasuk.safeParse({ langkah: "lain" }).success).toBe(false);
  });
});

describe("pengguna", () => {
  it("menolak peran PELANGGAN: pelanggan tidak punya akun internal", () => {
    expect(skemaPengguna.safeParse({ ...penggunaSah, peran: "PELANGGAN" }).success).toBe(false);
  });
});
