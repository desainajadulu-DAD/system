import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { eksporLaporanHarianKasir, laporanHarianKasir } from "@/modul/kasir/laporan";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import { PESAN_LAPORAN_DITOLAK } from "./aturan-laporan-kasir";
import type { RepositoriLaporanKasir } from "./repositori-laporan-kasir";

/**
 * Repositori laporan kasir untuk sumber `api`: memanggil layanan server yang sama dengan
 * `/api/v1/kasir/laporan-harian`, dengan hak akses yang sama (KSR SETUJUI), tanpa lompatan HTTP ke server sendiri.
 */
async function jalankan<T>(pelaku: Pelaku, kerja: () => Promise<T>): Promise<HasilApi<T>> {
  if (!(await punyaHak(ambilDb(), pelaku.peran, "KSR", "SETUJUI"))) return gagal("AKSES_DITOLAK", PESAN_LAPORAN_DITOLAK);
  try {
    return berhasil(await kerja());
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

export function buatRepositoriLaporanKasirServer(hariIni: () => string): RepositoriLaporanKasir {
  return {
    tanggalBawaan: hariIni,
    laporan: (pelaku, tanggal) => jalankan(pelaku, async () => (await laporanHarianKasir(ambilDb(), { tanggal })).laporan),
    csv: (pelaku, tanggal) =>
      jalankan(pelaku, async () => (await eksporLaporanHarianKasir(ambilDb(), pelaku, { tanggal }, { perangkat: "Web manajemen" })).csv),
  };
}
