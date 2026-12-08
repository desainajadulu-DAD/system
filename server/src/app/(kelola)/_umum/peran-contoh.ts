import { cookies } from "next/headers";
import { cache } from "react";
import { adalahPeranInternal, type PeranInternal } from "./menu-peran";

/**
 * Peran contoh untuk kerangka web manajemen (TASK-008), disimpan di cookie.
 * Hanya untuk meninjau isi bilah samping per peran sebelum ada login (TASK-010 dan TASK-011);
 * nanti diganti peran dari sesi pengguna dan cookie ini dihapus.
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

/** Pelaku tindakan di layar web: orang contoh dari peran contoh. Nanti diganti pengguna dari sesi login. */
export interface Pelaku {
  id: string;
  nama: string;
  peran: PeranInternal;
}

/** Peran contoh saat ini; Owner bila cookie kosong atau tidak dikenal. Dibaca sekali per permintaan. */
export const bacaPeranContoh = cache(async (): Promise<PeranInternal> => {
  const nilai = (await cookies()).get(COOKIE_PERAN_CONTOH)?.value;
  return adalahPeranInternal(nilai) ? nilai : "OWNER";
});

/** Pelaku contoh saat ini (peran dari cookie, orang dari {@link PENGGUNA_CONTOH}). */
export async function bacaPelakuContoh(): Promise<Pelaku> {
  const peran = await bacaPeranContoh();
  return { ...PENGGUNA_CONTOH[peran], peran };
}
