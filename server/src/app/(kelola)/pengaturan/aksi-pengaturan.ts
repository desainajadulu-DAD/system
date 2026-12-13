"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { Pengaturan } from "@/kontrak/pengaturan/kontrak";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriPengaturan } from "./_data/repositori-pengaturan";

/**
 * Ubah satu pengaturan mulai tanggal tertentu (PGT-02). Pelaku dibaca dari sesi, bukan dari formulir,
 * sehingga riwayat perubahan selalu mencatat orang yang benar.
 */
export async function aksiUbahPengaturan(
  kunci: string,
  isi: { nilai: number | string; berlakuMulai: string; alasan: string },
): Promise<HasilApi<Pengaturan>> {
  const hasil = await repositoriPengaturan().ubah(await wajibPelaku(), kunci, isi);
  if (hasil.ok) {
    revalidatePath("/pengaturan", "layout");
    refresh();
  }
  return hasil;
}
