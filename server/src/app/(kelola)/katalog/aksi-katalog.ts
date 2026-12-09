"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type {
  IsianVarian,
  PermintaanBuatProduk,
  PermintaanHapusProduk,
  PermintaanTandaiChecklist,
  PermintaanUbahHarga,
  PermintaanUbahProduk,
  PermintaanUbahStatusProduk,
  ProdukKelola,
  ResponsAjukanHarga,
} from "@/kontrak/master-produk/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriMasterProduk } from "./_data/repositori-master-produk";

/**
 * Aksi server layar Katalog dan harga (F-018, F-019). Pelaku dibaca dari sesi (sekarang: peran contoh), jadi hak
 * akses tidak bisa dilewati dengan memanggil aksi langsung; repositori memeriksa peran dan isi dengan skema
 * kontrak. Di tahap backend repositori diganti pemanggil API tanpa mengubah layar.
 */

function segarkan<T>(hasil: HasilApi<T>, antreanBerubah = false): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/katalog", "layout");
    // Usulan harga menambah permintaan di antrean Persetujuan.
    if (antreanBerubah) revalidatePath("/persetujuan", "layout");
    refresh();
  }
  return hasil;
}

export async function aksiBuatProduk(isi: PermintaanBuatProduk): Promise<HasilApi<ProdukKelola>> {
  return segarkan(await repositoriMasterProduk().buat(await bacaPelakuContoh(), isi));
}

export async function aksiUbahProduk(id: string, isi: PermintaanUbahProduk): Promise<HasilApi<ProdukKelola>> {
  return segarkan(await repositoriMasterProduk().ubah(await bacaPelakuContoh(), id, isi));
}

export async function aksiBuatVarian(id: string, isi: IsianVarian): Promise<HasilApi<ProdukKelola>> {
  return segarkan(await repositoriMasterProduk().buatVarian(await bacaPelakuContoh(), id, isi));
}

export async function aksiUbahVarian(id: string, varianId: string, isi: IsianVarian): Promise<HasilApi<ProdukKelola>> {
  return segarkan(await repositoriMasterProduk().ubahVarian(await bacaPelakuContoh(), id, varianId, isi));
}

export async function aksiTandaiChecklist(
  id: string,
  kunci: string,
  isi: PermintaanTandaiChecklist,
): Promise<HasilApi<ProdukKelola>> {
  return segarkan(await repositoriMasterProduk().tandaiChecklist(await bacaPelakuContoh(), id, kunci, isi));
}

export async function aksiUbahStatusProduk(id: string, isi: PermintaanUbahStatusProduk): Promise<HasilApi<ProdukKelola>> {
  return segarkan(await repositoriMasterProduk().ubahStatus(await bacaPelakuContoh(), id, isi));
}

export async function aksiHapusProduk(id: string, isi: PermintaanHapusProduk): Promise<HasilApi<{ id: string }>> {
  return segarkan(await repositoriMasterProduk().hapus(await bacaPelakuContoh(), id, isi));
}

export async function aksiAjukanHarga(
  id: string,
  varianId: string,
  isi: PermintaanUbahHarga,
): Promise<HasilApi<ResponsAjukanHarga>> {
  return segarkan(await repositoriMasterProduk().ajukanHarga(await bacaPelakuContoh(), id, varianId, isi), true);
}
