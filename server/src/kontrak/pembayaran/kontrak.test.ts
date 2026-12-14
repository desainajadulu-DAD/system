import { describe, expect, it } from "vitest";
import {
  skemaDetailPembayaran,
  skemaKeuanganPesanan,
  skemaPermintaanCatatPembayaran,
  skemaPermintaanVerifikasi,
} from "@/kontrak/pembayaran/kontrak";
import contohCatat from "./contoh/catat-permintaan.json";
import contohDetailTerverifikasi from "./contoh/detail-terverifikasi.json";
import contohKeuangan from "./contoh/keuangan-berhasil.json";
import contohVerifikasi from "./contoh/verifikasi-permintaan.json";

const salin = <T>(x: T): T => structuredClone(x);

describe("kontrak pembayaran menolak data yang melanggar aturan uang", () => {
  it("pencatat tidak boleh tercatat sebagai pemverifikasi (R07)", () => {
    const p = salin(contohDetailTerverifikasi.pembayaran);
    p.verifikasi.oleh = p.dicatatOleh;
    expect(skemaDetailPembayaran.safeParse(p).success).toBe(false);
  });

  it("pembayaran terverifikasi wajib menyebut sumber pencocokan", () => {
    const p = salin(contohDetailTerverifikasi.pembayaran) as { verifikasi: { sumber: string | null } };
    p.verifikasi.sumber = null;
    expect(skemaDetailPembayaran.safeParse(p).success).toBe(false);
  });

  it("transfer tanpa rekening tujuan ditolak", () => {
    expect(skemaPermintaanCatatPembayaran.safeParse({ ...contohCatat, metode: "TRANSFER", rekeningTujuanId: null }).success).toBe(false);
    expect(skemaPermintaanCatatPembayaran.safeParse({ ...contohCatat, metode: "TUNAI", rekeningTujuanId: null }).success).toBe(true);
  });

  it("metode di luar transfer, QRIS, dan tunai ditolak", () => {
    expect(skemaPermintaanCatatPembayaran.safeParse({ ...contohCatat, metode: "KARTU_KREDIT" }).success).toBe(false);
  });

  it("nominal pecahan ditolak", () => {
    expect(skemaPermintaanCatatPembayaran.safeParse({ ...contohCatat, nominalRp: 1000.5 }).success).toBe(false);
  });

  it("tolak tanpa alasan dan verifikasi tanpa sumber ditolak", () => {
    expect(skemaPermintaanVerifikasi.safeParse({ ...contohVerifikasi, hasil: "DITOLAK", sumber: null, alasan: null }).success).toBe(false);
    expect(skemaPermintaanVerifikasi.safeParse({ ...contohVerifikasi, sumber: null }).success).toBe(false);
  });

  it("sisa dan batas refund harus dihitung dari dana bersih", () => {
    const k = salin(contohKeuangan.keuangan);
    expect(skemaKeuanganPesanan.safeParse({ ...k, sisaRp: k.sisaRp - 1 }).success).toBe(false);
    expect(skemaKeuanganPesanan.safeParse({ ...k, batasRefundRp: k.terverifikasiRp }).success).toBe(false);
  });

  it("dana menunggu verifikasi tidak dihitung sebagai dana terverifikasi", () => {
    const k = salin(contohKeuangan.keuangan);
    expect(skemaKeuanganPesanan.safeParse({ ...k, terverifikasiRp: k.terverifikasiRp + k.menungguVerifikasiRp }).success).toBe(false);
  });
});
