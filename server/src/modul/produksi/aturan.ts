import type { KodeTindakanSpk, StatusSpk, TabAntreanSpk } from "@/kontrak/spk/kontrak";

/**
 * Aturan murni SPK dan antrean produksi (TASK-052; SPK-02 sampai SPK-06; keputusan N64 dan N69). Tanpa basis data.
 */

export type JalurSpk = "CETAK" | "PROYEK";

/**
 * Tahap kerja bawaan saat SPK terbit. Nama tahap bukan angka bisnis; daftar ini bisa disetel per produk nanti
 * (keputusan N69). Tahap selalu berurutan dan tahap terakhir selesai berarti produksi selesai (masuk QC). Pemasangan
 * Jalur Proyek dicatat di serah terima (cara Instalasi, N66), bukan di tahap SPK.
 */
export const TAHAP_BAWAAN: Readonly<Record<JalurSpk, readonly string[]>> = {
  CETAK: ["Persiapan file dan bahan", "Cetak", "Finishing"],
  PROYEK: ["Persiapan bahan", "Pengerjaan", "Finishing"],
};

/** Jalur yang dilihat peran (N64 c): Desainer hanya cetak, Kepala produksi dan Produksi hanya proyek. */
export function jalurUntukPeran(peran: string): readonly JalurSpk[] {
  if (peran === "DESAINER") return ["CETAK"];
  if (peran === "KEPALA_PRODUKSI" || peran === "PRODUKSI") return ["PROYEK"];
  return ["CETAK", "PROYEK"];
}

export function tabUntukPeran(peran: string): TabAntreanSpk[] {
  return [...jalurUntukPeran(peran), "TERTAHAN"];
}

/** Klarifikasi hanya dijawab Owner, Admin, atau Kepala produksi (SPK-06, N64 e). */
export const PERAN_PENJAWAB_KLARIFIKASI: readonly string[] = ["OWNER", "ADMIN", "KEPALA_PRODUKSI"];

export const ALASAN_TERTAHAN = "SPK tertahan sampai klarifikasi dijawab.";
export const ALASAN_BUKAN_PENJAWAB = "Klarifikasi dijawab Owner, Admin, atau Kepala produksi.";

export interface TindakanSpk {
  kode: KodeTindakanSpk;
  label: string;
  boleh: boolean;
  alasanTidakBoleh: string | null;
}

export interface KeadaanSpk {
  status: StatusSpk;
  /** Status tahap aktif (tahap pertama yang belum selesai), `null` bila semua selesai. */
  statusTahapAktif: "BELUM" | "DIKERJAKAN" | null;
  /** Pelaku punya `SPK KELOLA`. */
  kelola: boolean;
  peran: string;
  /** Pekerjaan sudah keluar dari produksi (misalnya dibatalkan); SPK hanya bisa dilihat. */
  bekukan: boolean;
}

const t = (kode: KodeTindakanSpk, label: string, alasan: string | null = null): TindakanSpk => ({
  kode,
  label,
  boleh: alasan === null,
  alasanTidakBoleh: alasan,
});

/** Tombol untuk pelaku, urut seperti layar (N64 d): yang belum boleh tampil nonaktif dengan alasannya. */
export function susunTindakanSpk(k: KeadaanSpk): TindakanSpk[] {
  if (!k.kelola || k.bekukan || k.status === "SELESAI") return [];
  const tertahan = k.status === "TERTAHAN" ? ALASAN_TERTAHAN : null;
  const daftar: TindakanSpk[] = [];
  if (k.statusTahapAktif === "BELUM") daftar.push(t("MULAI_TAHAP", "Mulai tahap", tertahan));
  if (k.statusTahapAktif === "DIKERJAKAN") daftar.push(t("SELESAIKAN_TAHAP", "Selesaikan tahap", tertahan));
  daftar.push(t("UNGGAH_FOTO", "Foto progres"), t("CATAT_KENDALA", "Catat kendala"));
  if (k.status === "TERTAHAN") {
    daftar.push(t("JAWAB_KLARIFIKASI", "Jawab klarifikasi", PERAN_PENJAWAB_KLARIFIKASI.includes(k.peran) ? null : ALASAN_BUKAN_PENJAWAB));
  } else {
    daftar.push(t("MINTA_KLARIFIKASI", "Hentikan dan minta klarifikasi"));
  }
  return daftar;
}

/** Penanda terlambat (PSN-05): tenggat lewat dan SPK belum selesai. */
export function spkTerlambat(tenggat: string | null, status: StatusSpk, hariIni: string): boolean {
  return tenggat !== null && tenggat < hariIni && status !== "SELESAI";
}

/** Kursor halaman antrean: posisi baris berikutnya. */
export function bacaKursor(kursor: string | undefined): number | null {
  if (kursor === undefined) return 0;
  const m = /^o([0-9]{1,6})$/.exec(kursor);
  return m === null ? null : Number(m[1]);
}

export const buatKursor = (posisi: number): string => `o${String(posisi)}`;
