"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type {
  DetailProduk,
  PermintaanKeputusanHarga,
  PermintaanKonfirmasi,
  PermintaanUbahProduk,
  PermintaanUbahStatus,
  PermintaanUsulanHarga,
  UsulanHarga,
} from "@/kontrak/master/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriKatalog } from "./_data/repositori-katalog";

/**
 * Aksi katalog dan harga. Pelaku selalu dibaca dari sesi (sekarang peran contoh), bukan dari formulir, sehingga
 * aturan "hanya Owner" tidak bisa diakali dari browser.
 */
function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/katalog", "layout");
    refresh();
  }
  return hasil;
}

export async function aksiUbahProduk(kode: string, isi: PermintaanUbahProduk): Promise<HasilApi<DetailProduk>> {
  return segarkan(await repositoriKatalog().ubah(await bacaPelakuContoh(), kode, isi));
}

export async function aksiKonfirmasiButir(kode: string, isi: PermintaanKonfirmasi): Promise<HasilApi<DetailProduk>> {
  return segarkan(await repositoriKatalog().konfirmasi(await bacaPelakuContoh(), kode, isi));
}

export async function aksiUbahStatusProduk(kode: string, isi: PermintaanUbahStatus): Promise<HasilApi<DetailProduk>> {
  return segarkan(await repositoriKatalog().ubahStatus(await bacaPelakuContoh(), kode, isi));
}

export async function aksiAjukanHarga(kode: string, isi: PermintaanUsulanHarga): Promise<HasilApi<UsulanHarga>> {
  return segarkan(await repositoriKatalog().ajukanHarga(await bacaPelakuContoh(), kode, isi));
}

export async function aksiPutuskanHarga(id: string, isi: PermintaanKeputusanHarga): Promise<HasilApi<UsulanHarga>> {
  return segarkan(await repositoriKatalog().putuskanHarga(await bacaPelakuContoh(), id, isi));
}
