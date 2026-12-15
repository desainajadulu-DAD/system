import { ribuan } from "@/komponen/format-rupiah";
import { labelStatus, type StatusPesanan } from "@/komponen/status-pesanan";
import type { LangkahPembatalan, RingkasanPembatalan, StatusPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import { TINDAKAN_SAH } from "@/kontrak/pesanan/kontrak";

/**
 * Aturan murni pembatalan pesanan (TASK-043a; PSN-07; U13; keputusan N65), dipakai server dan sumber data contoh web.
 *
 * - Pembatalan hanya dari status asal tindakan `AJUKAN_PEMBATALAN` (PRD 5.2: sampai tahap produksi). Pesanan gabungan
 *   ikut ditolak bila salah satu pekerjaan aktifnya sudah lewat produksi, karena semua pekerjaan ikut dibatalkan.
 * - Selama masih ada bukti bayar yang menunggu verifikasi, pembatalan ditahan agar ringkasan dana yang dilihat Owner
 *   tidak berubah sesudah disetujui.
 * - DP tidak dikembalikan (keputusan G2); dana di atas syarat DP ditampilkan terpisah sebagai bahan pengajuan refund.
 */

type JalurPekerjaan = "CETAK" | "PROYEK";
interface PekerjaanRingkas {
  jalur: JalurPekerjaan;
  status: StatusPesanan;
}

const NAMA_JALUR: Record<JalurPekerjaan, string> = { CETAK: "Cetak", PROYEK: "Proyek" };
const STATUS_BOLEH_BATAL: readonly StatusPesanan[] = TINDAKAN_SAH.AJUKAN_PEMBATALAN;

export function hitungRingkasanPembatalan(d: {
  pekerjaan: readonly PekerjaanRingkas[];
  totalRp: number;
  dpSyaratRp: number;
  terverifikasiRp: number;
  menungguVerifikasiRp: number;
}): RingkasanPembatalan {
  return {
    pekerjaan: d.pekerjaan.map((p) => ({ jalur: p.jalur, status: p.status })),
    totalRp: d.totalRp,
    dpSyaratRp: d.dpSyaratRp,
    terverifikasiRp: d.terverifikasiRp,
    menungguVerifikasiRp: d.menungguVerifikasiRp,
    dpTidakDikembalikanRp: Math.min(d.terverifikasiRp, d.dpSyaratRp),
    kelebihanDpRp: Math.max(0, d.terverifikasiRp - d.dpSyaratRp),
  };
}

/** Alasan pembatalan belum bisa diajukan atau dijalankan, atau `null`. Pesanan yang sudah dibatalkan diurus pemanggil. */
export function alasanTidakBolehBatal(
  status: StatusPesanan,
  pekerjaan: readonly PekerjaanRingkas[],
  menungguVerifikasiRp: number,
): string | null {
  if (!STATUS_BOLEH_BATAL.includes(status)) {
    return `Pesanan berstatus ${labelStatus(status)} tidak bisa dibatalkan. Pembatalan hanya bisa sampai tahap produksi.`;
  }
  const lewat = pekerjaan.find((p) => p.status !== "DIBATALKAN" && !STATUS_BOLEH_BATAL.includes(p.status));
  if (lewat !== undefined) {
    return `Pekerjaan ${NAMA_JALUR[lewat.jalur]} sudah di tahap ${labelStatus(lewat.status)}. Pembatalan hanya bisa sampai tahap produksi.`;
  }
  if (menungguVerifikasiRp > 0) {
    return `Masih ada pembayaran Rp ${ribuan(menungguVerifikasiRp)} yang menunggu verifikasi. Verifikasi atau tolak dulu agar ringkasan dana benar.`;
  }
  return null;
}

/** Status pengajuan dari persetujuannya dan dari tanda sudah dijalankan. */
export function statusPembatalan(dijalankan: boolean, persetujuan: "MENUNGGU" | "DISETUJUI" | "DITOLAK" | null): StatusPembatalan {
  if (dijalankan) return "SELESAI";
  if (persetujuan === "MENUNGGU") return "MENUNGGU_PERSETUJUAN";
  if (persetujuan === "DITOLAK") return "DITOLAK";
  return "DISETUJUI";
}

/** Langkah berikutnya untuk layar dari status pesanan, status pengajuan terakhir, dan syarat pembatalan. */
export function tentukanLangkah(
  statusPesanan: StatusPesanan,
  terakhir: StatusPembatalan | null,
  alasanTidakBoleh: string | null,
): { langkah: LangkahPembatalan; alasanTidakBoleh: string | null } {
  if (statusPesanan === "DIBATALKAN") return { langkah: "SUDAH_DIBATALKAN", alasanTidakBoleh: null };
  if (terakhir === "MENUNGGU_PERSETUJUAN") return { langkah: "MENUNGGU_PERSETUJUAN", alasanTidakBoleh: null };
  if (alasanTidakBoleh !== null) return { langkah: "TIDAK_BOLEH", alasanTidakBoleh };
  return { langkah: terakhir === "DISETUJUI" ? "JALANKAN" : "AJUKAN", alasanTidakBoleh: null };
}
