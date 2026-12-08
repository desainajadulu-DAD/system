import { adalahStatusPesanan, type StatusPesanan } from "@/komponen/status-pesanan";
import type { JalurPesanan, PesananContoh } from "./pesanan-contoh";

/**
 * Saringan tabel pesanan yang disimpan di URL (WEB-02, WEB-03).
 * URL adalah satu-satunya sumber keadaan, sehingga tombol kembali dan muat ulang browser
 * memulihkan saringan, kata cari, urutan, dan halaman tanpa penyimpanan tambahan.
 */
export type KolomUrut = "tenggat" | "nomor" | "pelanggan";
export type ArahUrut = "naik" | "turun";

export interface SaringanPesanan {
  status: StatusPesanan | null;
  jalur: JalurPesanan | null;
  cari: string;
  urut: KolomUrut;
  arah: ArahUrut;
  halaman: number;
}

export type ParameterUrl = Record<string, string | string[] | undefined>;

export const SARINGAN_BAWAAN: SaringanPesanan = {
  status: null,
  jalur: null,
  cari: "",
  urut: "tenggat",
  arah: "naik",
  halaman: 1,
};

export const UKURAN_HALAMAN = 10;
const PANJANG_CARI_MAKSIMAL = 100;
const KOLOM_URUT: readonly KolomUrut[] = ["tenggat", "nomor", "pelanggan"];
const POLA_HALAMAN = /^[1-9]\d{0,5}$/;

function ambil(parameter: ParameterUrl, kunci: string): string | undefined {
  const nilai = parameter[kunci];
  return Array.isArray(nilai) ? nilai[0] : nilai;
}

/** Membaca saringan dari parameter URL. Nilai yang tidak dikenal diganti nilai bawaan, bukan galat. */
export function bacaSaringan(parameter: ParameterUrl): SaringanPesanan {
  const status = ambil(parameter, "status") ?? "";
  const jalur = ambil(parameter, "jalur");
  const urut = ambil(parameter, "urut") ?? "";
  const halaman = ambil(parameter, "halaman") ?? "";
  return {
    status: adalahStatusPesanan(status) ? status : null,
    jalur: jalur === "CETAK" || jalur === "PROYEK" ? jalur : null,
    cari: (ambil(parameter, "cari") ?? "").trim().slice(0, PANJANG_CARI_MAKSIMAL),
    urut: (KOLOM_URUT as readonly string[]).includes(urut) ? (urut as KolomUrut) : SARINGAN_BAWAAN.urut,
    arah: ambil(parameter, "arah") === "turun" ? "turun" : "naik",
    halaman: POLA_HALAMAN.test(halaman) ? Number(halaman) : 1,
  };
}

/** Menulis saringan menjadi `?kunci=nilai`, hanya nilai yang berbeda dari bawaan, dengan urutan tetap. */
export function tulisQuery(saringan: SaringanPesanan): string {
  const query = new URLSearchParams();
  if (saringan.status !== null) query.set("status", saringan.status);
  if (saringan.jalur !== null) query.set("jalur", saringan.jalur);
  if (saringan.cari !== "") query.set("cari", saringan.cari);
  if (saringan.urut !== SARINGAN_BAWAAN.urut) query.set("urut", saringan.urut);
  if (saringan.arah !== SARINGAN_BAWAAN.arah) query.set("arah", saringan.arah);
  if (saringan.halaman !== 1) query.set("halaman", String(saringan.halaman));
  const teks = query.toString();
  return teks === "" ? "" : `?${teks}`;
}

/** Mengubah sebagian saringan. Selain pindah halaman, perubahan apa pun kembali ke halaman 1. */
export function ubahSaringan(saringan: SaringanPesanan, perubahan: Partial<SaringanPesanan>): SaringanPesanan {
  const pindahHalamanSaja = Object.keys(perubahan).every((kunci) => kunci === "halaman");
  return { ...saringan, ...perubahan, halaman: pindahHalamanSaja ? (perubahan.halaman ?? saringan.halaman) : 1 };
}

export interface HasilSaringan {
  baris: PesananContoh[];
  total: number;
  /** Halaman setelah dijepit ke jangkauan yang ada. */
  halaman: number;
  jumlahHalaman: number;
}

const pembanding = new Intl.Collator("id", { sensitivity: "base", numeric: true });

/** Menyaring, mengurutkan, dan membagi halaman tanpa mengubah data asal. */
export function terapkanSaringan(
  data: readonly PesananContoh[],
  saringan: SaringanPesanan,
  ukuranHalaman: number = UKURAN_HALAMAN,
): HasilSaringan {
  const cari = saringan.cari.toLocaleLowerCase("id");
  const tersaring = data.filter(
    (p) =>
      (saringan.status === null || p.status === saringan.status) &&
      (saringan.jalur === null || p.jalur === saringan.jalur) &&
      (cari === "" ||
        p.nomor.toLocaleLowerCase("id").includes(cari) ||
        p.pelanggan.toLocaleLowerCase("id").includes(cari)),
  );
  const arah = saringan.arah === "naik" ? 1 : -1;
  const kolom = saringan.urut;
  // Urutan kedua memakai nomor agar baris dengan nilai sama tetap stabil di setiap muat ulang.
  const terurut = tersaring.toSorted(
    (a, b) => arah * (pembanding.compare(a[kolom], b[kolom]) || pembanding.compare(a.nomor, b.nomor)),
  );
  const jumlahHalaman = Math.max(1, Math.ceil(terurut.length / ukuranHalaman));
  const halaman = Math.min(saringan.halaman, jumlahHalaman);
  const mulai = (halaman - 1) * ukuranHalaman;
  return { baris: terurut.slice(mulai, mulai + ukuranHalaman), total: terurut.length, halaman, jumlahHalaman };
}
