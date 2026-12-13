import { cookies } from "next/headers";
import { adalahPeranInternal, type PeranInternal } from "./menu-peran";

/**
 * Peran contoh untuk kerangka web manajemen (TASK-008), disimpan di cookie.
 * Hanya berlaku pada sumber data `contoh` (pengembangan dan tinjauan Owner): untuk meninjau layar per peran
 * tanpa akun sungguhan. Pada sumber data `api` peran selalu dari sesi login (TASK-143).
 */
export const COOKIE_PERAN_CONTOH = "dad-peran-contoh";

/** Orang contoh untuk tiap peran, sama dengan data contoh kontrak `pengguna` (TASK-018). */
export const PENGGUNA_CONTOH: Record<PeranInternal, { id: string; nama: string }> = {
  OWNER: { id: "usr-surya", nama: "Surya" },
  MANAGER: { id: "usr-ananda", nama: "Ananda Syafira" },
  ADMIN: { id: "usr-ayura", nama: "Ayura" },
  DESAINER: { id: "usr-bima", nama: "Bima" },
  PERIKLANAN: { id: "usr-bunga", nama: "Bunga" },
  KEPALA_PRODUKSI: { id: "usr-heru", nama: "Heru" },
  PRODUKSI: { id: "usr-contoh-produksi", nama: "Anggota Workshop Contoh" },
};

/** Pelaku tindakan di layar web: pengguna dari sesi login, atau orang contoh pada sumber data `contoh`. */
export interface Pelaku {
  id: string;
  nama: string;
  peran: PeranInternal;
}

/**
 * Pelaku dari cookie peran contoh (Owner bila kosong atau tidak dikenal). Hanya untuk sumber data `contoh`;
 * layar memanggil `wajibPelaku()` atau `bacaPelaku()` dari `./pelaku`, yang tidak pernah membaca cookie ini
 * pada sumber data `api`.
 */
export async function bacaPelakuContoh(): Promise<Pelaku> {
  const nilai = (await cookies()).get(COOKIE_PERAN_CONTOH)?.value;
  const peran = adalahPeranInternal(nilai) ? nilai : "OWNER";
  return { ...PENGGUNA_CONTOH[peran], peran };
}
