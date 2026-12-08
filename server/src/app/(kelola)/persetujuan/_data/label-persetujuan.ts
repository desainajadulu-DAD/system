import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type {
  JenisPersetujuan,
  LangkahPersetujuan,
  PermintaanPersetujuan,
  StatusPersetujuan,
} from "@/kontrak/persetujuan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { bolehMemutuskan } from "./repositori-persetujuan";

/** Label jenis kegiatan yang wajib disetujui (workflow-tim.md bagian 6). */
export const LABEL_JENIS_PERSETUJUAN: Record<JenisPersetujuan, string> = {
  DISKON: "Diskon",
  PERUBAHAN_HARGA: "Perubahan harga",
  PERUBAHAN_ORDER: "Perubahan order",
  QC_TOLAK: "QC ditolak",
  PEMBATALAN_REFUND: "Pembatalan dan refund",
  VOID: "Void transaksi",
  PO: "Pesanan pembelian (PO)",
  PENYESUAIAN_STOK: "Penyesuaian stok",
  BOM: "Daftar bahan (BOM)",
  PERUBAHAN_PEMBAYARAN: "Perubahan pembayaran",
  DATA_PEMASOK: "Data pemasok",
  WRITE_OFF: "Penghapusan piutang (write-off)",
};

export const LABEL_STATUS_PERSETUJUAN: Record<StatusPersetujuan, string> = {
  MENUNGGU: "Menunggu",
  DISETUJUI: "Disetujui",
  DITOLAK: "Ditolak",
};

export const WARNA_STATUS_PERSETUJUAN: Record<StatusPersetujuan, KelompokWarnaStatus> = {
  MENUNGGU: "menunggu",
  DISETUJUI: "selesai",
  DITOLAK: "bermasalah",
};

export const LABEL_STATUS_LANGKAH: Record<LangkahPersetujuan["status"], string> = {
  MENUNGGU: "Menunggu",
  SETUJU: "Setuju",
  TOLAK: "Tolak",
  DILEWATI: "Dilewati",
};

export const WARNA_STATUS_LANGKAH: Record<LangkahPersetujuan["status"], KelompokWarnaStatus> = {
  MENUNGGU: "menunggu",
  SETUJU: "selesai",
  TOLAK: "bermasalah",
  DILEWATI: "draf",
};

export const LABEL_TINDAKAN_LANGKAH: Record<LangkahPersetujuan["tindakan"], string> = {
  PERIKSA: "Memeriksa",
  SETUJUI: "Menyetujui",
};

export const DAFTAR_STATUS_PERSETUJUAN = Object.keys(LABEL_STATUS_PERSETUJUAN) as StatusPersetujuan[];

export function adalahStatusPersetujuan(nilai: unknown): nilai is StatusPersetujuan {
  return typeof nilai === "string" && nilai in LABEL_STATUS_PERSETUJUAN;
}

/** Langkah yang sedang menunggu keputusan, atau `null` bila permintaan sudah selesai. */
export function langkahAktif(p: PermintaanPersetujuan): LangkahPersetujuan | null {
  return p.status === "MENUNGGU" ? (p.langkah.find((l) => l.status === "MENUNGGU") ?? null) : null;
}

/**
 * Alasan pelaku tidak bisa memutuskan, atau `null` bila boleh. Aturannya sama dengan repositori,
 * dipakai layar untuk menampilkan tombol atau penjelasan; server tetap memeriksa ulang saat disimpan.
 */
export function alasanTidakBisaMemutuskan(pelaku: Pelaku, p: PermintaanPersetujuan): string | null {
  const aktif = langkahAktif(p);
  if (aktif === null) return "Permintaan ini sudah diputuskan.";
  if (pelaku.peran === "ADMIN") return "Admin memantau permintaannya; keputusan diambil Manager atau Owner.";
  if (p.pemohon.id === pelaku.id) return "Anda tidak bisa memutuskan permintaan yang Anda ajukan sendiri.";
  if (!bolehMemutuskan(pelaku, aktif)) {
    return `Permintaan ini sedang menunggu ${aktif.peranPenyetuju === "OWNER" ? "Owner" : "Manager"}.`;
  }
  return null;
}
