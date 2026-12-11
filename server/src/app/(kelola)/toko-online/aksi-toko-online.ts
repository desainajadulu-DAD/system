"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type {
  PermintaanBuktiWhatsapp,
  PermintaanCatatan,
  PermintaanKasus,
  PermintaanSelesaiKasus,
  PermintaanVerifikasi,
  PesananStaf,
} from "@/kontrak/toko-staf/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriTokoOnline } from "./_data/repositori-toko-online";

/**
 * Aksi panel toko online. Pelaku selalu dibaca dari sesi (sekarang peran contoh), bukan dari formulir,
 * sehingga aturan peran dan "pencatat bukan pemverifikasi" tidak bisa diakali dari browser.
 */
async function jalankan(
  kerja: (pelaku: Awaited<ReturnType<typeof bacaPelakuContoh>>) => Promise<HasilApi<PesananStaf>>,
): Promise<HasilApi<PesananStaf>> {
  const hasil = await kerja(await bacaPelakuContoh());
  if (hasil.ok) {
    revalidatePath("/toko-online", "layout");
    refresh();
  }
  return hasil;
}

export async function aksiVerifikasiPembayaran(nomor: string, isi: PermintaanVerifikasi): Promise<HasilApi<PesananStaf>> {
  return jalankan((p) => repositoriTokoOnline().verifikasi(p, nomor, isi));
}

export async function aksiTambahCatatan(nomor: string, isi: PermintaanCatatan): Promise<HasilApi<PesananStaf>> {
  return jalankan((p) => repositoriTokoOnline().catatan(p, nomor, isi));
}

export async function aksiBukaKasus(nomor: string, isi: PermintaanKasus): Promise<HasilApi<PesananStaf>> {
  return jalankan((p) => repositoriTokoOnline().kasus(p, nomor, isi));
}

export async function aksiSelesaikanKasus(
  nomor: string,
  idKasus: string,
  isi: PermintaanSelesaiKasus,
): Promise<HasilApi<PesananStaf>> {
  return jalankan((p) => repositoriTokoOnline().selesaiKasus(p, nomor, idKasus, isi));
}

export async function aksiCatatBuktiWhatsapp(nomor: string, isi: PermintaanBuktiWhatsapp): Promise<HasilApi<PesananStaf>> {
  return jalankan((p) => repositoriTokoOnline().buktiWhatsapp(p, nomor, isi));
}
