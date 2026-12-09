import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { Produk } from "@/kontrak/katalog/kontrak";
import type { StatusRiwayatHarga } from "@/kontrak/master-produk/kontrak";

/** Label dan warna status master produk untuk layar web (MST-02). */

export type StatusProduk = Produk["status"];
export type Jalur = Produk["jalur"];

export const DAFTAR_STATUS_PRODUK: readonly StatusProduk[] = ["DRAF", "PERLU_VERIFIKASI", "AKTIF", "NONAKTIF"];

export const LABEL_STATUS_PRODUK: Record<StatusProduk, string> = {
  DRAF: "Draf",
  PERLU_VERIFIKASI: "Perlu verifikasi",
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
};

export const WARNA_STATUS_PRODUK: Record<StatusProduk, KelompokWarnaStatus> = {
  // Abu-abu untuk nonaktif, sama dengan akun nonaktif di layar Pengguna.
  DRAF: "dikerjakan",
  PERLU_VERIFIKASI: "menunggu",
  AKTIF: "selesai",
  NONAKTIF: "draf",
};

export const LABEL_JALUR: Record<Jalur, string> = { CETAK: "Cetak", PROYEK: "Proyek" };

export const LABEL_STATUS_RIWAYAT: Record<StatusRiwayatHarga, string> = {
  MENUNGGU: "Menunggu persetujuan",
  BERLAKU: "Berlaku",
  DITOLAK: "Ditolak",
};

export const WARNA_STATUS_RIWAYAT: Record<StatusRiwayatHarga, KelompokWarnaStatus> = {
  MENUNGGU: "menunggu",
  BERLAKU: "selesai",
  DITOLAK: "bermasalah",
};

export function adalahStatusProduk(nilai: unknown): nilai is StatusProduk {
  return typeof nilai === "string" && (DAFTAR_STATUS_PRODUK as readonly string[]).includes(nilai);
}

export function adalahJalur(nilai: unknown): nilai is Jalur {
  return nilai === "CETAK" || nilai === "PROYEK";
}
