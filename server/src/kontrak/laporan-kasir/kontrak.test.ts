import { describe, expect, it } from "vitest";
import { skemaKueriLaporanKasirHarian, skemaLaporanKasirHarian, skemaSesiLaporan } from "@/kontrak/laporan-kasir/kontrak";
import contohBerhasil from "./contoh/harian-berhasil.json";
import contohKosong from "./contoh/harian-kosong.json";

/** Aturan khusus kontrak laporan harian kasir (TASK-119, LAP-05) di luar tes data contoh umum. */

const laporan = contohBerhasil.laporan;
const [sesiDiverifikasi, sesiDitutup] = laporan.sesi;
const salin = <T>(x: T): T => structuredClone(x);

describe("laporan harian kasir", () => {
  it("contoh berhasil dan kosong sah", () => {
    expect(skemaLaporanKasirHarian.safeParse(laporan).success).toBe(true);
    expect(skemaLaporanKasirHarian.safeParse(contohKosong.laporan).success).toBe(true);
  });

  it("total hari yang tidak sama dengan jumlah sesi ditolak", () => {
    const l = salin(laporan);
    l.total.penjualanBersihRp += 1000;
    expect(skemaLaporanKasirHarian.safeParse(l).success).toBe(false);
    const m = salin(laporan);
    m.total.perMetode[0].totalRp += 1000;
    expect(skemaLaporanKasirHarian.safeParse(m).success).toBe(false);
  });

  it("daftar non-tunai menunggu harus sama dengan totalnya", () => {
    const l = salin(laporan);
    l.nonTunaiMenunggu.pop();
    expect(skemaLaporanKasirHarian.safeParse(l).success).toBe(false);
  });

  it("seharusnya di laci sama dengan saldo awal ditambah tunai bersih", () => {
    const s = salin(sesiDiverifikasi);
    s.penutupan.seharusnyaRp += 24000;
    s.penutupan.uangFisikRp += 24000;
    expect(skemaSesiLaporan.safeParse(s).success).toBe(false);
  });

  it("selisih harus uang fisik dikurangi seharusnya dan wajib beralasan", () => {
    const s = salin(sesiDitutup);
    s.penutupan.selisihRp = 0;
    expect(skemaSesiLaporan.safeParse(s).success).toBe(false);
    const t = salin(sesiDitutup);
    t.penutupan.alasanSelisih = null;
    expect(skemaSesiLaporan.safeParse(t).success).toBe(false);
  });

  it("penjualan bersih sama dengan jumlah per metode dan metode selalu berurutan lengkap", () => {
    const s = salin(sesiDiverifikasi);
    s.penjualanBersihRp -= 1;
    expect(skemaSesiLaporan.safeParse(s).success).toBe(false);
    const t = salin(sesiDiverifikasi);
    t.perMetode.reverse();
    expect(skemaSesiLaporan.safeParse(t).success).toBe(false);
  });

  it("transaksi dibatalkan sama dengan void disetujui", () => {
    const s = salin(sesiDiverifikasi);
    s.void.disetujui = 0;
    expect(skemaSesiLaporan.safeParse(s).success).toBe(false);
  });

  it("sesi dibuka tidak punya penutupan, pemverifikasi hanya untuk sesi terverifikasi", () => {
    const s = salin(sesiDitutup);
    s.status = "DIBUKA";
    expect(skemaSesiLaporan.safeParse(s).success).toBe(false);
    const t = salin(sesiDitutup);
    t.diverifikasiOleh = { id: "usr-ananda", nama: "Ananda" };
    expect(skemaSesiLaporan.safeParse(t).success).toBe(false);
  });

  it("tanggal kueri wajib TTTT-BB-HH", () => {
    expect(skemaKueriLaporanKasirHarian.safeParse({ tanggal: "10-12-2026" }).success).toBe(false);
    expect(skemaKueriLaporanKasirHarian.safeParse({}).success).toBe(true);
  });
});
