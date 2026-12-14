import { adalahStatusPesanan, type StatusPesanan } from "@/komponen/status-pesanan";
import type { KueriDaftarPesanan } from "@/kontrak/pesanan/kontrak";

/**
 * Saringan tabel pesanan yang disimpan di URL (WEB-02, WEB-03; saringan PSN-09).
 * URL adalah satu-satunya sumber keadaan, sehingga tombol kembali dan muat ulang browser
 * memulihkan saringan, kata cari, dan halaman (kursor) tanpa penyimpanan tambahan.
 */
export type JalurSaring = "CETAK" | "PROYEK" | "GABUNGAN";
export type TenggatSaring = "HARI_INI" | "TUJUH_HARI";

export interface SaringanPesanan {
  status: StatusPesanan | null;
  jalur: JalurSaring | null;
  /** Id staf, atau `SAYA`. */
  penanggungJawab: string | null;
  tenggat: TenggatSaring | null;
  terlambat: boolean;
  cari: string;
  /** Kursor halaman dari server; `null` untuk halaman pertama. */
  kursor: string | null;
}

export type ParameterUrl = Record<string, string | string[] | undefined>;

export const SARINGAN_BAWAAN: SaringanPesanan = {
  status: null,
  jalur: null,
  penanggungJawab: null,
  tenggat: null,
  terlambat: false,
  cari: "",
  kursor: null,
};

const PANJANG_CARI_MAKSIMAL = 100;
const POLA_PENANGGUNG_JAWAB = /^[\w-]{1,64}$/;
const POLA_KURSOR = /^[\w-]{1,200}$/;

function ambil(parameter: ParameterUrl, kunci: string): string | undefined {
  const nilai = parameter[kunci];
  return Array.isArray(nilai) ? nilai[0] : nilai;
}

/** Membaca saringan dari parameter URL. Nilai yang tidak dikenal diganti nilai bawaan, bukan galat. */
export function bacaSaringan(parameter: ParameterUrl): SaringanPesanan {
  const status = ambil(parameter, "status") ?? "";
  const jalur = ambil(parameter, "jalur");
  const pj = ambil(parameter, "pj") ?? "";
  const tenggat = ambil(parameter, "tenggat");
  const kursor = ambil(parameter, "kursor") ?? "";
  return {
    status: adalahStatusPesanan(status) ? status : null,
    jalur: jalur === "CETAK" || jalur === "PROYEK" || jalur === "GABUNGAN" ? jalur : null,
    penanggungJawab: POLA_PENANGGUNG_JAWAB.test(pj) ? pj : null,
    tenggat: tenggat === "HARI_INI" || tenggat === "TUJUH_HARI" ? tenggat : null,
    terlambat: ambil(parameter, "terlambat") === "ya",
    cari: (ambil(parameter, "cari") ?? "").trim().slice(0, PANJANG_CARI_MAKSIMAL),
    kursor: POLA_KURSOR.test(kursor) ? kursor : null,
  };
}

/** Menulis saringan menjadi `?kunci=nilai`, hanya nilai yang berbeda dari bawaan, dengan urutan tetap. */
export function tulisQuery(saringan: SaringanPesanan): string {
  const query = new URLSearchParams();
  if (saringan.status !== null) query.set("status", saringan.status);
  if (saringan.jalur !== null) query.set("jalur", saringan.jalur);
  if (saringan.penanggungJawab !== null) query.set("pj", saringan.penanggungJawab);
  if (saringan.tenggat !== null) query.set("tenggat", saringan.tenggat);
  if (saringan.terlambat) query.set("terlambat", "ya");
  if (saringan.cari !== "") query.set("cari", saringan.cari);
  if (saringan.kursor !== null) query.set("kursor", saringan.kursor);
  const teks = query.toString();
  return teks === "" ? "" : `?${teks}`;
}

/** Mengubah sebagian saringan. Selain pindah halaman, perubahan apa pun kembali ke halaman pertama. */
export function ubahSaringan(saringan: SaringanPesanan, perubahan: Partial<SaringanPesanan>): SaringanPesanan {
  const pindahHalamanSaja = Object.keys(perubahan).every((kunci) => kunci === "kursor");
  return { ...saringan, ...perubahan, kursor: pindahHalamanSaja ? (perubahan.kursor ?? null) : null };
}

/** `true` bila ada saringan selain halaman. */
export function adaSaringan(saringan: SaringanPesanan): boolean {
  return tulisQuery({ ...saringan, kursor: null }) !== "";
}

/** Kueri kontrak `daftarPesanan` dari saringan layar. */
export function keKueri(saringan: SaringanPesanan): KueriDaftarPesanan {
  return {
    ...(saringan.status === null ? {} : { status: saringan.status }),
    ...(saringan.jalur === null ? {} : { jalur: saringan.jalur }),
    ...(saringan.penanggungJawab === null ? {} : { penanggungJawab: saringan.penanggungJawab }),
    ...(saringan.tenggat === null ? {} : { tenggat: saringan.tenggat }),
    ...(saringan.terlambat ? { terlambat: "ya" as const } : {}),
    ...(saringan.cari === "" ? {} : { cari: saringan.cari }),
    ...(saringan.kursor === null ? {} : { kursor: saringan.kursor }),
  };
}
