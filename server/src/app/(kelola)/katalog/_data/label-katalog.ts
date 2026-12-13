import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { KeadaanHarga, StatusProduk, StatusUsulan, Varian } from "@/kontrak/master/kontrak";

/** Label dan warna layar katalog (TASK-023). Nilai kosong selalu tampil "Belum diatur", tidak pernah ditebak. */

export const BELUM_DIATUR = "Belum diatur";

export const WARNA_STATUS_PRODUK: Record<StatusProduk, KelompokWarnaStatus> = {
  DRAF: "draf",
  PERLU_VERIFIKASI: "menunggu",
  AKTIF: "selesai",
  NONAKTIF: "bermasalah",
};

export const LABEL_KEADAAN_HARGA: Record<KeadaanHarga, string> = {
  BERLAKU: "Harga berlaku",
  MENUNGGU: "Menunggu Owner",
  PENAWARAN: "Harga lewat penawaran",
};

export const WARNA_KEADAAN_HARGA: Record<KeadaanHarga, KelompokWarnaStatus> = {
  BERLAKU: "selesai",
  MENUNGGU: "menunggu",
  PENAWARAN: "draf",
};

export const LABEL_STATUS_USULAN: Record<StatusUsulan, string> = {
  MENUNGGU_PERSETUJUAN: "Menunggu Owner",
  DISETUJUI: "Disetujui",
  DITOLAK: "Ditolak",
};

export const WARNA_STATUS_USULAN: Record<StatusUsulan, KelompokWarnaStatus> = {
  MENUNGGU_PERSETUJUAN: "menunggu",
  DISETUJUI: "selesai",
  DITOLAK: "bermasalah",
};

export function teksAtauBelum(nilai: string | number | null): string {
  return nilai === null ? BELUM_DIATUR : String(nilai);
}

/** MOQ varian aktif untuk kolom daftar, misalnya "2 · 12" atau "Belum diatur". */
export function ringkasMoq(varian: readonly Varian[]): string {
  const aktif = varian.filter((v) => v.aktif);
  if (aktif.every((v) => v.moq === null)) return BELUM_DIATUR;
  return aktif.map((v) => (v.moq === null ? "?" : v.moq.toLocaleString("id-ID"))).join(" · ");
}

export function teksRentang(jumlahMin: number, jumlahMaks: number | null): string {
  const min = jumlahMin.toLocaleString("id-ID");
  return jumlahMaks === null ? `${min} ke atas` : `${min}–${jumlahMaks.toLocaleString("id-ID")}`;
}
