import type { KodeTindakanQc, StatusQc } from "@/kontrak/qc/kontrak";
import type { StatusQcDb } from "@/db/skema";

/**
 * Aturan murni QC (TASK-053; QC-01 sampai QC-05; keputusan N66 dan N72). Tanpa basis data.
 */

export type JalurQc = "CETAK" | "PROYEK";

/** Jalur yang dilihat peran (N66 b): Kepala produksi hanya Jalur Proyek; Owner, Manager, Admin kedua jalur. */
export function jalurQcUntukPeran(peran: string): readonly JalurQc[] {
  return peran === "KEPALA_PRODUKSI" ? ["PROYEK"] : ["CETAK", "PROYEK"];
}

/** Pemeriksa bawaan per jalur (QC-02): Admin (Ayura) untuk cetak, Kepala produksi (Heru) untuk proyek. */
export const PERAN_PEMERIKSA: Readonly<Record<JalurQc, string>> = { CETAK: "ADMIN", PROYEK: "KEPALA_PRODUKSI" };

/** Tim yang bisa ditunjuk menjadi penanggung jawab perbaikan: pelaksana SPK jalur itu (N64 c). */
export const PERAN_TIM_JALUR: Readonly<Record<JalurQc, readonly string[]>> = {
  CETAK: ["ADMIN", "DESAINER"],
  PROYEK: ["KEPALA_PRODUKSI", "PRODUKSI"],
};

/** Status QC sebelum diantrekan, urut tampil antrean: menunggu pemeriksaan, sedang diperbaiki, menunggu keputusan. */
export const URUTAN_ANTREAN: readonly StatusQc[] = ["MENUNGGU", "PERBAIKAN", "MENUNGGU_KEPUTUSAN"];

/**
 * Status tampil: hasil tolak menunggu keputusan selama permintaan persetujuannya masih menunggu; setelah diputuskan
 * (atau bila Owner sendiri yang menolak), QC menjadi `DITOLAK` dan tindak lanjutnya diputuskan di luar layar QC.
 */
export function statusTampilQc(status: StatusQcDb, persetujuanMenunggu: boolean): StatusQc {
  if (status === "MENUNGGU_KEPUTUSAN" && !persetujuanMenunggu) return "DITOLAK";
  return status;
}

export const ALASAN_FOTO_WAJIB = "Ambil minimal satu foto bukti dulu. Foto wajib untuk Jalur Proyek dan pesanan custom.";
export const ALASAN_HANYA_LIHAT = "Peran Anda hanya boleh melihat QC.";

export interface TindakanQc {
  kode: KodeTindakanQc;
  label: string;
  boleh: boolean;
  alasanTidakBoleh: string | null;
}

export interface KeadaanQc {
  status: StatusQc;
  kelola: boolean;
  fotoWajib: boolean;
  adaFotoPutaran: boolean;
  /** Pekerjaan masih di tahap QC (bukan dibatalkan). */
  pekerjaanDiQc: boolean;
}

/** Tindakan layar QC; kosong bila peran hanya melihat atau QC tidak menunggu pemeriksaan. */
export function susunTindakanQc(k: KeadaanQc): TindakanQc[] {
  if (!k.kelola || k.status !== "MENUNGGU" || !k.pekerjaanDiQc) return [];
  const kurangFoto = k.fotoWajib && !k.adaFotoPutaran;
  return [
    { kode: "UNGGAH_FOTO", label: "Ambil foto bukti", boleh: true, alasanTidakBoleh: null },
    { kode: "SIMPAN_HASIL", label: "Simpan hasil QC", boleh: !kurangFoto, alasanTidakBoleh: kurangFoto ? ALASAN_FOTO_WAJIB : null },
  ];
}

export function qcTerlambat(tenggat: string | null, status: StatusQc, hariIni: string): boolean {
  return tenggat !== null && tenggat < hariIni && status !== "LULUS";
}

/** Kursor halaman antrean: posisi baris berikutnya. */
export function bacaKursorQc(kursor: string | undefined): number | null {
  if (kursor === undefined) return 0;
  const m = /^o([0-9]{1,6})$/.exec(kursor);
  return m === null ? null : Number(m[1]);
}

export const buatKursorQc = (posisi: number): string => `o${String(posisi)}`;

/** Acuan butir dari salinan spesifikasi SPK bila templat tidak memberi acuan tetap. */
export function acuanDariSpesifikasi(spesifikasi: readonly { label: string; nilai: string }[]): string {
  const teks = spesifikasi.map((s) => `${s.label}: ${s.nilai}`).join("; ");
  const isi = teks === "" ? "Sesuai SPK" : `Sesuai SPK: ${teks}`;
  return isi.length <= 300 ? isi : `${isi.slice(0, 299)}…`;
}
