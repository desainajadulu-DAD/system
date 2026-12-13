"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { PermintaanUbahPengaturanToko, PermintaanUbahProdukToko, ProdukTokoStaf } from "@/kontrak/toko-pengaturan/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriPengaturanToko, type DataPengaturanToko } from "./_data/repositori-pengaturan-toko";

/**
 * Aksi pengaturan toko dan produk toko (TASK-134). Pelaku dibaca dari sesi (sekarang peran contoh), bukan dari
 * formulir, sehingga batas Owner untuk pembayaran, checkout, dan penjualan (N31) tidak bisa diakali dari browser.
 */
function segarkan(): void {
  revalidatePath("/toko-online", "layout");
  refresh();
}

export async function aksiUbahPengaturanToko(isi: PermintaanUbahPengaturanToko): Promise<HasilApi<DataPengaturanToko>> {
  const hasil = await repositoriPengaturanToko().ubahPengaturan(await bacaPelakuContoh(), isi);
  if (hasil.ok) segarkan();
  return hasil;
}

export async function aksiUbahProdukToko(kode: string, isi: PermintaanUbahProdukToko): Promise<HasilApi<ProdukTokoStaf>> {
  const hasil = await repositoriPengaturanToko().ubahProduk(await bacaPelakuContoh(), kode, isi);
  if (hasil.ok) segarkan();
  return hasil;
}
