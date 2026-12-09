"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { PermintaanKeputusan, PermintaanPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriPersetujuan } from "./_data/repositori-persetujuan";

/**
 * Setujui atau tolak langkah yang sedang menunggu (APV-01, APV-02). Pemutus dibaca dari sesi, bukan dari
 * formulir, sehingga aturan "pemohon bukan pemutus" tidak bisa diakali dari browser.
 */
export async function aksiPutuskanPersetujuan(
  id: string,
  isi: PermintaanKeputusan,
): Promise<HasilApi<PermintaanPersetujuan>> {
  const hasil = await repositoriPersetujuan().putuskan(await bacaPelakuContoh(), id, isi);
  if (hasil.ok) {
    revalidatePath("/persetujuan", "layout");
    // Persetujuan perubahan harga mengubah harga katalog (MST-05).
    revalidatePath("/katalog", "layout");
    refresh();
  }
  return hasil;
}
