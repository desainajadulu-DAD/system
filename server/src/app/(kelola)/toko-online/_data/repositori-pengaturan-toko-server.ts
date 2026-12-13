import type { HasilApi } from "@/contoh/jenis";
import { ambilDb } from "@/db/koneksi";
import {
  detailProdukTokoStaf,
  pengaturanTokoStaf,
  produkTokoStaf,
  ubahPengaturanTokoStaf,
  ubahProdukTokoStaf,
} from "@/modul/toko/layanan-pengaturan-toko";
import { GalatAplikasi } from "@/umum/galat";
import type { RepositoriPengaturanToko } from "./repositori-pengaturan-toko";

/** Galat layanan menjadi hasil yang dipahami layar; galat lain (basis data mati, bug) tetap dilempar. */
async function jalankan<T>(kerja: () => Promise<T>): Promise<HasilApi<T>> {
  try {
    return { ok: true, status: 200, data: await kerja() };
  } catch (galat) {
    if (galat instanceof GalatAplikasi)
      return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

/**
 * Repositori pengaturan dan produk toko untuk sumber data `api` (TASK-134 backend): layanan yang sama dengan
 * `/api/v1/staf/toko/*`, jadi hak N31, idempotensi, riwayat, dan jejak audit berlaku sama untuk web dan API.
 */
export function buatRepositoriPengaturanTokoServer(): RepositoriPengaturanToko {
  return {
    pengaturan: (pelaku) => jalankan(() => pengaturanTokoStaf(ambilDb(), pelaku)),
    ubahPengaturan: (pelaku, isi) => jalankan(() => ubahPengaturanTokoStaf(ambilDb(), pelaku, isi)),
    daftarProduk: (pelaku) => jalankan(() => produkTokoStaf(ambilDb(), pelaku)),
    detailProduk: (pelaku, kode) => jalankan(() => detailProdukTokoStaf(ambilDb(), pelaku, kode)),
    ubahProduk: (pelaku, kode, isi) => jalankan(() => ubahProdukTokoStaf(ambilDb(), pelaku, kode, isi)),
  };
}
