/**
 * Aturan penguncian gagal masuk (PRD AKS-06): lima kali kata sandi salah berturut-turut
 * mengunci akun 15 menit. Fungsi murni agar mudah diuji tanpa basis data; `sesi.ts` memanggilnya
 * di dalam transaksi yang mengunci baris akun, jadi percobaan bersamaan tetap terhitung semua.
 */

export const BATAS_GAGAL_MASUK = 5;
export const LAMA_KUNCI_MD = 15 * 60 * 1000;

export interface AkibatGagalMasuk {
  /** Nilai baru kolom `gagal_masuk_berturut`. */
  gagalBerturut: number;
  /** Nilai baru kolom `terkunci_sampai`; `null` bila belum dikunci. */
  terkunciSampai: Date | null;
}

/**
 * Hitung akibat satu kali kata sandi salah.
 * @param gagalSebelumnya nilai `gagal_masuk_berturut` sebelum percobaan ini
 * @param sekarang waktu basis data saat percobaan
 */
export function akibatGagalMasuk(gagalSebelumnya: number, sekarang: Date): AkibatGagalMasuk {
  const gagalBerturut = gagalSebelumnya + 1;
  if (gagalBerturut < BATAS_GAGAL_MASUK) return { gagalBerturut, terkunciSampai: null };
  // Saat dikunci, hitungan kembali ke nol: setelah 15 menit karyawan mendapat 5 kesempatan baru,
  // sehingga penebak tetap dibatasi 5 percobaan per 15 menit tanpa mengunci ulang karyawan yang lupa sandi.
  return { gagalBerturut: 0, terkunciSampai: new Date(sekarang.getTime() + LAMA_KUNCI_MD) };
}
