import { describe, expect, it } from "vitest";
import {
  skemaDetailPesanan,
  skemaKueriDaftarPesanan,
  skemaPermintaanUbahCatatanPesanan,
  skemaRingkasanPesanan,
} from "@/kontrak/pesanan/kontrak";
import contohDetail from "./contoh/detail-berhasil.json";

/** Aturan khusus kontrak pesanan (PSN-03, PSN-05, PSN-09, TASK-040) di luar tes data contoh umum. */

const detail = contohDetail.pesanan;

describe("kontrak pesanan", () => {
  it("menolak tanda terlambat untuk pesanan selesai atau tanpa tenggat (PSN-05)", () => {
    const dasar = { ...detail, terlambat: true, hariTerlambat: 2 };
    expect(skemaDetailPesanan.safeParse(dasar).success).toBe(true);
    expect(skemaDetailPesanan.safeParse({ ...dasar, status: "SELESAI" }).success).toBe(false);
    expect(skemaDetailPesanan.safeParse({ ...dasar, tenggat: null }).success).toBe(false);
    expect(skemaDetailPesanan.safeParse({ ...dasar, hariTerlambat: 0 }).success).toBe(false);
  });

  it("pesanan gabungan wajib punya pekerjaan Cetak dan Proyek (PSN-03)", () => {
    const satuJalur = { ...detail, pekerjaan: detail.pekerjaan.slice(0, 1) };
    expect(skemaDetailPesanan.safeParse(satuJalur).success).toBe(false);
    expect(skemaDetailPesanan.safeParse({ ...satuJalur, jalur: "CETAK" }).success).toBe(true);
    expect(skemaDetailPesanan.safeParse({ ...satuJalur, jalur: "PROYEK" }).success).toBe(false);
  });

  it("total dan pembayaran disaring bersama untuk peran tanpa hak lihat pembayaran", () => {
    expect(skemaDetailPesanan.safeParse({ ...detail, totalRp: null }).success).toBe(false);
    expect(skemaDetailPesanan.safeParse({ ...detail, totalRp: null, pembayaran: null }).success).toBe(true);
  });

  it("sisa pembayaran sama dengan total dikurangi terverifikasi", () => {
    const salah = { ...detail, pembayaran: { ...detail.pembayaran, sisaRp: 1 } };
    expect(skemaDetailPesanan.safeParse(salah).success).toBe(false);
  });

  it("riwayat berakhir pada status sekarang", () => {
    expect(skemaDetailPesanan.safeParse({ ...detail, status: "QC" }).success).toBe(false);
  });

  it("tindakan ubah status wajib membawa status tujuan, tindakan lain tidak", () => {
    const tanpaTujuan = [{ kode: "UBAH_STATUS", label: "Pindahkan", statusTujuan: null }];
    const catatanBertujuan = [{ kode: "UBAH_CATATAN", label: "Ubah catatan", statusTujuan: "QC" }];
    expect(skemaDetailPesanan.safeParse({ ...detail, tindakan: tanpaTujuan }).success).toBe(false);
    expect(skemaDetailPesanan.safeParse({ ...detail, tindakan: catatanBertujuan }).success).toBe(false);
  });

  it("ringkasan memakai aturan terlambat yang sama", () => {
    const { id, nomor, pelanggan, status, jalur, tenggat, penanggungJawab, totalRp, versi } = detail;
    const baris = { id, nomor, pelanggan, status, jalur, tenggat, penanggungJawab, totalRp, versi };
    expect(skemaRingkasanPesanan.safeParse({ ...baris, terlambat: false, hariTerlambat: 0 }).success).toBe(true);
    expect(skemaRingkasanPesanan.safeParse({ ...baris, terlambat: false, hariTerlambat: 3 }).success).toBe(false);
  });

  it("kueri saringan PSN-09 hanya menerima nilai yang dikenal", () => {
    expect(skemaKueriDaftarPesanan.safeParse({ tenggat: "HARI_INI", terlambat: "ya" }).success).toBe(true);
    expect(skemaKueriDaftarPesanan.safeParse({ terlambat: "true" }).success).toBe(false);
    expect(skemaKueriDaftarPesanan.safeParse({ urut: "nomor" }).success).toBe(false);
  });

  it("catatan paling panjang 500 huruf", () => {
    expect(skemaPermintaanUbahCatatanPesanan.safeParse({ catatan: "x".repeat(501), versi: 1 }).success).toBe(false);
  });
});
