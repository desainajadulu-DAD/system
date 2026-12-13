import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { ambilDb } from "@/db/koneksi";
import { NAMA_COOKIE_SESI } from "@/modul/akses/http";
import { periksaSesi } from "@/modul/akses/sesi";
import { GalatAplikasi } from "@/umum/galat";
import { adalahPeranInternal, type PeranInternal } from "./menu-peran";
import { bacaPelakuContoh, type Pelaku } from "./peran-contoh";

export type { Pelaku } from "./peran-contoh";

/**
 * Pelaku tindakan di layar web manajemen.
 * - Sumber data `contoh` (pengembangan, tinjauan Owner): orang contoh dari cookie peran contoh.
 * - Sumber data `api`: pengguna dari sesi login (cookie `httpOnly` yang sama dengan API). Tanpa sesi sah,
 *   hasilnya `null` dan layar meminta pengguna masuk lagi; peran tidak pernah dibaca dari cookie contoh.
 * Dibaca sekali per permintaan.
 */
export const bacaPelaku = cache(async (): Promise<Pelaku | null> => {
  if (konfigurasiDariEnv().sumber === "contoh") return bacaPelakuContoh();
  const token = (await cookies()).get(NAMA_COOKIE_SESI)?.value;
  if (token === undefined || token === "") return null;
  try {
    const { pengguna } = (await periksaSesi(ambilDb(), token)).respons;
    return adalahPeranInternal(pengguna.peran) ? { id: pengguna.id, nama: pengguna.nama, peran: pengguna.peran } : null;
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return null;
    throw galat;
  }
});

/** Pesan layar bila sesi web tidak ada atau sudah berakhir. */
export const PESAN_PERLU_MASUK = "Sesi Anda sudah berakhir atau belum masuk. Silakan masuk lagi.";

/**
 * Pelaku untuk layar dan aksi yang wajib masuk. Tanpa sesi sah (belum masuk, kedaluwarsa, atau dicabut Owner),
 * pengguna dialihkan ke halaman masuk. `src/proxy.ts` sudah menyaring permintaan tanpa cookie; fungsi ini
 * menangani cookie yang ada tetapi tidak lagi sah.
 */
export const wajibPelaku = cache(async (): Promise<Pelaku> => {
  const pelaku = await bacaPelaku();
  if (pelaku === null) redirect("/masuk");
  return pelaku;
});

/** Peran pengguna yang sedang masuk (untuk menu dan penjaga tampilan). */
export async function bacaPeran(): Promise<PeranInternal> {
  return (await wajibPelaku()).peran;
}
