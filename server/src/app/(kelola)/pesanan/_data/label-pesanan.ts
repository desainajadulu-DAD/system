import type { JalurSaring, TenggatSaring } from "./saringan-pesanan";

/** Label tampilan pesanan web (TASK-042a). */
export const LABEL_JALUR_PESANAN: Record<JalurSaring, string> = { CETAK: "Cetak", PROYEK: "Proyek", GABUNGAN: "Gabungan" };
export const LABEL_TENGGAT: Record<TenggatSaring, string> = { HARI_INI: "Hari ini", TUJUH_HARI: "7 hari ke depan" };
export const LABEL_JENIS_BAYAR = { DP: "DP", TERMIN: "Termin", PELUNASAN: "Pelunasan" } as const;
export const LABEL_METODE_BAYAR = { TUNAI: "Tunai", QRIS: "QRIS", TRANSFER: "Transfer" } as const;
export const LABEL_STATUS_BAYAR = {
  MENUNGGU_VERIFIKASI: "Menunggu verifikasi",
  TERVERIFIKASI: "Terverifikasi",
  DITOLAK: "Ditolak",
} as const;

const formatTanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** `2026-12-08` menjadi `8 Des 2026`. */
export function tanggalIndonesia(tanggal: string): string {
  return formatTanggal.format(new Date(`${tanggal}T00:00:00Z`));
}

/** Jumlah hari keterlambatan dari tenggat `YYYY-MM-DD` dan hari ini (WIB). */
export function hariTerlambat(tenggat: string, hariIni: string): number {
  return Math.max(0, Math.round((Date.parse(`${hariIni}T00:00:00Z`) - Date.parse(`${tenggat}T00:00:00Z`)) / 86_400_000));
}
