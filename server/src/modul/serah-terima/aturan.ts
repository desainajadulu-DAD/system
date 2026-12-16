import type { CaraSerahTerima, KodeTindakanSerahTerima, StatusSerahTerima } from "@/kontrak/serah-terima/kontrak";

/**
 * Aturan murni serah terima (TASK-054; SRT-01 sampai SRT-05; keputusan N66 dan N74). Tanpa basis data dan tanpa uang:
 * layar hanya menerima status lunas dan tempo, bukan nominal.
 */

export type JalurSerahTerima = "CETAK" | "PROYEK";

/** Peran yang hanya melihat Jalur Proyek: tim workshop (N66 b; matriks hak SRT untuk Produksi). */
const PERAN_KHUSUS_PROYEK = new Set(["KEPALA_PRODUKSI", "PRODUKSI"]);

export function jalurSerahTerimaUntukPeran(peran: string): readonly JalurSerahTerima[] {
  return PERAN_KHUSUS_PROYEK.has(peran) ? ["PROYEK"] : ["CETAK", "PROYEK"];
}

/** Penanggung jawab bawaan (SRT-05): Admin (Ayura) untuk cetak, Kepala produksi (Heru) untuk proyek. */
export const PERAN_PENANGGUNG_JAWAB_SERAH: Readonly<Record<JalurSerahTerima, string>> = { CETAK: "ADMIN", PROYEK: "KEPALA_PRODUKSI" };

/** Status pekerjaan yang punya serah terima aktif: sudah lulus QC dan belum dibatalkan. */
export const STATUS_PEKERJAAN_SERAH = ["MENUNGGU_PELUNASAN", "SIAP_DISERAHKAN"] as const;

export const ALASAN_TERKUNCI = "Saldo pesanan belum lunas. Serah terima terkunci sampai lunas atau tempo disetujui Owner.";
export const ALASAN_BELUM_SIAP = "Pekerjaan belum siap diserahkan. Muat ulang halaman.";
export const ALASAN_HANYA_LIHAT_SERAH = "Peran Anda hanya boleh melihat serah terima.";

export interface KeadaanSerahTerima {
  status: StatusSerahTerima;
  jalur: JalurSerahTerima;
  kelola: boolean;
  terkunci: boolean;
  /** Status pekerjaan sekarang. */
  statusPekerjaan: string;
}

export interface TindakanSerahTerima {
  kode: KodeTindakanSerahTerima;
  label: string;
  boleh: boolean;
  alasanTidakBoleh: string | null;
}

/** Tindakan layar; kosong bila peran hanya melihat, serah terima selesai, atau pekerjaan sudah tidak aktif. */
export function susunTindakanSerahTerima(k: KeadaanSerahTerima): TindakanSerahTerima[] {
  const aktif = (STATUS_PEKERJAAN_SERAH as readonly string[]).includes(k.statusPekerjaan);
  if (!k.kelola || k.status === "SELESAI" || !aktif) return [];
  const alasan = k.terkunci ? ALASAN_TERKUNCI : k.statusPekerjaan !== "SIAP_DISERAHKAN" ? ALASAN_BELUM_SIAP : null;
  return [
    { kode: "UNGGAH_FOTO", label: "Ambil foto", boleh: true, alasanTidakBoleh: null },
    { kode: "SERAHKAN", label: k.jalur === "PROYEK" ? "Simpan serah terima" : "Serahkan ke pelanggan", boleh: alasan === null, alasanTidakBoleh: alasan },
  ];
}

/** Status dari jumlah: belum ada yang diserahkan, sebagian, atau semua item habis (SRT-04). */
export function statusDariJumlah(item: readonly { jumlahPesanan: number; jumlahDiserahkan: number }[]): StatusSerahTerima {
  if (item.every((i) => i.jumlahDiserahkan >= i.jumlahPesanan)) return "SELESAI";
  if (item.every((i) => i.jumlahDiserahkan === 0)) return "MENUNGGU";
  return "SEBAGIAN";
}

/** Peta cara serah terima ke istilah tautan status pelanggan (kontrak `status-pesanan`). */
export const CARA_PUBLIK: Readonly<Record<CaraSerahTerima, "AMBIL_DI_TEMPAT" | "KIRIM" | "PASANG">> = {
  AMBIL_DI_TOKO: "AMBIL_DI_TEMPAT",
  EKSPEDISI: "KIRIM",
  INSTALASI: "PASANG",
};

/** Kursor halaman antrean: posisi baris berikutnya. */
export function bacaKursorSerahTerima(kursor: string | undefined): number | null {
  if (kursor === undefined) return 0;
  const m = /^o([0-9]{1,6})$/.exec(kursor);
  return m === null ? null : Number(m[1]);
}

export const buatKursorSerahTerima = (posisi: number): string => `o${String(posisi)}`;
