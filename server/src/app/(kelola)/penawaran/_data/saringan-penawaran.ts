import type { KueriDaftarPenawaran } from "@/kontrak/penawaran/kontrak";
import { adalahStatusPenawaran, type StatusPenawaran } from "./label-penawaran";

/**
 * Saringan tabel penawaran yang disimpan di URL (WEB-02, WEB-03). URL satu-satunya sumber keadaan, jadi tombol
 * kembali dan muat ulang memulihkan saringan, kata cari, dan halaman (kursor).
 */
export interface SaringanPenawaran {
  status: StatusPenawaran | null;
  jalur: "CETAK" | "PROYEK" | null;
  cari: string;
  /** Kursor halaman dari server; `null` untuk halaman pertama. */
  kursor: string | null;
}

export type ParameterUrl = Record<string, string | string[] | undefined>;

const POLA_KURSOR = /^[\w-]{1,200}$/;

function ambil(parameter: ParameterUrl, kunci: string): string | undefined {
  const nilai = parameter[kunci];
  return Array.isArray(nilai) ? nilai[0] : nilai;
}

/** Membaca saringan dari parameter URL. Nilai yang tidak dikenal diganti nilai bawaan, bukan galat. */
export function bacaSaringan(parameter: ParameterUrl): SaringanPenawaran {
  const status = ambil(parameter, "status") ?? "";
  const jalur = ambil(parameter, "jalur");
  const kursor = ambil(parameter, "kursor") ?? "";
  return {
    status: adalahStatusPenawaran(status) ? status : null,
    jalur: jalur === "CETAK" || jalur === "PROYEK" ? jalur : null,
    cari: (ambil(parameter, "cari") ?? "").trim().slice(0, 100),
    kursor: POLA_KURSOR.test(kursor) ? kursor : null,
  };
}

/** Menulis saringan menjadi `?kunci=nilai`, hanya nilai yang berbeda dari bawaan, dengan urutan tetap. */
export function tulisQuery(saringan: SaringanPenawaran): string {
  const query = new URLSearchParams();
  if (saringan.status !== null) query.set("status", saringan.status);
  if (saringan.jalur !== null) query.set("jalur", saringan.jalur);
  if (saringan.cari !== "") query.set("cari", saringan.cari);
  if (saringan.kursor !== null) query.set("kursor", saringan.kursor);
  const teks = query.toString();
  return teks === "" ? "" : `?${teks}`;
}

/** Selain pindah halaman, perubahan apa pun kembali ke halaman pertama. */
export function ubahSaringan(saringan: SaringanPenawaran, perubahan: Partial<SaringanPenawaran>): SaringanPenawaran {
  const pindahHalamanSaja = Object.keys(perubahan).every((kunci) => kunci === "kursor");
  return { ...saringan, ...perubahan, kursor: pindahHalamanSaja ? (perubahan.kursor ?? null) : null };
}

export const adaSaringan = (saringan: SaringanPenawaran): boolean => tulisQuery({ ...saringan, kursor: null }) !== "";

/** Kueri kontrak `daftarPenawaran` dari saringan layar. */
export function keKueri(saringan: SaringanPenawaran): KueriDaftarPenawaran {
  return {
    ...(saringan.status === null ? {} : { status: saringan.status }),
    ...(saringan.jalur === null ? {} : { jalur: saringan.jalur }),
    ...(saringan.cari === "" ? {} : { cari: saringan.cari }),
    ...(saringan.kursor === null ? {} : { kursor: saringan.kursor }),
  };
}
