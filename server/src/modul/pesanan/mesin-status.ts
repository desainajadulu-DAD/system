import type { StatusPesanan } from "@/komponen/status-pesanan";
import { TINDAKAN_SAH, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import type { KodeModul } from "@/modul/akses/izin";
import { alasanTidakBolehBatal } from "./pembatalan-aturan";

/**
 * Mesin status pesanan dua jalur (TASK-034; PSN-02, PSN-03, PSN-04; PRD 5.2). Logika murni tanpa basis data.
 *
 * - Status asal sah tiap tindakan diambil dari kontrak ({@link TINDAKAN_SAH}); status tujuan ditentukan di sini.
 *   Pasangan asal-tujuan selalu panah diagram PRD 5.2, yang juga dijaga trigger `jaga_pekerjaan` (migrasi 0031).
 * - Hak tindakan mengikuti matriks `hak_akses` (migrasi 0005): pelaku butuh `KELOLA` pada salah satu modul tindakan.
 * - Masuk `PROSES_DESAIN` atau `PRODUKSI` butuh DP terverifikasi (PSN-04, R06).
 * - Tutup pesanan **ditahan** sampai checklist tutup (PSN-08, TASK-062) tersedia (keputusan N53).
 * - Kirim draf dan minta revisi **ditahan** di pesanan: lewat menu Desain dan tautan desain pelanggan (TASK-051, N71).
 *   Masuk produksi dari tahap desain menunggu desain final.
 * - Selesai produksi **ditahan** di pesanan: pekerjaan pindah ke QC saat tahap terakhir SPK selesai (TASK-052, N70).
 * - Pembatalan tidak lewat endpoint tindakan umum: tombolnya membuka formulir pembatalan dengan ringkasan biaya dan
 *   persetujuan Owner (PSN-07, TASK-043a, `pembatalan.ts`). Pesanan gabungan yang salah satu pekerjaannya sudah lewat
 *   produksi tidak bisa dibatalkan.
 */

export type JalurPekerjaan = "CETAK" | "PROYEK";
export type JalurPesanan = JalurPekerjaan | "GABUNGAN";

export interface KonteksTujuan {
  /** Sisa tagihan dari dana terverifikasi saja. */
  sisaRp: number;
}

interface AturanTindakan {
  /** Pelaku butuh `KELOLA` pada salah satu modul ini. */
  modul: readonly KodeModul[];
  butuhAlasan: boolean;
  /** Tindakan atas pesanan keseluruhan, bukan per pekerjaan. */
  tingkatPesanan: boolean;
  label: (asal: StatusPesanan) => string;
  tujuan: (konteks: KonteksTujuan) => StatusPesanan;
  /** Alasan tindakan ditahan karena fiturnya belum tersedia; `null` bila bisa dijalankan. */
  ditahan: string | null;
}

export const ALASAN_DP_BELUM = "DP belum terverifikasi. Manager perlu mencocokkan DP dengan mutasi rekening dulu.";

export const ATURAN_TINDAKAN: Record<KodeTindakanPesanan, AturanTindakan> = {
  MULAI_DESAIN: {
    modul: ["PSN", "DSN"],
    butuhAlasan: false,
    tingkatPesanan: false,
    label: () => "Mulai desain",
    tujuan: () => "PROSES_DESAIN",
    ditahan: null,
  },
  MULAI_PRODUKSI: {
    modul: ["SPK"],
    butuhAlasan: false,
    tingkatPesanan: false,
    label: (asal) => (asal === "MENUNGGU_DP" ? "Langsung produksi (file final dari pelanggan)" : "Desain disetujui, mulai produksi"),
    tujuan: () => "PRODUKSI",
    ditahan: null,
  },
  KIRIM_DRAF_DESAIN: {
    modul: ["DSN"],
    butuhAlasan: false,
    tingkatPesanan: false,
    label: () => "Draf desain dikirim ke pelanggan",
    tujuan: () => "MENUNGGU_PERSETUJUAN_DESAIN",
    // Draf dikirim dari menu Desain agar versi dan berkasnya tercatat (TASK-051, N71).
    ditahan: "Draf dikirim dari menu Desain setelah berkasnya diunggah.",
  },
  MINTA_REVISI_DESAIN: {
    modul: ["DSN", "PSN"],
    butuhAlasan: true,
    tingkatPesanan: false,
    label: () => "Pelanggan minta revisi",
    tujuan: () => "PROSES_DESAIN",
    // Revisi diminta pelanggan sendiri di tautan desain (DSN-02, N63 d, N71).
    ditahan: "Pelanggan meminta revisi sendiri lewat tautan desain.",
  },
  SELESAI_PRODUKSI: {
    modul: ["SPK"],
    butuhAlasan: false,
    tingkatPesanan: false,
    label: () => "Produksi selesai, masuk QC",
    tujuan: () => "QC",
    // Produksi selesai lewat tahap terakhir SPK (TASK-052, N70), bukan tombol pesanan.
    ditahan: "Produksi selesai otomatis saat tahap terakhir SPK selesai di menu Produksi.",
  },
  PERLU_PERBAIKAN: {
    modul: ["QC"],
    butuhAlasan: true,
    tingkatPesanan: false,
    label: () => "Perlu perbaikan",
    tujuan: () => "PERBAIKAN",
    // Hasil QC disimpan dari menu QC dengan checklist, foto, dan penanggung jawab (TASK-053, N72).
    ditahan: "Hasil QC disimpan dari menu QC lengkap dengan checklist dan foto bukti.",
  },
  SELESAI_PERBAIKAN: {
    modul: ["SPK"],
    butuhAlasan: false,
    tingkatPesanan: false,
    label: () => "Perbaikan selesai, QC ulang",
    tujuan: () => "QC",
    ditahan: null,
  },
  LULUS_QC: {
    modul: ["QC"],
    butuhAlasan: false,
    tingkatPesanan: false,
    label: () => "Lulus QC",
    tujuan: ({ sisaRp }) => (sisaRp > 0 ? "MENUNGGU_PELUNASAN" : "SIAP_DISERAHKAN"),
    // Lulus QC hanya lewat checklist QC agar butir, foto, dan invoice pelunasan tercatat (TASK-053, N72).
    ditahan: "Hasil QC disimpan dari menu QC lengkap dengan checklist dan foto bukti.",
  },
  TUTUP_PESANAN: {
    modul: ["PSN"],
    butuhAlasan: false,
    tingkatPesanan: true,
    label: () => "Tutup pesanan",
    tujuan: () => "SELESAI",
    ditahan: "Checklist tutup pesanan belum tersedia di aplikasi, jadi pesanan belum bisa ditutup.",
  },
  AJUKAN_PEMBATALAN: {
    modul: ["PSN"],
    butuhAlasan: true,
    tingkatPesanan: true,
    label: () => "Ajukan pembatalan ke Owner",
    tujuan: () => "DIBATALKAN",
    ditahan: null,
  },
};

/** Urutan kemajuan pekerjaan; status pesanan gabungan mengikuti pekerjaan yang paling belum maju. */
const URUTAN_KEMAJUAN: readonly StatusPesanan[] = [
  "INQUIRY",
  "PENAWARAN_TERKIRIM",
  "MENUNGGU_DP",
  "PROSES_DESAIN",
  "MENUNGGU_PERSETUJUAN_DESAIN",
  "PRODUKSI",
  "PERBAIKAN",
  "QC",
  "MENUNGGU_PELUNASAN",
  "SIAP_DISERAHKAN",
  "SELESAI",
];

/** Status pesanan dari status pekerjaannya (PSN-03). Pekerjaan yang dibatalkan diabaikan kecuali semuanya batal. */
export function statusGabungan(daftar: readonly StatusPesanan[]): StatusPesanan {
  const aktif = daftar.filter((s) => s !== "DIBATALKAN");
  if (aktif.length === 0) return "DIBATALKAN";
  return aktif.reduce((a, b) => (URUTAN_KEMAJUAN.indexOf(b) < URUTAN_KEMAJUAN.indexOf(a) ? b : a));
}

/** Tujuan yang butuh DP terverifikasi (PSN-04). */
export function butuhDp(tujuan: StatusPesanan): boolean {
  return tujuan === "PROSES_DESAIN" || tujuan === "PRODUKSI";
}

/** Penanda terlambat (PSN-05): tenggat sudah lewat dan pesanan belum selesai atau batal. */
export function terlambat(tenggat: string | null, status: StatusPesanan, hariIni: string): boolean {
  return tenggat !== null && tenggat < hariIni && status !== "SELESAI" && status !== "DIBATALKAN";
}

export interface PekerjaanRingkas {
  id: string;
  jalur: JalurPekerjaan;
  status: StatusPesanan;
  /** Status pekerjaan desain (TASK-051); `null` atau tidak ada bila pekerjaan ini belum lewat desain. */
  statusDesain?: string | null;
}

export const ALASAN_DESAIN_BELUM_FINAL = "Desain belum final. Pelanggan menyetujui draf di tautan desain, lalu Jalur Cetak lewat cek siap cetak.";

/** Masuk produksi dari tahap desain hanya bila desainnya final (DSN-04, DSN-05; TASK-051). */
export function alasanDesainBelumFinal(kode: KodeTindakanPesanan, asal: StatusPesanan, statusDesain: string | null | undefined): string | null {
  if (kode !== "MULAI_PRODUKSI" || asal !== "MENUNGGU_PERSETUJUAN_DESAIN") return null;
  return statusDesain === "FINAL" ? null : ALASAN_DESAIN_BELUM_FINAL;
}

export interface KonteksTindakan {
  status: StatusPesanan;
  pekerjaan: readonly PekerjaanRingkas[];
  /** Modul tempat pelaku punya hak `KELOLA`. */
  modulKelola: ReadonlySet<KodeModul>;
  dpTerverifikasi: boolean;
  sisaRp: number;
}

export interface TindakanTersedia {
  kode: KodeTindakanPesanan;
  label: string;
  pekerjaanId: string | null;
  butuhAlasan: boolean;
  boleh: boolean;
  alasanTidakBoleh: string | null;
}

const NAMA_JALUR: Record<JalurPekerjaan, string> = { CETAK: "Cetak", PROYEK: "Proyek" };

export function bolehPeran(kode: KodeTindakanPesanan, modulKelola: ReadonlySet<KodeModul>): boolean {
  return ATURAN_TINDAKAN[kode].modul.some((m) => modulKelola.has(m));
}

/** Alasan tindakan belum boleh dijalankan, atau `null`. Asal sudah dipastikan sah oleh pemanggil. */
export function alasanTertahan(kode: KodeTindakanPesanan, k: Pick<KonteksTindakan, "dpTerverifikasi" | "sisaRp">): string | null {
  const aturan = ATURAN_TINDAKAN[kode];
  if (aturan.ditahan !== null) return aturan.ditahan;
  if (butuhDp(aturan.tujuan(k)) && !k.dpTerverifikasi) return ALASAN_DP_BELUM;
  return null;
}

const DAFTAR_KODE = Object.keys(ATURAN_TINDAKAN) as KodeTindakanPesanan[];

/**
 * Tindakan yang tampil untuk pelaku. Pesanan satu jalur: semua tindakan atas pesanan (`pekerjaanId` null).
 * Pesanan gabungan: tindakan kerja per pekerjaan, ditambah tindakan tingkat pesanan.
 */
export function susunTindakan(k: KonteksTindakan): TindakanTersedia[] {
  const gabungan = k.pekerjaan.length > 1;
  const hasil: TindakanTersedia[] = [];
  const tambah = (kode: KodeTindakanPesanan, asal: StatusPesanan, pekerjaan: PekerjaanRingkas | null): void => {
    if (!TINDAKAN_SAH[kode].includes(asal) || !bolehPeran(kode, k.modulKelola)) return;
    const aturan = ATURAN_TINDAKAN[kode];
    // Pembatalan atas pesanan keseluruhan: setiap pekerjaan aktif harus belum lewat produksi (PSN-07).
    const alasan =
      kode === "AJUKAN_PEMBATALAN"
        ? alasanTidakBolehBatal(asal, k.pekerjaan, 0)
        : (alasanTertahan(kode, k) ?? alasanDesainBelumFinal(kode, asal, (pekerjaan ?? k.pekerjaan[0]).statusDesain));
    hasil.push({
      kode,
      label: pekerjaan === null ? aturan.label(asal) : `${aturan.label(asal)} · ${NAMA_JALUR[pekerjaan.jalur]}`,
      pekerjaanId: pekerjaan?.id ?? null,
      butuhAlasan: aturan.butuhAlasan,
      boleh: alasan === null,
      alasanTidakBoleh: alasan,
    });
  };
  for (const kode of DAFTAR_KODE) {
    if (ATURAN_TINDAKAN[kode].tingkatPesanan) tambah(kode, k.status, null);
    else if (!gabungan) tambah(kode, k.pekerjaan[0].status, null);
    else for (const p of k.pekerjaan) tambah(kode, p.status, p);
  }
  return hasil;
}
