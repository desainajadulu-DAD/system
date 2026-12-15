"use server";

import { ambilDb } from "@/db/koneksi";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { kelolaMaster } from "@/modul/master/operasional";
import { GalatAplikasi } from "@/umum/galat";
import { ZodError } from "zod";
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
import { gagal } from "@/contoh/repositori";
import { bacaPelaku } from "../_umum/pelaku";
import type { Pelaku } from "../_umum/peran-contoh";
import { repositoriKatalog } from "./_data/repositori-katalog";

/**
 * Aksi katalog dan harga. Pelaku selalu dibaca dari sesi (sumber `api`) atau peran contoh (sumber `contoh`),
 * bukan dari formulir, sehingga aturan "hanya Owner" tidak bisa diakali dari browser.
 */

/** Jalankan tindakan atas nama pelaku sesi; tanpa sesi sah dijawab `SESI_KEDALUWARSA`. */
async function atasNamaPelaku<T>(kerja: (pelaku: Pelaku) => Promise<HasilApi<T>>): Promise<HasilApi<T>> {
  const pelaku = await bacaPelaku();
  if (pelaku === null) return gagal("SESI_KEDALUWARSA");
  return segarkan(await kerja(pelaku));
}
function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/katalog", "layout");
    refresh();
  }
  return hasil;
}

export async function aksiUbahProduk(kode: string, isi: PermintaanUbahProduk): Promise<HasilApi<DetailProduk>> {
  return atasNamaPelaku((pelaku) => repositoriKatalog().ubah(pelaku, kode, isi));
}

export async function aksiKonfirmasiButir(kode: string, isi: PermintaanKonfirmasi): Promise<HasilApi<DetailProduk>> {
  return atasNamaPelaku((pelaku) => repositoriKatalog().konfirmasi(pelaku, kode, isi));
}

export async function aksiUbahStatusProduk(kode: string, isi: PermintaanUbahStatus): Promise<HasilApi<DetailProduk>> {
  return atasNamaPelaku((pelaku) => repositoriKatalog().ubahStatus(pelaku, kode, isi));
}

export async function aksiAjukanHarga(kode: string, isi: PermintaanUsulanHarga): Promise<HasilApi<UsulanHarga>> {
  return atasNamaPelaku((pelaku) => repositoriKatalog().ajukanHarga(pelaku, kode, isi));
}

export async function aksiPutuskanHarga(id: string, isi: PermintaanKeputusanHarga): Promise<HasilApi<UsulanHarga>> {
  return atasNamaPelaku((pelaku) => repositoriKatalog().putuskanHarga(pelaku, id, isi));
}

export async function simpanMaster(input: unknown): Promise<{ kode?: string[]; pesan: string }> {
  const pelaku = await bacaPelaku();
  if (!pelaku || konfigurasiDariEnv().sumber !== "api") return { pesan: "Masuk ke Office untuk menyimpan data." };
  try {
    const hasil = await kelolaMaster(ambilDb(), pelaku, input);
    revalidatePath("/katalog", "layout");
    return { kode: hasil.kodeBaru, pesan: "Tersimpan." };
  } catch (e) {
    return {
      pesan:
        e instanceof GalatAplikasi
          ? e.pesan
          : e instanceof ZodError
            ? "Periksa kembali nilai dan panjang isian."
            : "Gagal menyimpan. Coba kembali.",
    };
  }
}
