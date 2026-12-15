import { describe, expect, it } from "vitest";
import {
  skemaHasilBayarPelunasan,
  skemaKueriCariPelunasan,
  skemaPermintaanBayarPelunasan,
  skemaTagihanPelunasan,
} from "@/kontrak/kasir-pelunasan/kontrak";
import contohBayar from "./contoh/bayar-berhasil.json";
import contohPermintaan from "./contoh/bayar-permintaan.json";
import contohTagihan from "./contoh/tagihan-berhasil.json";

/** Aturan khusus kontrak pelunasan kasir (TASK-118, N60) di luar tes data contoh umum. */

const tagihan = contohTagihan.tagihan;

describe("permintaan bayar pelunasan", () => {
  it("tunai wajib mengisi uang diterima, QRIS tidak", () => {
    expect(skemaPermintaanBayarPelunasan.safeParse({ ...contohPermintaan, diterimaRp: null }).success).toBe(false);
    expect(skemaPermintaanBayarPelunasan.safeParse({ ...contohPermintaan, metode: "QRIS" }).success).toBe(false);
    expect(skemaPermintaanBayarPelunasan.safeParse({ ...contohPermintaan, metode: "QRIS", diterimaRp: null }).success).toBe(true);
  });

  it("uang diterima tidak boleh kurang dari nominal", () => {
    expect(skemaPermintaanBayarPelunasan.safeParse({ ...contohPermintaan, diterimaRp: 1_000 }).success).toBe(false);
  });

  it("nominal nol ditolak", () => {
    expect(skemaPermintaanBayarPelunasan.safeParse({ ...contohPermintaan, nominalRp: 0, diterimaRp: 0 }).success).toBe(false);
  });

  it("kata cari minimal dua huruf", () => {
    expect(skemaKueriCariPelunasan.safeParse({ q: " 4 " }).success).toBe(false);
    expect(skemaKueriCariPelunasan.safeParse({ q: "42" }).success).toBe(true);
  });
});

describe("tagihan pelunasan", () => {
  it("serah terima terkunci selama sisa tagihan belum nol", () => {
    expect(skemaTagihanPelunasan.safeParse({ ...tagihan, serahTerima: { boleh: true, alasan: null } }).success).toBe(false);
  });

  it("serah terima terkunci wajib beralasan", () => {
    expect(skemaTagihanPelunasan.safeParse({ ...tagihan, serahTerima: { boleh: false, alasan: null } }).success).toBe(false);
  });

  it("sisa dihitung dari total, terverifikasi, dan menunggu", () => {
    const salah = { ...tagihan, ringkasan: { ...tagihan.ringkasan, sisaRp: 1_000_000 }, pesanan: { ...tagihan.pesanan, sisaRp: 1_000_000 } };
    expect(skemaTagihanPelunasan.safeParse(salah).success).toBe(false);
  });

  it("pesanan tanpa invoice terbuka tidak bisa dibayar", () => {
    expect(skemaTagihanPelunasan.safeParse({ ...tagihan, invoice: [] }).success).toBe(false);
  });
});

describe("hasil bayar", () => {
  it("kembalian = uang diterima dikurangi nominal", () => {
    expect(skemaHasilBayarPelunasan.safeParse({ ...contohBayar.pembayaran, kembalianRp: 0 }).success).toBe(false);
  });
});
