import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { StatusAkun } from "@/kontrak/pengguna/kontrak";
import { LABEL_PERAN, type PeranInternal } from "../../_umum/menu-peran";

/** Label dan warna status akun (AKS-04, AKS-07). */
export const LABEL_STATUS_AKUN: Record<StatusAkun, string> = {
  AKTIF: "Aktif",
  DIBLOKIR: "Diblokir",
  NONAKTIF: "Nonaktif",
};

export const WARNA_STATUS_AKUN: Record<StatusAkun, KelompokWarnaStatus> = {
  AKTIF: "selesai",
  DIBLOKIR: "bermasalah",
  NONAKTIF: "draf",
};

export const DAFTAR_STATUS_AKUN = Object.keys(LABEL_STATUS_AKUN) as StatusAkun[];

export function adalahStatusAkun(nilai: unknown): nilai is StatusAkun {
  return typeof nilai === "string" && nilai in LABEL_STATUS_AKUN;
}

export const OPSI_PERAN = (Object.keys(LABEL_PERAN) as PeranInternal[]).map((p) => ({ nilai: p, label: LABEL_PERAN[p] }));
