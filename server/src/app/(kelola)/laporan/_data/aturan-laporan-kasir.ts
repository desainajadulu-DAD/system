import type { Pelaku } from "../../_umum/peran-contoh";

/** Owner dan Manager (KSR SETUJUI) membuka laporan harian kasir; peran lain ditolak, sama dengan server. */
export const PERAN_LAPORAN_KASIR: ReadonlySet<Pelaku["peran"]> = new Set<Pelaku["peran"]>(["OWNER", "MANAGER"]);

export const PESAN_LAPORAN_DITOLAK = "Laporan harian kasir hanya untuk Owner dan Manager.";
