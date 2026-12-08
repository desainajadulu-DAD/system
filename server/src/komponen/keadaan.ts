/**
 * Delapan keadaan wajib setiap komponen (`docs/desain/komponen-dan-navigasi.md` bagian 1),
 * setara `KeadaanKomponen` Android (TASK-006). Tampilannya mengikuti `sistem-desain.md` bagian 6.
 *
 * Setiap komponen menulis keadaannya ke atribut `data-keadaan` agar tes Playwright bisa memeriksanya.
 * Ditekan dan fokus biasanya muncul sendiri lewat `:active` dan `:focus-visible`; properti `pratinjau`
 * memaksa tampilan itu, hanya untuk Galeri komponen.
 */
export type KeadaanKomponen =
  | "normal"
  | "ditekan"
  | "fokus"
  | "nonaktif"
  | "memuat"
  | "galat"
  | "kosong"
  | "berhasil";

/** Keadaan interaksi yang bisa dipaksa tampil di Galeri komponen. */
export type KeadaanPratinjau = "ditekan" | "fokus";

/** Menggabungkan nama kelas CSS dan membuang yang kosong. */
export function kelas(...daftar: (string | false | null | undefined)[]): string {
  return daftar.filter(Boolean).join(" ");
}
