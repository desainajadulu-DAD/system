import { describe, expect, it } from "vitest";
import { skemaKeuanganPesanan, type KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";
import contohKeuangan from "@/kontrak/pembayaran/contoh/keuangan-berhasil.json";
import { nominalCepat, periksaCatat, periksaRefund, periksaTransfer, rekeningUntuk, type FormulirCatat } from "./aturan-formulir";

const k: KeuanganPesanan = skemaKeuanganPesanan.parse(contohKeuangan.keuangan);
const HARI_INI = "2026-12-14";
const foto = { tipe: "image/jpeg", ukuranByte: 1000 };
const rekening = k.rekeningTujuan[0]?.id ?? null;

function formulir(ubah: Partial<FormulirCatat> = {}): FormulirCatat {
  return { metode: "TRANSFER", nominalRp: 100_000, tanggalBayar: HARI_INI, rekeningTujuanId: rekening, foto: [foto], ...ubah };
}

describe("periksaCatat", () => {
  it("lolos untuk transfer lengkap", () => {
    expect(periksaCatat(formulir(), k, HARI_INI)).toBeNull();
  });

  it("menolak metode kosong dan metode yang belum tersedia", () => {
    expect(periksaCatat(formulir({ metode: null }), k, HARI_INI)).toEqual({ kolom: "metode", pesan: "Pilih metode bayar." });
    expect(periksaCatat(formulir({ metode: "TUNAI" }), k, HARI_INI)?.kolom).toBe("metode");
  });

  it("menolak nominal kosong atau nol", () => {
    expect(periksaCatat(formulir({ nominalRp: null }), k, HARI_INI)?.kolom).toBe("nominal");
    expect(periksaCatat(formulir({ nominalRp: 0 }), k, HARI_INI)?.kolom).toBe("nominal");
  });

  it("menolak tanggal di masa depan, menerima hari ini", () => {
    expect(periksaCatat(formulir({ tanggalBayar: "2026-12-15" }), k, HARI_INI)?.kolom).toBe("tanggal");
    expect(periksaCatat(formulir({ tanggalBayar: "" }), k, HARI_INI)?.kolom).toBe("tanggal");
  });

  it("wajib rekening resmi dan foto untuk transfer", () => {
    expect(periksaCatat(formulir({ rekeningTujuanId: "rek-palsu" }), k, HARI_INI)?.kolom).toBe("rekening");
    expect(periksaCatat(formulir({ foto: [] }), k, HARI_INI)).toEqual({ kolom: "foto", pesan: "Tambahkan minimal 1 foto bukti." });
  });

  it("menolak lebih dari 5 foto dan tipe selain JPG, PNG, WebP", () => {
    expect(periksaCatat(formulir({ foto: Array.from({ length: 6 }, () => foto) }), k, HARI_INI)?.pesan).toBe("Maksimal 5 foto.");
    expect(periksaCatat(formulir({ foto: [{ tipe: "application/pdf", ukuranByte: 10 }] }), k, HARI_INI)?.kolom).toBe("foto");
  });
});

describe("periksaTransfer", () => {
  it("wajib 1 sampai 5 foto dan tanggal tidak di masa depan", () => {
    expect(periksaTransfer(HARI_INI, [foto], HARI_INI)).toBeNull();
    expect(periksaTransfer("2026-12-20", [foto], HARI_INI)?.kolom).toBe("tanggal");
    expect(periksaTransfer(HARI_INI, [], HARI_INI)?.kolom).toBe("foto");
  });
});

describe("periksaRefund", () => {
  it("nominal 1 sampai batas, alasan minimal 5 huruf", () => {
    expect(periksaRefund(50_000, "Batal cetak", 50_000)).toBeNull();
    expect(periksaRefund(null, "Batal cetak", 50_000)?.kolom).toBe("nominal");
    expect(periksaRefund(50_001, "Batal cetak", 50_000)).toEqual({ kolom: "nominal", pesan: "Nominal melebihi batas refund." });
    expect(periksaRefund(1_000, " abc ", 50_000)?.kolom).toBe("alasan");
  });
});

describe("nominalCepat dan rekeningUntuk", () => {
  it("menawarkan sisa tagihan dan kekurangan DP, tanpa nol", () => {
    const pilihan = nominalCepat({ ...k, sisaRp: 400_000, dpTerverifikasi: false, dpSyaratRp: 300_000, terverifikasiRp: 100_000, direfundRp: 0, menungguVerifikasiRp: 50_000 });
    expect(pilihan).toEqual([
      { label: "Sisa tagihan", nominalRp: 400_000 },
      { label: "Kekurangan DP", nominalRp: 150_000 },
    ]);
    expect(nominalCepat({ ...k, sisaRp: 0, dpTerverifikasi: true })).toEqual([]);
  });

  it("rekening hanya untuk transfer dan QRIS", () => {
    expect(rekeningUntuk(k, "TUNAI")).toEqual([]);
    expect(rekeningUntuk(k, null)).toEqual([]);
    expect(rekeningUntuk(k, "TRANSFER")).toEqual(k.rekeningTujuan);
  });
});
