/**
 * Dua belas status pesanan dari `docs/PRD.md` bagian 5.2, setara `StatusPesanan` Android (TASK-006).
 * Nama tampilan mengikuti keputusan terbuka I8; lima kelompok warna mengikuti I7 dan `sistem-desain.md` 1.3.
 */

export const DAFTAR_STATUS_PESANAN = [
  "INQUIRY",
  "PENAWARAN_TERKIRIM",
  "MENUNGGU_DP",
  "PROSES_DESAIN",
  "MENUNGGU_PERSETUJUAN_DESAIN",
  "PRODUKSI",
  "QC",
  "PERBAIKAN",
  "MENUNGGU_PELUNASAN",
  "SIAP_DISERAHKAN",
  "SELESAI",
  "DIBATALKAN",
] as const;

export type StatusPesanan = (typeof DAFTAR_STATUS_PESANAN)[number];

/** Kelompok warna chip; sama dengan nama token `--dad-status-<kelompok>-*`. */
export type KelompokWarnaStatus = "draf" | "menunggu" | "dikerjakan" | "bermasalah" | "selesai";

const LABEL: Record<StatusPesanan, string> = {
  INQUIRY: "Inquiry",
  PENAWARAN_TERKIRIM: "Penawaran terkirim",
  MENUNGGU_DP: "Menunggu DP",
  PROSES_DESAIN: "Proses desain",
  MENUNGGU_PERSETUJUAN_DESAIN: "Menunggu persetujuan desain",
  PRODUKSI: "Produksi",
  QC: "QC",
  PERBAIKAN: "Perbaikan",
  MENUNGGU_PELUNASAN: "Menunggu pelunasan",
  SIAP_DISERAHKAN: "Siap diserahkan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

const KELOMPOK: Record<StatusPesanan, KelompokWarnaStatus> = {
  INQUIRY: "draf",
  DIBATALKAN: "draf",
  PENAWARAN_TERKIRIM: "menunggu",
  MENUNGGU_DP: "menunggu",
  MENUNGGU_PERSETUJUAN_DESAIN: "menunggu",
  MENUNGGU_PELUNASAN: "menunggu",
  PROSES_DESAIN: "dikerjakan",
  PRODUKSI: "dikerjakan",
  QC: "dikerjakan",
  PERBAIKAN: "bermasalah",
  SIAP_DISERAHKAN: "selesai",
  SELESAI: "selesai",
};

const STATUS_SAH: ReadonlySet<string> = new Set(DAFTAR_STATUS_PESANAN);

export function labelStatus(status: StatusPesanan): string {
  return LABEL[status];
}

export function kelompokWarnaStatus(status: StatusPesanan): KelompokWarnaStatus {
  return KELOMPOK[status];
}

export function adalahStatusPesanan(nilai: string): nilai is StatusPesanan {
  return STATUS_SAH.has(nilai);
}
