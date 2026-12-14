"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { PermintaanBuatPesanan } from "@/kontrak/pesanan/kontrak";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriPenawaran, type Penawaran, type PermintaanTanpaIsi, type PermintaanTautanBaru } from "./_data/repositori-penawaran";

/**
 * Aksi server layar Penawaran (TASK-042a). Pelaku selalu dibaca dari sesi, jadi hak akses tidak bisa dilewati
 * dengan memanggil aksi langsung; server tetap memeriksa status, masa berlaku, persetujuan, dan kunci idempotensi.
 */

function segarkan<T>(hasil: HasilApi<T>, pesanan = false): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/penawaran", "layout");
    if (pesanan) revalidatePath("/pesanan", "layout");
    // Halaman yang disimpan untuk tombol kembali juga dibuang agar daftar tidak menampilkan status lama.
    refresh();
  }
  return hasil;
}

export async function aksiKirimPenawaran(id: string, isi: PermintaanTanpaIsi): Promise<HasilApi<Penawaran>> {
  return segarkan(await repositoriPenawaran().kirim(await wajibPelaku(), id, isi));
}

export async function aksiVersiBaruPenawaran(id: string, isi: PermintaanTanpaIsi): Promise<HasilApi<Penawaran>> {
  return segarkan(await repositoriPenawaran().versiBaru(await wajibPelaku(), id, isi));
}

export async function aksiTautanBaruPenawaran(id: string, isi: PermintaanTautanBaru): Promise<HasilApi<Penawaran>> {
  return segarkan(await repositoriPenawaran().tautanBaru(await wajibPelaku(), id, isi));
}

export async function aksiBuatPesanan(penawaranId: string, isi: PermintaanBuatPesanan): Promise<HasilApi<{ id: string; nomor: string }>> {
  return segarkan(await repositoriPenawaran().buatPesanan(await wajibPelaku(), penawaranId, isi), true);
}
