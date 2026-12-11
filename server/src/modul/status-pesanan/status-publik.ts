import type { StatusPublik } from "@/kontrak/status-pesanan/kontrak";
import type { StatusPesanan } from "@/komponen/status-pesanan";

/**
 * Aturan tampilan tautan status pelanggan (TASK-058; PRD TTS-01 sampai TTS-06).
 * Dua belas status internal diringkas menjadi tahap yang dimengerti pelanggan, untuk semua jalur
 * (cetak, proyek, gabungan, toko online).
 */

/** Nama status untuk pelanggan; nama internal (misalnya "QC") tidak ditampilkan apa adanya. */
export const LABEL_STATUS_PELANGGAN: Record<StatusPesanan, string> = {
  INQUIRY: "Pertanyaan diterima",
  PENAWARAN_TERKIRIM: "Penawaran dikirim",
  MENUNGGU_DP: "Menunggu pembayaran DP",
  PROSES_DESAIN: "Desain sedang dibuat",
  MENUNGGU_PERSETUJUAN_DESAIN: "Menunggu persetujuan desain Anda",
  PRODUKSI: "Sedang diproduksi",
  QC: "Pemeriksaan kualitas",
  PERBAIKAN: "Sedang diperbaiki",
  MENUNGGU_PELUNASAN: "Menunggu pelunasan",
  SIAP_DISERAHKAN: "Siap diserahkan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

type Keadaan = "selesai" | "sekarang" | "nanti";
export interface LangkahPelanggan {
  judul: string;
  keterangan: string;
  keadaan: Keadaan;
  /** Waktu pertama kali tahap ini dicapai; `null` bila belum. */
  pada: string | null;
}

const TAHAP: readonly { judul: string; keterangan: string; status: readonly StatusPesanan[] }[] = [
  { judul: "Pesanan diterima", keterangan: "Kebutuhan dan penawaran dicatat tim", status: ["INQUIRY", "PENAWARAN_TERKIRIM"] },
  { judul: "Pembayaran DP", keterangan: "Dikerjakan setelah DP terverifikasi", status: ["MENUNGGU_DP"] },
  { judul: "Desain", keterangan: "Desain dibuat dan disetujui Anda", status: ["PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN"] },
  { judul: "Produksi", keterangan: "Dikerjakan dan diperiksa kualitasnya", status: ["PRODUKSI", "QC", "PERBAIKAN", "MENUNGGU_PELUNASAN"] },
  { judul: "Siap diserahkan", keterangan: "Diambil, dikirim, atau dipasang setelah lunas", status: ["SIAP_DISERAHKAN"] },
  { judul: "Selesai", keterangan: "Pesanan sudah Anda terima", status: ["SELESAI"] },
];

/** Tahap garis waktu untuk pelanggan; tahap yang dilompati (misalnya tanpa desain) ikut selesai. */
export function langkahPelanggan(s: StatusPublik): LangkahPelanggan[] {
  const waktuPertama = (daftar: readonly StatusPesanan[]): string | null =>
    s.riwayat.find((r) => daftar.includes(r.status))?.pada ?? null;

  if (s.status === "DIBATALKAN") {
    const sebelum = s.riwayat.filter((r) => r.status !== "DIBATALKAN").at(-1)?.status;
    const posisi = TAHAP.findIndex((t) => sebelum !== undefined && t.status.includes(sebelum));
    return [
      ...TAHAP.slice(0, posisi + 1).map((t) => ({
        judul: t.judul,
        keterangan: t.keterangan,
        keadaan: "selesai" as const,
        pada: waktuPertama(t.status),
      })),
      { judul: "Dibatalkan", keterangan: "Hubungi DAD bila ada pertanyaan", keadaan: "sekarang", pada: s.riwayat.at(-1)?.pada ?? null },
    ];
  }

  const sekarang = TAHAP.findIndex((t) => t.status.includes(s.status));
  return TAHAP.map((t, i) => ({
    judul: t.judul,
    keterangan: t.keterangan,
    keadaan: s.status === "SELESAI" || i < sekarang ? "selesai" : i === sekarang ? "sekarang" : "nanti",
    pada: i <= sekarang ? waktuPertama(t.status) : null,
  }));
}

/** Bandingkan 4 angka terakhir tanpa berhenti di karakter pertama yang beda. */
export function akhiranCocok(nomorWhatsApp: string, akhiran: string): boolean {
  if (!/^\d{4}$/.test(akhiran)) return false;
  const asli = nomorWhatsApp.slice(-4);
  let beda = 0;
  for (let i = 0; i < 4; i += 1) beda |= asli.charCodeAt(i) ^ akhiran.charCodeAt(i);
  return beda === 0;
}

/** Pembatas laju sederhana per kunci (misalnya alamat IP) untuk percobaan lacak yang gagal (TTS-06). */
export class PembatasLaju {
  private readonly gagal = new Map<string, number[]>();

  constructor(
    private readonly batas: number,
    private readonly jendelaMs: number,
    private readonly sekarang: () => number = () => Date.now(),
  ) {}

  private bersihkan(kunci: string): number[] {
    const batasWaktu = this.sekarang() - this.jendelaMs;
    const sisa = (this.gagal.get(kunci) ?? []).filter((t) => t > batasWaktu);
    this.gagal.set(kunci, sisa);
    return sisa;
  }

  boleh(kunci: string): boolean {
    return this.bersihkan(kunci).length < this.batas;
  }

  catatGagal(kunci: string): void {
    this.gagal.set(kunci, [...this.bersihkan(kunci), this.sekarang()]);
  }
}
