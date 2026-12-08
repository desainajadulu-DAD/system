/**
 * Format dan pembacaan rupiah, setara `FormatRupiah` Android (TASK-006).
 * Uang selalu bilangan bulat rupiah (CLAUDE.md bagian 6), tidak pernah pecahan.
 */

/** Batas digit masukan: 999 triliun, masih di bawah `Number.MAX_SAFE_INTEGER` sehingga tetap bilangan bulat tepat. */
export const DIGIT_MAKSIMAL_RUPIAH = 15;

/** Hasil membaca ketikan atau tempelan; `nilai: null` berarti kolom dikosongkan. */
export type MasukanRupiah = { diterima: true; nilai: number | null } | { diterima: false };

const POLA_DIGIT = /^\d+$/;
const POLA_PEMISAH = /[\s.]/g;
const POLA_AWALAN = /^rp/i;

/** `1250000` menjadi `1.250.000`. */
export function ribuan(nilai: number): string {
  const tanda = nilai < 0 ? "-" : "";
  const angka = String(Math.abs(nilai));
  return tanda + angka.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** `1250000` menjadi `Rp 1.250.000`. */
export function teksRupiah(nilai: number): string {
  return `Rp ${ribuan(nilai)}`;
}

/**
 * Membaca ketikan atau tempelan. Awalan `Rp`, spasi, dan titik ribuan dibuang.
 * Koma (pecahan), huruf, tanda minus, atau lebih dari {@link DIGIT_MAKSIMAL_RUPIAH} digit ditolak.
 */
export function bacaRupiah(masukan: string): MasukanRupiah {
  const bersih = masukan.trim().replace(POLA_AWALAN, "").replace(POLA_PEMISAH, "");
  if (bersih === "") return { diterima: true, nilai: null };
  if (!POLA_DIGIT.test(bersih)) return { diterima: false };
  const angka = bersih.replace(/^0+(?=\d)/, "");
  if (angka.length > DIGIT_MAKSIMAL_RUPIAH) return { diterima: false };
  return { diterima: true, nilai: Number(angka) };
}
