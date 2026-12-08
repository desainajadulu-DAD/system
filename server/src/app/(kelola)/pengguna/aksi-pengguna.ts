"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { DetailPengguna, PermintaanBuatPengguna, PermintaanUbahPengguna } from "@/kontrak/pengguna/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriPengguna } from "./_data/repositori-pengguna";

/**
 * Aksi server layar Pengguna (F-012). Setiap aksi membaca pelaku dari sesi (sekarang: peran contoh),
 * jadi hak akses tidak bisa dilewati dengan memanggil aksi langsung. Repositori memeriksa isi dengan
 * skema kontrak; di tahap backend repositori diganti pemanggil API tanpa mengubah layar.
 */

function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  // Daftar dan detail sama-sama berubah; seluruh bagian /pengguna dimuat ulang.
  if (hasil.ok) {
    revalidatePath("/pengguna", "layout");
    // Halaman yang disimpan untuk tombol kembali juga dibuang agar tidak menampilkan data lama.
    refresh();
  }
  return hasil;
}

export async function aksiBuatPengguna(
  isi: PermintaanBuatPengguna,
): Promise<HasilApi<{ pengguna: DetailPengguna; kataSandiSementara: string }>> {
  return segarkan(await repositoriPengguna().buat(await bacaPelakuContoh(), isi));
}

export async function aksiUbahPengguna(id: string, isi: PermintaanUbahPengguna): Promise<HasilApi<DetailPengguna>> {
  return segarkan(await repositoriPengguna().ubah(await bacaPelakuContoh(), id, isi));
}

export async function aksiBlokirPengguna(id: string, alasan: string): Promise<HasilApi<DetailPengguna>> {
  return segarkan(await repositoriPengguna().blokir(await bacaPelakuContoh(), id, alasan));
}

export async function aksiBukaBlokirPengguna(id: string, alasan: string): Promise<HasilApi<DetailPengguna>> {
  return segarkan(await repositoriPengguna().bukaBlokir(await bacaPelakuContoh(), id, alasan));
}

export async function aksiNonaktifkanPengguna(id: string, alasan: string): Promise<HasilApi<DetailPengguna>> {
  return segarkan(await repositoriPengguna().nonaktifkan(await bacaPelakuContoh(), id, alasan));
}

export async function aksiCabutSesiPengguna(id: string): Promise<HasilApi<DetailPengguna>> {
  return segarkan(await repositoriPengguna().cabutSesi(await bacaPelakuContoh(), id));
}
