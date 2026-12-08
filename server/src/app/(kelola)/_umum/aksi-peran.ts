"use server";

import { cookies } from "next/headers";
import { adalahPeranInternal } from "./menu-peran";
import { COOKIE_PERAN_CONTOH } from "./peran-contoh";

/**
 * Mengganti peran contoh (TASK-008). Tidak memberi hak apa pun: hanya mengubah tampilan kerangka.
 * Masukan tetap divalidasi karena aksi server bisa dipanggil langsung dari luar halaman.
 */
export async function pilihPeranContoh(peran: string): Promise<void> {
  if (!adalahPeranInternal(peran)) throw new Error("Peran tidak dikenal");
  (await cookies()).set(COOKIE_PERAN_CONTOH, peran, { httpOnly: true, sameSite: "lax", path: "/" });
}
