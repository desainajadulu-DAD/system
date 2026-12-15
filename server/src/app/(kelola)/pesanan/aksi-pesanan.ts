"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { PermintaanAjukanPembatalan, PermintaanJalankanPembatalan, ResponsPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import type { PermintaanCatatPerubahan, PermintaanTindakanPerubahan, ResponsPerubahanOrder } from "@/kontrak/perubahan-order/kontrak";
import type { DetailPesanan, PermintaanTindakanPesanan, PermintaanUbahCatatan } from "@/kontrak/pesanan/kontrak";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriPesanan } from "./_data/repositori-pesanan";

/**
 * Aksi server layar Pesanan (TASK-042a). Pelaku selalu dibaca dari sesi, jadi hak akses tidak bisa dilewati
 * dengan memanggil aksi langsung; server tetap memeriksa transisi sah, DP, versi data, dan kunci idempotensi.
 */

function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/pesanan", "layout");
    // Halaman yang disimpan untuk tombol kembali juga dibuang agar daftar tidak menampilkan status lama.
    refresh();
  }
  return hasil;
}

export async function aksiTindakanPesanan(id: string, isi: PermintaanTindakanPesanan): Promise<HasilApi<DetailPesanan>> {
  return segarkan(await repositoriPesanan().tindakan(await wajibPelaku(), id, isi));
}

export async function aksiUbahCatatanPesanan(id: string, isi: PermintaanUbahCatatan): Promise<HasilApi<DetailPesanan>> {
  return segarkan(await repositoriPesanan().ubahCatatan(await wajibPelaku(), id, isi));
}

export async function aksiAjukanPembatalan(id: string, isi: PermintaanAjukanPembatalan): Promise<HasilApi<ResponsPembatalan>> {
  return segarkan(await repositoriPesanan().ajukanPembatalan(await wajibPelaku(), id, isi));
}

export async function aksiJalankanPembatalan(id: string, isi: PermintaanJalankanPembatalan): Promise<HasilApi<ResponsPembatalan>> {
  return segarkan(await repositoriPesanan().jalankanPembatalan(await wajibPelaku(), id, isi));
}

export async function aksiCatatPerubahan(id: string, isi: PermintaanCatatPerubahan): Promise<HasilApi<ResponsPerubahanOrder>> {
  return segarkan(await repositoriPesanan().catatPerubahan(await wajibPelaku(), id, isi));
}

export async function aksiTindakanPerubahan(id: string, isi: PermintaanTindakanPerubahan): Promise<HasilApi<ResponsPerubahanOrder>> {
  return segarkan(await repositoriPesanan().tindakanPerubahan(await wajibPelaku(), id, isi));
}
