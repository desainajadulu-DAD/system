export { LABEL_JENIS_BAYAR, LABEL_METODE_BAYAR, LABEL_STATUS_BAYAR, tanggalIndonesia } from "../../pesanan/_data/label-pesanan";

/** Label tampilan pembayaran web (TASK-042b), sama dengan layar Android TASK-041. */
export const LABEL_STATUS_REFUND = {
  MENUNGGU_PERSETUJUAN: "Menunggu persetujuan Owner",
  DISETUJUI: "Disetujui, belum ditransfer",
  DITOLAK: "Ditolak",
  DITRANSFER: "Sudah ditransfer",
} as const;

export const LABEL_SUMBER_COCOK = { MUTASI_REKENING: "Mutasi rekening", TUTUP_KASIR: "Tutup kasir" } as const;

/** Tipe foto bukti yang diterima pemilih berkas (kontrak `TIPE_BERKAS_BUKTI`). */
export const TERIMA_FOTO = "image/jpeg,image/png,image/webp";


/** Kelompok warna chip (PRD 5.2): menunggu kuning, sah hijau, ditolak merah, sudah dibalik abu. */
export const WARNA_STATUS_BAYAR = { MENUNGGU_VERIFIKASI: "menunggu", TERVERIFIKASI: "selesai", DITOLAK: "bermasalah" } as const;
export const WARNA_STATUS_REFUND = { MENUNGGU_PERSETUJUAN: "menunggu", DISETUJUI: "dikerjakan", DITOLAK: "bermasalah", DITRANSFER: "selesai" } as const;

export const LABEL_DIBALIK = "Dibatalkan (pembalik)";

/** `284512` menjadi `278 KB`; untuk keterangan foto bukti. */
export function ukuranBerkas(byte: number): string {
  if (byte < 1024 * 1024) return `${String(Math.max(1, Math.round(byte / 1024)))} KB`;
  return `${(byte / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}
