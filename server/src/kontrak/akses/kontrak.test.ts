import { describe, expect, it } from "vitest";
import {
  skemaPengguna,
  skemaPermintaanDuaLangkah,
  skemaPermintaanMasuk,
  skemaResponsMasuk,
  skemaResponsPendaftaranDuaLangkah,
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

  it.each(["ABCDE-FGH23", "abcde-fgh23", "ABCDEFGH23"])("menerima kode cadangan %s", (kodeCadangan) => {
    expect(skemaPermintaanDuaLangkah.safeParse({ tokenTantangan, kodeCadangan }).success).toBe(true);
  });

  it.each(["ABCD-FGH23", "ABCDE-FGH2345", "ABCDE_FGH23", ""])("menolak kode cadangan %s", (kodeCadangan) => {
    expect(skemaPermintaanDuaLangkah.safeParse({ tokenTantangan, kodeCadangan }).success).toBe(false);
  });

  it("menolak tanpa kode, dan menolak kode TOTP bersama kode cadangan sekaligus", () => {
    expect(skemaPermintaanDuaLangkah.safeParse({ tokenTantangan }).success).toBe(false);
    expect(
      skemaPermintaanDuaLangkah.safeParse({ tokenTantangan, kode: "012345", kodeCadangan: "ABCDE-FGH23" }).success,
    ).toBe(false);
  });
});

describe("pendaftaran dua langkah", () => {
  const respons = {
    uriOtpauth: "otpauth://totp/Desain%20Aja%20Dulu:Owner?secret=ABC&issuer=Desain%20Aja%20Dulu",
    kunciManual: "ABCD EFGH IJKL MNOP",
    kodeCadangan: ["ABCDE-FGH23"],
  };

  it("menerima respons berisi URI otpauth, kunci manual, dan kode cadangan", () => {
    expect(skemaResponsPendaftaranDuaLangkah.safeParse(respons).success).toBe(true);
  });

  it("menolak URI yang bukan otpauth://totp/", () => {
    expect(skemaResponsPendaftaranDuaLangkah.safeParse({ ...respons, uriOtpauth: "https://contoh.id" }).success).toBe(
      false,
    );
  });

  it("menolak daftar kode cadangan kosong", () => {
    expect(skemaResponsPendaftaranDuaLangkah.safeParse({ ...respons, kodeCadangan: [] }).success).toBe(false);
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
