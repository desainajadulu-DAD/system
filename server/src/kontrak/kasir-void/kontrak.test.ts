import { describe, expect, it } from "vitest";
import {
  skemaPengajuanVoid,
  skemaPermintaanAjukanVoid,
  skemaPermintaanKeputusanVoid,
  skemaTransaksiSesi,
} from "@/kontrak/kasir-void/kontrak";
import contohAjukan from "./contoh/ajukan-berhasil.json";
import contohSetuju from "./contoh/keputusan-setuju.json";
import contohTransaksiSesi from "./contoh/transaksi-sesi-berhasil.json";

/** Aturan khusus kontrak void kasir (TASK-117, N21) di luar tes data contoh umum. */

const menunggu = contohAjukan.void;
const disetujui = contohSetuju.void;
const KUNCI = "4b9f1e2a-7c3d-4e5f-8a6b-1c2d3e4f5a6b";

describe("pengajuan void", () => {
  it("alasan wajib diisi", () => {
    expect(skemaPermintaanAjukanVoid.safeParse({ kunciIdempotensi: KUNCI, alasan: "   " }).success).toBe(false);
  });

  it("menolak wajib beralasan, menyetujui boleh tanpa catatan", () => {
    expect(skemaPermintaanKeputusanVoid.safeParse({ kunciIdempotensi: KUNCI, keputusan: "TOLAK", catatan: null }).success).toBe(false);
    expect(skemaPermintaanKeputusanVoid.safeParse({ kunciIdempotensi: KUNCI, keputusan: "SETUJUI", catatan: null }).success).toBe(true);
  });

  it("pengaju tidak boleh menjadi pemutus", () => {
    const diriSendiri = { ...disetujui, keputusan: { ...disetujui.keputusan, oleh: disetujui.diajukanOleh } };
    expect(skemaPengajuanVoid.safeParse(diriSendiri).success).toBe(false);
  });

  it("uang tunai dikembalikan hanya setelah disetujui, sebesar total", () => {
    expect(skemaPengajuanVoid.safeParse({ ...menunggu, uangDikembalikanRp: menunggu.transaksi.totalRp }).success).toBe(false);
    expect(skemaPengajuanVoid.safeParse({ ...disetujui, uangDikembalikanRp: 1_000 }).success).toBe(false);
  });

  it("void QRIS yang disetujui tidak mengembalikan uang dari laci", () => {
    const qris = { ...disetujui, transaksi: { ...disetujui.transaksi, metode: "QRIS" } };
    expect(skemaPengajuanVoid.safeParse(qris).success).toBe(false);
    expect(skemaPengajuanVoid.safeParse({ ...qris, uangDikembalikanRp: null }).success).toBe(true);
  });

  it("pengajuan yang sudah selesai tidak bisa diputuskan lagi", () => {
    expect(skemaPengajuanVoid.safeParse({ ...disetujui, bolehDiputuskan: true }).success).toBe(false);
  });
});

describe("transaksi sesi", () => {
  const [, , dibatalkan] = contohTransaksiSesi.transaksi;

  it("tanda dibatalkan mengikuti void terakhir yang disetujui", () => {
    expect(skemaTransaksiSesi.safeParse({ ...dibatalkan, dibatalkan: false }).success).toBe(false);
  });

  it("transaksi yang sudah dibatalkan tidak bisa diajukan void lagi", () => {
    expect(skemaTransaksiSesi.safeParse({ ...dibatalkan, bolehDiajukanVoid: true }).success).toBe(false);
  });
});
