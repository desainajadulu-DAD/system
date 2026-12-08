import { cookies } from "next/headers";
import { cache } from "react";
import { adalahPeranInternal, type PeranInternal } from "./menu-peran";

/**
 * Peran contoh untuk kerangka web manajemen (TASK-008), disimpan di cookie.
 * Hanya untuk meninjau isi bilah samping per peran sebelum ada login (TASK-010 dan TASK-011);
 * nanti diganti peran dari sesi pengguna dan cookie ini dihapus.
 */
export const COOKIE_PERAN_CONTOH = "dad-peran-contoh";

/** Peran contoh saat ini; Owner bila cookie kosong atau tidak dikenal. Dibaca sekali per permintaan. */
export const bacaPeranContoh = cache(async (): Promise<PeranInternal> => {
  const nilai = (await cookies()).get(COOKIE_PERAN_CONTOH)?.value;
  return adalahPeranInternal(nilai) ? nilai : "OWNER";
});
