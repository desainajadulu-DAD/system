import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { ambilDb } from "@/db/koneksi";
import contohBerhasil from "@/kontrak/laporan-kasir/contoh/harian-berhasil.json";
import contohKosong from "@/kontrak/laporan-kasir/contoh/harian-kosong.json";
import { skemaLaporanKasirHarian, type LaporanKasirHarian } from "@/kontrak/laporan-kasir/kontrak";
import { laporanKasirHarian } from "@/modul/kasir/laporan";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Laporan harian kasir di web manajemen (TASK-119). Sumber `contoh`: data contoh kontrak `laporan-kasir` dengan
 * aturan peran yang sama; sumber `api`: layanan server yang sama dengan `GET /api/v1/laporan/kasir-harian`
 * (Owner dan Manager), tanpa lompatan HTTP.
 */
export interface RepositoriLaporanKasir {
  /** `true` bila angka berasal dari data contoh, bukan transaksi sungguhan. */
  readonly contoh: boolean;
  harian(pelaku: Pelaku, tanggal: string): Promise<HasilApi<LaporanKasirHarian>>;
}

/** Tanggal yang punya data contoh lengkap. */
export const TANGGAL_CONTOH = contohBerhasil.laporan.tanggal;
const PERAN_LAPORAN: readonly string[] = ["OWNER", "MANAGER"];
const PESAN_AKSES = "Laporan kasir hanya untuk Owner dan Manager.";
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export function buatRepositoriLaporanKasirContoh(): RepositoriLaporanKasir {
  return {
    contoh: true,
    harian(pelaku, tanggal) {
      if (!PERAN_LAPORAN.includes(pelaku.peran)) return Promise.resolve(gagal("AKSES_DITOLAK", PESAN_AKSES));
      if (!POLA_TANGGAL.test(tanggal)) return Promise.resolve(gagal("VALIDASI_GAGAL", "Tanggal harus berbentuk TTTT-BB-HH."));
      const sumber = tanggal === TANGGAL_CONTOH ? contohBerhasil.laporan : { ...contohKosong.laporan, tanggal };
      return Promise.resolve(berhasil(skemaLaporanKasirHarian.parse(structuredClone(sumber))));
    },
  };
}

export function buatRepositoriLaporanKasirServer(): RepositoriLaporanKasir {
  return {
    contoh: false,
    async harian(pelaku, tanggal) {
      try {
        return berhasil((await laporanKasirHarian(ambilDb(), pelaku, { tanggal })).laporan);
      } catch (galat) {
        if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
        throw galat;
      }
    },
  };
}

/** Repositori yang dipakai layar, sesuai `NEXT_PUBLIC_SUMBER_DATA`. */
export function repositoriLaporanKasir(): RepositoriLaporanKasir {
  return konfigurasiDariEnv().sumber === "api" ? buatRepositoriLaporanKasirServer() : buatRepositoriLaporanKasirContoh();
}
