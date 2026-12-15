import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { PerubahanOrder, StatusPerubahan, TindakanPerubahan } from "@/kontrak/perubahan-order/kontrak";

/** Label, warna, dan tahapan permintaan perubahan order untuk layar web (TASK-043b-2; desain `docs/desain/stitch/TASK-043b.md`). */

export const LABEL_STATUS_PERUBAHAN: Record<StatusPerubahan, string> = {
  DICATAT: "Dicatat",
  DINILAI: "Dampak dinilai",
  MENYIAPKAN_REVISI: "Revisi masih draf",
  MENUNGGU_PELANGGAN: "Menunggu pelanggan",
  DITOLAK_PELANGGAN: "Ditolak pelanggan",
  KEDALUWARSA: "Revisi kedaluwarsa",
  DISETUJUI_PELANGGAN: "Disetujui pelanggan",
  MENUNGGU_OWNER: "Menunggu Owner",
  DITOLAK_OWNER: "Ditolak Owner",
  SIAP_DITERAPKAN: "Siap diterapkan",
  DITERAPKAN: "Diterapkan",
  DIBATALKAN: "Dibatalkan",
};

export const WARNA_STATUS_PERUBAHAN: Record<StatusPerubahan, KelompokWarnaStatus> = {
  DICATAT: "draf",
  DINILAI: "dikerjakan",
  MENYIAPKAN_REVISI: "dikerjakan",
  MENUNGGU_PELANGGAN: "menunggu",
  DITOLAK_PELANGGAN: "bermasalah",
  KEDALUWARSA: "bermasalah",
  DISETUJUI_PELANGGAN: "dikerjakan",
  MENUNGGU_OWNER: "menunggu",
  DITOLAK_OWNER: "bermasalah",
  SIAP_DITERAPKAN: "dikerjakan",
  DITERAPKAN: "selesai",
  DIBATALKAN: "draf",
};

export const LABEL_TINDAKAN_PERUBAHAN: Record<TindakanPerubahan, string> = {
  NILAI_DAMPAK: "Simpan penilaian dampak",
  BUAT_REVISI: "Buat revisi penawaran",
  AJUKAN_OWNER: "Ajukan ke Owner",
  TERAPKAN: "Terapkan perubahan",
  BATALKAN: "Batalkan permintaan",
};

export type KeadaanTahap = "selesai" | "sekarang" | "nanti" | "gagal";

/** Urutan langkah: 0 dicatat, 1 dampak, 2 revisi ke pelanggan, 3 keputusan Owner, 4 diterapkan. */
const LANGKAH_SEKARANG: Record<StatusPerubahan, number> = {
  DICATAT: 1,
  DINILAI: 2,
  MENYIAPKAN_REVISI: 2,
  MENUNGGU_PELANGGAN: 2,
  DITOLAK_PELANGGAN: 2,
  KEDALUWARSA: 2,
  DISETUJUI_PELANGGAN: 3,
  MENUNGGU_OWNER: 3,
  DITOLAK_OWNER: 3,
  SIAP_DITERAPKAN: 4,
  DITERAPKAN: 5,
  DIBATALKAN: -1,
};

const GAGAL: ReadonlySet<StatusPerubahan> = new Set(["DITOLAK_PELANGGAN", "KEDALUWARSA", "DITOLAK_OWNER"]);

/**
 * Lima tahapan sesuai desain. Langkah keempat bernama "Keputusan Owner" sampai benar-benar diputuskan, agar layar tidak
 * mengatakan "disetujui" sebelum waktunya. Permintaan yang dibatalkan tidak punya langkah aktif.
 */
export function tahapanPerubahan(o: Pick<PerubahanOrder, "status" | "persetujuan">): { judul: string; keadaan: KeadaanTahap }[] {
  const sekarang = LANGKAH_SEKARANG[o.status];
  const judulOwner =
    o.status === "DITOLAK_OWNER"
      ? "Ditolak Owner"
      : sekarang >= 4 && o.persetujuan?.status === "DISETUJUI"
        ? "Disetujui Owner"
        : sekarang >= 4
          ? "Diputuskan Owner"
          : "Keputusan Owner";
  const judul = ["Dicatat", "Dampak dinilai", "Revisi ke pelanggan", judulOwner, "Diterapkan"];
  return judul.map((j, i) => ({
    judul: j,
    keadaan:
      sekarang < 0 ? (i === 0 ? "selesai" : "nanti") : i < sekarang ? "selesai" : i === sekarang ? (GAGAL.has(o.status) ? "gagal" : "sekarang") : "nanti",
  }));
}

/** Teks rupiah bertanda untuk selisih: "+Rp600.000", "−Rp150.000", atau "Rp0". */
export function teksSelisih(selisihRp: number, teksRupiah: (n: number) => string): string {
  if (selisihRp === 0) return teksRupiah(0);
  return `${selisihRp > 0 ? "+" : "−"}${teksRupiah(Math.abs(selisihRp))}`;
}

/** Penjelasan dampak uang setelah diterapkan (N67(c), dikonfirmasi Owner). */
export function penjelasanUang(selisihRp: number): string {
  if (selisihRp > 0) return "Setelah diterapkan, kekurangan DP ditagih lewat invoice selisih.";
  if (selisihRp < 0) return "Harga turun: tidak ada invoice baru. Kelebihan bayar dikembalikan lewat refund dan nota kredit.";
  return "Harga tidak berubah.";
}
