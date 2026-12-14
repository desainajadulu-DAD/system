import { teksRupiah } from "@/komponen/format-rupiah";
import type { PenjualanMetode, SesiLaporan } from "@/kontrak/laporan-kasir/kontrak";

/** Label tampilan laporan harian kasir (TASK-119). Logika murni agar bisa dites tanpa layar. */

export const LABEL_STATUS_SESI: Record<SesiLaporan["status"], string> = {
  DIBUKA: "Masih dibuka",
  DITUTUP: "Belum diverifikasi",
  TERVERIFIKASI: "Terverifikasi",
};

export const LABEL_METODE: Record<PenjualanMetode["metode"], string> = {
  TUNAI: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "Transfer bank",
};

/** Selisih tutup kasir dalam kata: tanda minus mudah terlewat saat membaca cepat. */
export function teksSelisih(selisihRp: number): string {
  if (selisihRp === 0) return "Cocok";
  return `${selisihRp < 0 ? "Kurang" : "Lebih"} ${teksRupiah(Math.abs(selisihRp))}`;
}

/** Porsi tiap metode dalam persen bulat untuk bilah komposisi; jumlahnya selalu 100 bila ada penjualan. */
export function porsiMetode(perMetode: readonly PenjualanMetode[]): { metode: PenjualanMetode["metode"]; persen: number }[] {
  const total = perMetode.reduce((t, m) => t + m.totalRp, 0);
  if (total === 0) return perMetode.map((m) => ({ metode: m.metode, persen: 0 }));
  const kasar = perMetode.map((m) => ({ metode: m.metode, persen: Math.floor((m.totalRp * 100) / total), sisa: (m.totalRp * 100) % total }));
  let kurang = 100 - kasar.reduce((t, m) => t + m.persen, 0);
  // Sisa pembulatan diberikan ke metode dengan pecahan terbesar (metode largest remainder).
  for (const m of [...kasar].sort((a, b) => b.sisa - a.sisa)) {
    if (kurang <= 0) break;
    m.persen += 1;
    kurang -= 1;
  }
  return kasar.map(({ metode, persen }) => ({ metode, persen }));
}

/** Ringkasan void satu sesi untuk sel tabel. */
export function teksVoid(v: SesiLaporan["void"]): string {
  const bagian = [
    v.disetujui > 0 ? `${String(v.disetujui)} dibatalkan` : null,
    v.ditolak > 0 ? `${String(v.ditolak)} ditolak` : null,
    v.menunggu > 0 ? `${String(v.menunggu)} menunggu` : null,
    v.kedaluwarsa > 0 ? `${String(v.kedaluwarsa)} kedaluwarsa` : null,
  ].filter((b) => b !== null);
  return bagian.length === 0 ? "Tidak ada" : bagian.join(", ");
}
