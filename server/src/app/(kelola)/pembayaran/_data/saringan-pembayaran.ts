import { DAFTAR_METODE_BAYAR, DAFTAR_STATUS_PEMBAYARAN } from "@/kontrak/pembayaran/kontrak";
import type { z } from "zod";
import type { skemaKueriDaftarPembayaran } from "@/kontrak/pembayaran/kontrak";

/**
 * Saringan tabel pembayaran yang disimpan di URL (WEB-02, WEB-03). URL satu-satunya sumber keadaan, jadi tombol
 * kembali dan muat ulang browser memulihkan saringan, kata cari, dan halaman (kursor).
 * Bawaan: antrean "Menunggu verifikasi", sama dengan bawaan endpoint `daftarPembayaran`.
 */
export type StatusSaring = (typeof DAFTAR_STATUS_PEMBAYARAN)[number];
export type MetodeSaring = (typeof DAFTAR_METODE_BAYAR)[number];
export type KueriDaftarPembayaran = z.input<typeof skemaKueriDaftarPembayaran>;

export interface SaringanPembayaran {
  status: StatusSaring;
  metode: MetodeSaring | null;
  cari: string;
  /** Kursor halaman dari server; `null` untuk halaman pertama. */
  kursor: string | null;
}

export type ParameterUrl = Record<string, string | string[] | undefined>;

export const SARINGAN_BAWAAN: SaringanPembayaran = { status: "MENUNGGU_VERIFIKASI", metode: null, cari: "", kursor: null };

const PANJANG_CARI_MAKSIMAL = 100;
const POLA_KURSOR = /^[\w-]{1,200}$/;

function ambil(parameter: ParameterUrl, kunci: string): string | undefined {
  const nilai = parameter[kunci];
  return Array.isArray(nilai) ? nilai[0] : nilai;
}

function adalahStatus(nilai: string | undefined): nilai is StatusSaring {
  return (DAFTAR_STATUS_PEMBAYARAN as readonly string[]).includes(nilai ?? "");
}

function adalahMetode(nilai: string | undefined): nilai is MetodeSaring {
  return (DAFTAR_METODE_BAYAR as readonly string[]).includes(nilai ?? "");
}

/** Membaca saringan dari parameter URL. Nilai yang tidak dikenal diganti nilai bawaan, bukan galat. */
export function bacaSaringan(parameter: ParameterUrl): SaringanPembayaran {
  const status = ambil(parameter, "status");
  const metode = ambil(parameter, "metode");
  const kursor = ambil(parameter, "kursor") ?? "";
  return {
    status: adalahStatus(status) ? status : SARINGAN_BAWAAN.status,
    metode: adalahMetode(metode) ? metode : null,
    cari: (ambil(parameter, "cari") ?? "").trim().slice(0, PANJANG_CARI_MAKSIMAL),
    kursor: POLA_KURSOR.test(kursor) ? kursor : null,
  };
}

/** Menulis saringan menjadi `?kunci=nilai`, hanya nilai yang berbeda dari bawaan, dengan urutan tetap. */
export function tulisQuery(saringan: SaringanPembayaran): string {
  const query = new URLSearchParams();
  if (saringan.status !== SARINGAN_BAWAAN.status) query.set("status", saringan.status);
  if (saringan.metode !== null) query.set("metode", saringan.metode);
  if (saringan.cari !== "") query.set("cari", saringan.cari);
  if (saringan.kursor !== null) query.set("kursor", saringan.kursor);
  const teks = query.toString();
  return teks === "" ? "" : `?${teks}`;
}

/** Mengubah sebagian saringan. Selain pindah halaman, perubahan apa pun kembali ke halaman pertama. */
export function ubahSaringan(saringan: SaringanPembayaran, perubahan: Partial<SaringanPembayaran>): SaringanPembayaran {
  const pindahHalamanSaja = Object.keys(perubahan).every((kunci) => kunci === "kursor");
  return { ...saringan, ...perubahan, kursor: pindahHalamanSaja ? (perubahan.kursor ?? null) : null };
}

/** `true` bila ada saringan selain halaman dan status bawaan. */
export function adaSaringan(saringan: SaringanPembayaran): boolean {
  return tulisQuery({ ...saringan, kursor: null }) !== "";
}

/** Kueri kontrak `daftarPembayaran` dari saringan layar. Status selalu dikirim agar jelas di log server. */
export function keKueri(saringan: SaringanPembayaran): KueriDaftarPembayaran {
  return {
    status: saringan.status,
    ...(saringan.metode === null ? {} : { metode: saringan.metode }),
    ...(saringan.cari === "" ? {} : { cari: saringan.cari }),
    ...(saringan.kursor === null ? {} : { kursor: saringan.kursor }),
  };
}
