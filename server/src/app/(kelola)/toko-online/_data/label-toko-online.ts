import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { StatusBayar } from "@/kontrak/toko/kontrak";
import type { PesananStaf } from "@/kontrak/toko-staf/kontrak";

/** Label dan saringan layar Toko online di web manajemen (TASK-132). */

export const WARNA_STATUS_BAYAR: Record<StatusBayar, KelompokWarnaStatus> = {
  MENUNGGU_PEMBAYARAN: "draf",
  MENUNGGU_VERIFIKASI: "menunggu",
  DITOLAK: "bermasalah",
  DP_TERVERIFIKASI: "dikerjakan",
  LUNAS: "selesai",
};

export const WARNA_STATUS_PEMBAYARAN_ONLINE: Record<PesananStaf["pembayaran"][number]["status"], KelompokWarnaStatus> = {
  MENUNGGU_VERIFIKASI: "menunggu",
  TERVERIFIKASI: "selesai",
  DITOLAK: "bermasalah",
};

export const LABEL_STATUS_PEMBAYARAN_ONLINE = {
  MENUNGGU_VERIFIKASI: "Menunggu verifikasi",
  TERVERIFIKASI: "Terverifikasi",
  DITOLAK: "Ditolak",
} as const;

export const LABEL_SUMBER = { TOKO_ONLINE: "Checkout toko online", PENAWARAN_ONLINE: "Penawaran yang disetujui" } as const;

export const DAFTAR_TAMPILAN = [
  { kode: "perlu-verifikasi", label: "Perlu verifikasi" },
  { kode: "menunggu-bayar", label: "Menunggu bayar" },
  { kode: "ditolak", label: "Pembayaran ditolak" },
  { kode: "terverifikasi", label: "Terverifikasi" },
  { kode: "semua", label: "Semua" },
  { kode: "penawaran", label: "Permintaan penawaran" },
] as const;

export type Tampilan = (typeof DAFTAR_TAMPILAN)[number]["kode"];

export function bacaTampilan(nilai: unknown): Tampilan {
  return DAFTAR_TAMPILAN.find((t) => t.kode === nilai)?.kode ?? "perlu-verifikasi";
}

export function perluVerifikasi(s: PesananStaf): boolean {
  return s.pembayaran.some((p) => p.status === "MENUNGGU_VERIFIKASI");
}

export function perluPemeriksaan(s: PesananStaf): boolean {
  return s.pembayaran.some((p) => p.perluPemeriksaan);
}

export function kasusTerbuka(s: PesananStaf): number {
  return s.kasus.filter((k) => k.status !== "SELESAI").length;
}

/** Pesanan untuk satu tampilan. "Perlu verifikasi" menaruh yang ditandai perlu pemeriksaan paling atas. */
export function saringPesanan(daftar: readonly PesananStaf[], tampil: Exclude<Tampilan, "penawaran">): PesananStaf[] {
  const status = (s: PesananStaf) => s.pesanan.pembayaran.statusBayar;
  switch (tampil) {
    case "perlu-verifikasi":
      return daftar
        .filter(perluVerifikasi)
        .sort((a, b) => Number(perluPemeriksaan(b)) - Number(perluPemeriksaan(a)) || a.pesanan.dibuatPada.localeCompare(b.pesanan.dibuatPada));
    case "menunggu-bayar":
      return daftar.filter((s) => status(s) === "MENUNGGU_PEMBAYARAN");
    case "ditolak":
      return daftar.filter((s) => status(s) === "DITOLAK");
    case "terverifikasi":
      return daftar.filter((s) => status(s) === "DP_TERVERIFIKASI" || status(s) === "LUNAS");
    case "semua":
      return [...daftar];
  }
}
