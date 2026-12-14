import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, simpanGlobal } from "@/contoh/repositori";
import contohBerhasil from "@/kontrak/kasir-laporan/contoh/laporan-berhasil.json";
import contohKosong from "@/kontrak/kasir-laporan/contoh/laporan-kosong.json";
import { skemaLaporanHarianKasir, type LaporanHarianKasir } from "@/kontrak/kasir-laporan/kontrak";
import { csvLaporanHarian } from "@/modul/kasir/laporan";
import { tanggalWib } from "@/umum/waktu";
import type { Pelaku } from "../../_umum/peran-contoh";
import { PERAN_LAPORAN_KASIR, PESAN_LAPORAN_DITOLAK } from "./aturan-laporan-kasir";
import { buatRepositoriLaporanKasirServer } from "./repositori-laporan-kasir-server";

/**
 * Repositori laporan harian kasir untuk web manajemen (TASK-119). Sumber `contoh` memakai data contoh kontrak
 * `kasir-laporan`; sumber `api` memanggil layanan server yang sama dengan `/api/v1/kasir/laporan-harian`.
 */
export interface RepositoriLaporanKasir {
  /** Tanggal yang dibuka bila URL tidak menyebut tanggal. */
  tanggalBawaan(): string;
  laporan(pelaku: Pelaku, tanggal: string): Promise<HasilApi<LaporanHarianKasir>>;
  /** Laporan sebagai CSV untuk spreadsheet; dicatat di jejak audit pada sumber `api`. */
  csv(pelaku: Pelaku, tanggal: string): Promise<HasilApi<string>>;
}

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/** Repositori contoh: data contoh hanya ada pada tanggal contoh; tanggal lain kosong. */
export function buatRepositoriLaporanKasirContoh(
  csvDari: (l: LaporanHarianKasir) => string = csvLaporanHarian,
): RepositoriLaporanKasir {
  const isi = skemaLaporanHarianKasir.parse(contohBerhasil.laporan);
  const kosong = skemaLaporanHarianKasir.parse(contohKosong.laporan);
  const baca = (pelaku: Pelaku, tanggal: string): HasilApi<LaporanHarianKasir> => {
    if (!PERAN_LAPORAN_KASIR.has(pelaku.peran)) return gagal("AKSES_DITOLAK", PESAN_LAPORAN_DITOLAK);
    if (!POLA_TANGGAL.test(tanggal)) return gagal("VALIDASI_GAGAL", "Tanggal wajib berbentuk TTTT-BB-HH.");
    return berhasil(tanggal === isi.tanggal ? isi : { ...kosong, tanggal });
  };
  return {
    tanggalBawaan: () => isi.tanggal,
    laporan: (pelaku, tanggal) => Promise.resolve(baca(pelaku, tanggal)),
    csv: (pelaku, tanggal) => {
      const hasil = baca(pelaku, tanggal);
      return Promise.resolve(hasil.ok ? berhasil(csvDari(hasil.data)) : hasil);
    },
  };
}

export function repositoriLaporanKasir(): RepositoriLaporanKasir {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriLaporanKasirServer(() => tanggalWib(new Date()));
  return simpanGlobal("dad:repositori-laporan-kasir", () => buatRepositoriLaporanKasirContoh());
}
