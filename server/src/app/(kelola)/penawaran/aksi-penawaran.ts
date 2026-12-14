"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type { PermintaanBuatPesanan } from "@/kontrak/pesanan/kontrak";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriPelanggan } from "../pelanggan/_data/repositori-pelanggan";
import {
  repositoriPenawaran,
  type Inquiry,
  type Penawaran,
  type PermintaanBuatInquiry,
  type PermintaanBuatPenawaran,
  type PermintaanTanpaIsi,
  type PermintaanTautanBaru,
  type PermintaanUbahInquiry,
  type PermintaanUbahPenawaran,
} from "./_data/repositori-penawaran";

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

// TASK-042c: formulir inquiry dan penawaran.

export interface PilihanPelanggan {
  id: string;
  nama: string;
  namaUsaha: string | null;
  whatsapp: string;
}

/** Cari pelanggan untuk formulir inquiry; hak lihat pelanggan diperiksa repositori pelanggan. Paling banyak 8 hasil. */
export async function aksiCariPelanggan(cari: string): Promise<HasilApi<PilihanPelanggan[]>> {
  const kata = cari.trim().slice(0, 100);
  if (kata.length < 2) return { ok: true, status: 200, data: [] };
  const hasil = await repositoriPelanggan().daftar(await wajibPelaku(), { cari: kata });
  if (!hasil.ok) return hasil;
  return { ok: true, status: 200, data: hasil.data.slice(0, 8).map(({ id, nama, namaUsaha, whatsapp }) => ({ id, nama, namaUsaha, whatsapp })) };
}

export async function aksiBuatInquiry(isi: PermintaanBuatInquiry): Promise<HasilApi<Inquiry>> {
  return segarkan(await repositoriPenawaran().buatInquiry(await wajibPelaku(), isi));
}

export async function aksiUbahInquiry(id: string, isi: PermintaanUbahInquiry): Promise<HasilApi<Inquiry>> {
  return segarkan(await repositoriPenawaran().ubahInquiry(await wajibPelaku(), id, isi));
}

export async function aksiBuatPenawaran(isi: PermintaanBuatPenawaran): Promise<HasilApi<Penawaran>> {
  return segarkan(await repositoriPenawaran().buat(await wajibPelaku(), isi));
}

export async function aksiUbahPenawaran(id: string, isi: PermintaanUbahPenawaran): Promise<HasilApi<Penawaran>> {
  return segarkan(await repositoriPenawaran().ubah(await wajibPelaku(), id, isi));
}
