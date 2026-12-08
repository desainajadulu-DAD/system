import { bacaRupiah, ribuan, teksRupiah } from "@/komponen/format-rupiah";
import { nilaiSesuaiJenis, type JenisPengaturan } from "@/kontrak/pengaturan/kontrak";

/**
 * Tampilan dan pembacaan nilai pengaturan per jenis (F-015). Persentase disimpan dalam basis poin
 * (5000 = 50%) agar tetap bilangan bulat, tetapi Owner mengetik dan membacanya dalam persen.
 */

const SATUAN: Partial<Record<JenisPengaturan, string>> = { hari: "hari", kali: "kali", meter: "m" };

/** Basis poin menjadi teks persen Indonesia: 1250 → `12,5`. */
function persen(bp: number): string {
  return (bp / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export function tampilNilai(jenis: JenisPengaturan, nilai: number | string | null): string {
  if (nilai === null) return "Belum diisi";
  if (typeof nilai === "string") return nilai;
  if (jenis === "persen_bp") return `${persen(nilai)}%`;
  if (jenis === "rupiah") return teksRupiah(nilai);
  return `${ribuan(nilai)} ${SATUAN[jenis] ?? ""}`.trim();
}

/** Isi awal kolom formulir dari nilai tersimpan. */
export function masukanDariNilai(jenis: JenisPengaturan, nilai: number | string | null): string {
  if (nilai === null) return "";
  if (typeof nilai === "string") return nilai;
  return jenis === "persen_bp" ? persen(nilai).replace(/\./g, "") : String(nilai);
}

export type HasilBaca = { ok: true; nilai: number | string } | { ok: false; pesan: string };

const PESAN_JENIS: Record<JenisPengaturan, string> = {
  persen_bp: "Isi persen 0 sampai 100, paling banyak dua angka di belakang koma.",
  rupiah: "Isi rupiah tanpa koma, misalnya 35.000.",
  hari: "Isi jumlah hari dengan angka bulat.",
  kali: "Isi jumlah dengan angka bulat.",
  meter: "Isi jarak dalam meter, angka bulat paling kecil 1.",
  teks: "Isi teks, paling banyak 1000 huruf.",
};

function bacaAngka(jenis: JenisPengaturan, masukan: string): number | null {
  const bersih = masukan.trim();
  if (jenis === "rupiah") {
    const hasil = bacaRupiah(bersih);
    return hasil.diterima ? hasil.nilai : null;
  }
  if (jenis === "persen_bp") {
    if (!/^\d{1,3}(?:,\d{1,2})?$/.test(bersih)) return null;
    return Math.round(Number(bersih.replace(",", ".")) * 100);
  }
  return /^\d+$/.test(bersih.replace(/\./g, "")) ? Number(bersih.replace(/\./g, "")) : null;
}

/** Baca ketikan Owner menjadi nilai tersimpan, lalu periksa dengan aturan jenis di kontrak. */
export function bacaMasukanNilai(jenis: JenisPengaturan, masukan: string): HasilBaca {
  const nilai = jenis === "teks" ? masukan.trim() : bacaAngka(jenis, masukan);
  if (nilai === null || nilai === "" || !nilaiSesuaiJenis(jenis, nilai)) return { ok: false, pesan: PESAN_JENIS[jenis] };
  return { ok: true, nilai };
}
