import type { HasilApi } from "@/contoh/jenis";
import { ambilDb } from "@/db/koneksi";
import { daftarDuaLangkah, verifikasiDuaLangkah } from "@/modul/akses/dua-langkah";
import { masuk } from "@/modul/akses/sesi";
import { bacaKunciTotp } from "@/modul/akses/totp";
import { GalatAplikasi } from "@/umum/galat";
import type { RepositoriMasuk } from "./repositori-masuk";

/** Ubah galat layanan menjadi hasil yang dipahami layar; galat lain (basis data mati, bug) tetap dilempar. */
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
 * Repositori halaman masuk untuk sumber data `api` (TASK-143 backend): memanggil layanan akses yang sama dengan
 * `POST /api/v1/akses/*`, jadi kunci gagal login, dua langkah, dan jejak audit berlaku sama untuk web dan Android.
 */
export function buatRepositoriMasukServer(): RepositoriMasuk {
  return {
    masuk: (isi) => jalankan(() => masuk(ambilDb(), isi)),
    daftarDuaLangkah: (isi) => jalankan(() => daftarDuaLangkah(ambilDb(), isi, bacaKunciTotp())),
    verifikasiDuaLangkah: (isi) => jalankan(() => verifikasiDuaLangkah(ambilDb(), isi, bacaKunciTotp())),
  };
}
