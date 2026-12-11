import type { MetodeBayarToko, PesananToko, StatusBayar } from "@/kontrak/toko/kontrak";
import { GalatToko } from "./galat";

/**
 * Aturan status bayar toko online (TASK-130; `docs/toko-online.md` bagian 3.3).
 * Unggah bukti oleh pelanggan TIDAK PERNAH melunasi: status hanya menjadi `MENUNGGU_VERIFIKASI`.
 * `DP_TERVERIFIKASI` dan `LUNAS` hanya diberikan staf setelah mencocokkan mutasi rekening atau
 * dasbor merchant QRIS (TASK-132, TASK-135), di luar modul ini.
 */

export const LABEL_STATUS_BAYAR: Record<StatusBayar, string> = {
  MENUNGGU_PEMBAYARAN: "Menunggu Pembayaran",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi Manual",
  DITOLAK: "Pembayaran Belum Diterima",
  DP_TERVERIFIKASI: "DP Terverifikasi — Sisa Pembayaran",
  LUNAS: "Lunas",
};

export const LABEL_ALASAN_DITOLAK = {
  NOMINAL_TIDAK_COCOK: "Nominal yang masuk tidak sama dengan tagihan. Staf akan menghubungi Anda.",
  BELUM_MASUK: "Dana belum kami temukan di rekening atau dasbor QRIS. Periksa kembali lalu unggah ulang bukti.",
} as const;

const SUDAH_DIVERIFIKASI: readonly StatusBayar[] = ["DP_TERVERIFIKASI", "LUNAS"];

export function bolehUnggahBukti(pesanan: PesananToko): boolean {
  return pesanan.status !== "DIBATALKAN" && !SUDAH_DIVERIFIKASI.includes(pesanan.pembayaran.statusBayar);
}

/** Hanya pembayaran terverifikasi staf yang membuka antrean kasir dan produksi. */
export function bolehMasukAntrean(pesanan: PesananToko): boolean {
  return SUDAH_DIVERIFIKASI.includes(pesanan.pembayaran.statusBayar);
}

export interface BuktiBayar {
  metode: MetodeBayarToko;
  nominalDibayarRp: number;
  waktu: Date;
}

/**
 * Mencatat unggahan bukti. Nominal yang ditulis pelanggan hanya catatan untuk staf; tagihan,
 * nominal terverifikasi, dan status pesanan tidak berubah.
 */
export function terapkanBukti(pesanan: PesananToko, bukti: BuktiBayar): PesananToko {
  if (!bolehUnggahBukti(pesanan)) throw new GalatToko("PEMBAYARAN_SUDAH_DIVERIFIKASI");
  return {
    ...pesanan,
    pembayaran: {
      ...pesanan.pembayaran,
      statusBayar: "MENUNGGU_VERIFIKASI",
      alasanDitolak: null,
      buktiDiunggahPada: bukti.waktu.toISOString(),
    },
  };
}

/** `081200000099` → `0812****0099`. */
export function samarkanWhatsApp(nomor: string): string {
  if (nomor.length <= 8) return `${nomor.slice(0, 2)}****`;
  return `${nomor.slice(0, 4)}****${nomor.slice(-4)}`;
}
