import { describe, expect, it } from "vitest";
import {
  AKSI_PER_TAHAP,
  nomorAmbilDari,
  skemaPermintaanTahapAntrean,
  skemaPesananAntrean,
  TAHAP_SESUDAH,
  skemaPermintaanTransaksiKasir,
  skemaPermintaanTutupKasir,
  skemaSesiKasir,
  skemaTransaksiKasir,
} from "@/kontrak/kasir/kontrak";
import contohTransaksiTunai from "./contoh/transaksi-berhasil-tunai.json";
import contohAntrean from "./contoh/antrean-berhasil.json";
import contohTutup from "./contoh/tutup-berhasil.json";

/** Aturan khusus kontrak kasir di luar tes data contoh umum. */

const transaksiTunai = contohTransaksiTunai.transaksi;
const sesiDitutup = contohTutup.sesi;

describe("transaksi kasir", () => {
  it("menolak total yang bukan jumlah subtotal", () => {
    expect(skemaTransaksiKasir.safeParse({ ...transaksiTunai, totalRp: 100_000 }).success).toBe(false);
  });

  it("menolak harga pecahan rupiah", () => {
    const baris = [{ ...transaksiTunai.baris[0], hargaSatuanRp: 75_000.5, subtotalRp: 75_000.5 }];
    expect(skemaTransaksiKasir.safeParse({ ...transaksiTunai, baris }).success).toBe(false);
  });

  it("menolak kembalian yang salah hitung", () => {
    expect(skemaTransaksiKasir.safeParse({ ...transaksiTunai, kembalianRp: 50_000 }).success).toBe(false);
  });

  it("menolak non-tunai yang langsung lunas", () => {
    const qris = { ...transaksiTunai, metode: "QRIS", diterimaRp: null, kembalianRp: null, status: "LUNAS" };
    expect(skemaTransaksiKasir.safeParse(qris).success).toBe(false);
  });

  it("permintaan tidak membawa harga dari HP", () => {
    const permintaan = {
      kunciIdempotensi: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
      sesiId: "ksr-1",
      baris: [{ kodeProduk: "CTH-STP-01", jumlah: 1, hargaSatuanRp: 1 }],
      metode: "TUNAI",
      diterimaRp: 100_000,
    };
    expect(skemaPermintaanTransaksiKasir.safeParse(permintaan).success).toBe(false);
  });

  it("tunai wajib membawa uang diterima", () => {
    const permintaan = {
      kunciIdempotensi: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
      sesiId: "ksr-1",
      baris: [{ kodeProduk: "CTH-STP-01", jumlah: 1 }],
      metode: "TUNAI",
      diterimaRp: null,
    };
    expect(skemaPermintaanTransaksiKasir.safeParse(permintaan).success).toBe(false);
  });
});

describe("tutup kasir", () => {
  it("selisih yang tidak nol wajib beralasan", () => {
    const tanpaAlasan = { ...sesiDitutup, penutupan: { ...sesiDitutup.penutupan, alasanSelisih: null } };
    expect(skemaSesiKasir.safeParse(tanpaAlasan).success).toBe(false);
  });

  it("selisih nol boleh tanpa alasan", () => {
    const pas = { ...sesiDitutup, penutupan: { ...sesiDitutup.penutupan, selisihRp: 0, alasanSelisih: null } };
    expect(skemaSesiKasir.safeParse(pas).success).toBe(true);
  });

  it("sesi dibuka tidak boleh membawa data penutupan", () => {
    expect(skemaSesiKasir.safeParse({ ...sesiDitutup, status: "DIBUKA" }).success).toBe(false);
  });

  it("uang fisik harus sama dengan rincian pecahan", () => {
    const permintaan = {
      kunciIdempotensi: "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f",
      rincianPecahan: [{ pecahanRp: 100_000, jumlah: 2 }],
      uangFisikRp: 250_000,
      alasanSelisih: null,
    };
    expect(skemaPermintaanTutupKasir.safeParse(permintaan).success).toBe(false);
  });

  it("menolak pecahan yang tidak ada", () => {
    const permintaan = {
      kunciIdempotensi: "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f",
      rincianPecahan: [{ pecahanRp: 25_000, jumlah: 1 }],
      uangFisikRp: 25_000,
      alasanSelisih: null,
    };
    expect(skemaPermintaanTutupKasir.safeParse(permintaan).success).toBe(false);
  });
});

describe("antrean pesanan kasir (TASK-116)", () => {
  const [siap, perbaikan] = contohAntrean.pesanan;

  it("nomor ambil adalah angka urut nomor pesanan tanpa nol di depan", () => {
    expect(nomorAmbilDari("PSN-2026-00012")).toBe("12");
    expect(nomorAmbilDari("PSN-2027-123456")).toBe("123456");
    expect(() => nomorAmbilDari("KSR-2026-0001")).toThrow();
  });

  it("setiap aksi berpindah dari tahap yang mengizinkannya", () => {
    for (const [tahap, daftar] of Object.entries(AKSI_PER_TAHAP)) {
      for (const aksi of daftar) expect(TAHAP_SESUDAH[aksi]).not.toBe(tahap);
    }
    expect(AKSI_PER_TAHAP.MENUNGGU_VERIFIKASI).toEqual([]);
    expect(AKSI_PER_TAHAP.DISERAHKAN).toEqual([]);
  });

  it("menolak aksi yang tidak sesuai tahap", () => {
    expect(skemaPesananAntrean.safeParse({ ...siap, aksi: ["MULAI"] }).success).toBe(false);
  });

  it("menolak tunai yang menunggu verifikasi dan barang siap jual di tahap kerja", () => {
    expect(skemaPesananAntrean.safeParse({ ...siap, tahap: "MENUNGGU_VERIFIKASI", aksi: [] }).success).toBe(false);
    expect(skemaPesananAntrean.safeParse({ ...perbaikan, perluDikerjakan: false }).success).toBe(false);
  });

  it("perbaikan wajib beralasan, aksi lain tanpa alasan", () => {
    const dasar = { kunciIdempotensi: "8b0c3c1e-6f42-4b7e-9a51-2d7f3e1c0a11", versi: 3 };
    expect(skemaPermintaanTahapAntrean.safeParse({ ...dasar, aksi: "PERLU_PERBAIKAN", alasan: null }).success).toBe(false);
    expect(skemaPermintaanTahapAntrean.safeParse({ ...dasar, aksi: "PERLU_PERBAIKAN", alasan: "Tinta luntur" }).success).toBe(true);
    expect(skemaPermintaanTahapAntrean.safeParse({ ...dasar, aksi: "MULAI", alasan: "x" }).success).toBe(false);
  });
});
