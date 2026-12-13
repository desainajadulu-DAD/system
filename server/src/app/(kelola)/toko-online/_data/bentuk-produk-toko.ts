import type { OpsiProdukToko } from "@/kontrak/toko-pengaturan/kontrak";

/**
 * Bantuan formulir isi produk toko (TASK-134). Staf menulis nama opsi dan pilihan satu per baris; kode
 * dibuat dari nama dan kode lama dipakai ulang bila namanya sama, agar harga tambahan dari Owner tidak hilang.
 */

/** Opsi dalam bentuk isian formulir. */
export interface IsianOpsi {
  kunci: string;
  nama: string;
  wajib: boolean;
  /** Satu pilihan per baris. */
  pilihan: string;
}

export interface OpsiPermintaan {
  kode: string;
  nama: string;
  wajib: boolean;
  pilihan: { kode: string; nama: string }[];
}

/** Kode dari nama: huruf besar, angka, garis bawah; diawali huruf; maksimal 30 karakter. */
export function kodeDariNama(nama: string): string {
  const dasar = nama
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^[^A-Z]+/, "")
    .replace(/_+$/, "")
    .slice(0, 26);
  return dasar === "" ? "OPSI" : dasar;
}

function kodeUnik(dasar: string, terpakai: Set<string>): string {
  let kode = dasar;
  for (let i = 2; terpakai.has(kode); i += 1) kode = `${dasar}_${String(i)}`;
  terpakai.add(kode);
  return kode;
}

const samaNama = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

export function isianDariOpsi(opsi: readonly OpsiProdukToko[]): IsianOpsi[] {
  return opsi.map((o) => ({
    kunci: o.kode,
    nama: o.nama,
    wajib: o.wajib,
    pilihan: o.pilihan.map((x) => x.nama).join("\n"),
  }));
}

/** Ubah isian formulir menjadi opsi permintaan; baris kosong diabaikan. */
export function opsiDariIsian(isian: readonly IsianOpsi[], lama: readonly OpsiProdukToko[]): OpsiPermintaan[] {
  const kodeOpsi = new Set<string>();
  return isian
    .filter((o) => o.nama.trim() !== "")
    .map((o) => {
      const opsiLama = lama.find((x) => x.kode === o.kunci) ?? lama.find((x) => samaNama(x.nama, o.nama));
      const kode = kodeUnik(opsiLama?.kode ?? kodeDariNama(o.nama), kodeOpsi);
      const kodePilihan = new Set<string>();
      const pilihan = o.pilihan
        .split("\n")
        .map((n) => n.trim())
        .filter((n) => n !== "")
        .map((nama) => {
          const pilihanLama = opsiLama?.pilihan.find((x) => samaNama(x.nama, nama));
          return {
            kode: kodeUnik(pilihanLama?.kode ?? kodeDariNama(nama), kodePilihan),
            nama,
          };
        });
      return { kode, nama: o.nama.trim(), wajib: o.wajib, pilihan };
    });
}

/** Teks kosong menjadi `null` (nilai "Belum diatur"). */
export function atauNull(teks: string): string | null {
  const t = teks.trim();
  return t === "" ? null : t;
}
