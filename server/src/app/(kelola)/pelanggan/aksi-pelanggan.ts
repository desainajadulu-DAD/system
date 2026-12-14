"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { DetailPelanggan, PermintaanBuatPelanggan, PermintaanUbahPelanggan } from "@/kontrak/pelanggan/kontrak";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriPelanggan } from "./_data/repositori-pelanggan";

/**
 * Aksi server layar Pelanggan (F-021). Setiap aksi membaca pelaku dari sesi, jadi hak akses tidak bisa
 * dilewati dengan memanggil aksi langsung. Di tahap backend (TASK-024) repositori diganti pemanggil API
 * tanpa mengubah layar.
 */

function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/pelanggan", "layout");
    // Halaman yang disimpan untuk tombol kembali juga dibuang agar tidak menampilkan data lama.
    refresh();
  }
  return hasil;
}

/** Pemeriksaan nomor saat staf selesai mengetik (PLG-02); tidak mengubah data. */
export async function aksiCekWhatsapp(nomor: string): Promise<HasilApi<{ terdaftar: { id: string; nama: string } | null }>> {
  return repositoriPelanggan().cekWhatsapp(await wajibPelaku(), nomor);
}

export async function aksiBuatPelanggan(isi: PermintaanBuatPelanggan): Promise<HasilApi<DetailPelanggan>> {
  return segarkan(await repositoriPelanggan().buat(await wajibPelaku(), isi));
}

export async function aksiUbahPelanggan(id: string, isi: PermintaanUbahPelanggan): Promise<HasilApi<DetailPelanggan>> {
  return segarkan(await repositoriPelanggan().ubah(await wajibPelaku(), id, isi));
}
