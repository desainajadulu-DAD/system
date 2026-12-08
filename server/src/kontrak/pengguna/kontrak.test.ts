import { describe, expect, it } from "vitest";
import {
  skemaDetailPengguna,
  skemaPermintaanAlasan,
  skemaPermintaanBuatPengguna,
  skemaPermintaanUbahPengguna,
} from "@/kontrak/pengguna/kontrak";

/** Aturan khusus kontrak pengguna (AKS-01, AKS-04, AKS-07) di luar tes data contoh umum. */

const waktu = "2026-12-08T08:00:00+07:00";
const detailAktif = {
  id: "u1",
  nama: "Contoh",
  nomorHp: "081200000001",
  peran: "ADMIN",
  status: "AKTIF",
  sesiAktif: 1,
  terakhirAktif: waktu,
  dibuat: waktu,
  alasanStatus: null,
  sesi: [{ id: "s1", namaPerangkat: "HP", dibuat: waktu, terakhirDipakai: waktu }],
};
const baru = { nama: "Rina", nomorHp: "081200000009", peran: "PRODUKSI" };

describe("buat pengguna", () => {
  it("menerima nama, nomor HP, dan peran", () => {
    expect(skemaPermintaanBuatPengguna.safeParse(baru).success).toBe(true);
  });

  it.each([
    ["nama kosong", { ...baru, nama: "  " }],
    ["nomor HP bukan nomor HP Indonesia", { ...baru, nomorHp: "0212345678" }],
    ["peran pelanggan (tidak punya akun internal)", { ...baru, peran: "PELANGGAN" }],
    ["kata sandi dari web (server yang membuatnya)", { ...baru, kataSandi: "rahasia" }],
  ])("menolak %s", (_, isi) => {
    expect(skemaPermintaanBuatPengguna.safeParse(isi).success).toBe(false);
  });
});

describe("ubah pengguna", () => {
  it("menolak permintaan kosong", () => {
    expect(skemaPermintaanUbahPengguna.safeParse({}).success).toBe(false);
  });

  it("tidak bisa mengubah status lewat ubah: blokir dan nonaktif punya endpoint beralasan", () => {
    expect(skemaPermintaanUbahPengguna.safeParse({ status: "AKTIF" }).success).toBe(false);
  });
});

describe("blokir, buka blokir, nonaktifkan", () => {
  it.each(["", "   "])("menolak alasan kosong %j", (alasan) => {
    expect(skemaPermintaanAlasan.safeParse({ alasan }).success).toBe(false);
  });
});

describe("detail pengguna", () => {
  it("menerima akun aktif yang konsisten", () => {
    expect(skemaDetailPengguna.safeParse(detailAktif).success).toBe(true);
  });

  it("akun diblokir tidak boleh masih punya sesi (AKS-04)", () => {
    expect(skemaDetailPengguna.safeParse({ ...detailAktif, status: "DIBLOKIR", alasanStatus: "HP hilang" }).success).toBe(
      false,
    );
  });

  it("akun nonaktif wajib punya alasan (AKS-07)", () => {
    expect(skemaDetailPengguna.safeParse({ ...detailAktif, status: "NONAKTIF", sesiAktif: 0, sesi: [] }).success).toBe(
      false,
    );
  });

  it("jumlah sesiAktif harus sama dengan isi daftar sesi", () => {
    expect(skemaDetailPengguna.safeParse({ ...detailAktif, sesiAktif: 3 }).success).toBe(false);
  });
});
