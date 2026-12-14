import type { JenisPengaturan, KunciPengaturan } from "@/kontrak/pengaturan/kontrak";

/**
 * Jenis nilai setiap kunci pengaturan, urut seperti tampilan (TASK-015). Sama dengan kolom `jenis` di tabel
 * `pengaturan` (dijaga tes integrasi). Dipakai agar pemanggil `ambilPengaturan` mendapat tipe yang tepat:
 * angka untuk basis poin, rupiah, hari, kali, dan meter; teks untuk `teks`.
 */
export const JENIS_PER_KUNCI = {
  dp_persen: "persen_bp",
  rekening_resmi: "teks",
  batas_persetujuan_owner: "rupiah",
  tindak_lanjut_penawaran: "hari",
  revisi_gratis_printshop: "kali",
  revisi_gratis_desain_3d: "kali",
  lokasi_absensi: "teks",
  radius_absensi: "meter",
  jam_kerja: "teks",
  kanal_alamat: "teks",
  kanal_whatsapp: "teks",
  kanal_google_maps: "teks",
  kanal_media_sosial: "teks",
} as const satisfies Record<KunciPengaturan, JenisPengaturan>;

/** Tipe nilai pengaturan menurut kuncinya. */
export type NilaiPengaturan<K extends KunciPengaturan> = (typeof JENIS_PER_KUNCI)[K] extends "teks" ? string : number;

/** Nilai mentah dari basis data: BIGINT dibaca driver `pg` sebagai teks. */
export function nilaiDariDb(angka: string | null, teks: string | null): number | string | null {
  if (teks !== null) return teks;
  if (angka === null) return null;
  const nilai = Number(angka);
  if (!Number.isSafeInteger(nilai)) {
    throw new Error(`Nilai pengaturan ${angka} di luar jangkauan bilangan bulat aman.`);
  }
  return nilai;
}

/** Pisahkan nilai ke kolom `*_angka` atau `*_teks` menurut jenisnya. */
export function nilaiKeDb(jenis: JenisPengaturan, nilai: number | string | null): { angka: number | null; teks: string | null } {
  if (nilai === null) return { angka: null, teks: null };
  return jenis === "teks" ? { angka: null, teks: String(nilai) } : { angka: Number(nilai), teks: null };
}

/** Pesan galat bila nilai baru tidak sesuai jenis pengaturan; selalu menyebut nama pengaturannya. */
export function pesanNilaiSalah(label: string, jenis: JenisPengaturan): string {
  switch (jenis) {
    case "persen_bp":
      return `${label} harus antara 0% dan 100%.`;
    case "rupiah":
      return `${label} harus berupa rupiah bulat dan tidak negatif.`;
    case "hari":
      return `${label} harus berupa jumlah hari bulat dan tidak negatif.`;
    case "kali":
      return `${label} harus berupa bilangan bulat dan tidak negatif.`;
    case "meter":
      return `${label} harus berupa jarak dalam meter, bilangan bulat paling kecil 1.`;
    case "teks":
      return `${label} harus berupa teks 1 sampai 1000 huruf.`;
  }
}
