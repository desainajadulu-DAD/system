import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { RingkasPenawaran } from "@/kontrak/penawaran/kontrak";

/** Label dan warna status penawaran (kontrak `penawaran`; kelompok warna PRD 5.2). */
export type StatusPenawaran = RingkasPenawaran["status"];

export const DAFTAR_STATUS_PENAWARAN: readonly StatusPenawaran[] = [
  "DRAF",
  "MENUNGGU_PERSETUJUAN_INTERNAL",
  "TERKIRIM",
  "DISETUJUI",
  "DITOLAK",
  "KEDALUWARSA",
];

export const LABEL_STATUS_PENAWARAN: Record<StatusPenawaran, string> = {
  DRAF: "Draf",
  MENUNGGU_PERSETUJUAN_INTERNAL: "Menunggu persetujuan internal",
  TERKIRIM: "Terkirim",
  DISETUJUI: "Disetujui pelanggan",
  DITOLAK: "Ditolak pelanggan",
  KEDALUWARSA: "Kedaluwarsa",
};

export const WARNA_STATUS_PENAWARAN: Record<StatusPenawaran, KelompokWarnaStatus> = {
  DRAF: "draf",
  MENUNGGU_PERSETUJUAN_INTERNAL: "menunggu",
  TERKIRIM: "dikerjakan",
  DISETUJUI: "selesai",
  DITOLAK: "bermasalah",
  KEDALUWARSA: "draf",
};

export const LABEL_JALUR: Record<"CETAK" | "PROYEK", string> = { CETAK: "Cetak", PROYEK: "Proyek" };

/** "Cetak", "Proyek", atau "Cetak + Proyek" untuk penawaran gabungan. */
export const teksJalur = (jalur: readonly ("CETAK" | "PROYEK")[]): string => jalur.map((j) => LABEL_JALUR[j]).join(" + ");

export const adalahStatusPenawaran = (nilai: string): nilai is StatusPenawaran =>
  (DAFTAR_STATUS_PENAWARAN as readonly string[]).includes(nilai);
