const SELISIH_WIB_MS = 7 * 60 * 60 * 1000;

/** Waktu ISO 8601 dalam WIB, misalnya `2026-12-08T09:00:00+07:00`, sesuai `skemaWaktu` kontrak. */
export function waktuWib(tanggal: Date): string {
  return `${new Date(tanggal.getTime() + SELISIH_WIB_MS).toISOString().slice(0, 19)}+07:00`;
}

/** Tanggal hari ini di WIB, `YYYY-MM-DD`. */
export function tanggalWib(tanggal: Date): string {
  return waktuWib(tanggal).slice(0, 10);
}
