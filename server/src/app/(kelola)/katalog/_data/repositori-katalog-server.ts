import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, periksaIsi } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import {
  skemaPermintaanKeputusanHarga,
  skemaPermintaanKonfirmasi,
  skemaPermintaanUbahProduk,
  skemaPermintaanUbahStatus,
  skemaPermintaanUsulanHarga,
} from "@/kontrak/master/kontrak";
import { punyaHak } from "@/modul/akses/izin";
import { ajukanHargaProduk, putuskanHargaProduk } from "@/modul/master/harga";
import {
  daftarProdukMaster,
  detailProdukMaster,
  konfirmasiChecklistProduk,
  ubahProdukMaster,
  ubahStatusProdukMaster,
} from "@/modul/master/produk";
import { daftarSatuan } from "@/modul/master/satuan";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriKatalog } from "./repositori-katalog";

/**
 * Repositori katalog untuk sumber data `api` (TASK-021, KB-K): layar memanggil layanan server yang sama dengan
 * `/api/v1/master/*`, dengan hak akses yang sama (MST LIHAT dan KELOLA), tanpa lompatan HTTP ke server sendiri.
 * Pelaku selalu berasal dari sesi login (`bacaPelaku`), bukan dari cookie peran contoh.
 */

async function jalankan<T>(kerja: () => Promise<T>, status = 200): Promise<HasilApi<T>> {
  try {
    return berhasil(await kerja(), status);
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

async function bolehMst(pelaku: Pelaku, tindakan: "LIHAT" | "KELOLA"): Promise<boolean> {
  return punyaHak(ambilDb(), pelaku.peran, "MST", tindakan);
}

export function buatRepositoriKatalogServer(): RepositoriKatalog {
  return {
    async satuan() {
      return jalankan(() => daftarSatuan(ambilDb()));
    },

    async daftar(pelaku) {
      if (!(await bolehMst(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(() => daftarProdukMaster(ambilDb(), new Date()));
    },

    async detail(pelaku, kode) {
      if (!(await bolehMst(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(() => detailProdukMaster(ambilDb(), kode, new Date()));
    },

    async ubah(pelaku, kode, isi) {
      if (!(await bolehMst(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUbahProduk, isi);
      if (!cek.ok) return cek;
      return jalankan(() => ubahProdukMaster(ambilDb(), pelaku, kode, cek.data));
    },

    async konfirmasi(pelaku, kode, isi) {
      if (!(await bolehMst(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanKonfirmasi, isi);
      if (!cek.ok) return cek;
      return jalankan(() => konfirmasiChecklistProduk(ambilDb(), pelaku, kode, cek.data));
    },

    async ubahStatus(pelaku, kode, isi) {
      if (!(await bolehMst(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUbahStatus, isi);
      if (!cek.ok) return cek;
      return jalankan(() => ubahStatusProdukMaster(ambilDb(), pelaku, kode, cek.data));
    },

    async ajukanHarga(pelaku, kode, isi) {
      if (!(await bolehMst(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUsulanHarga, isi);
      if (!cek.ok) return cek;
      return jalankan(() => ajukanHargaProduk(ambilDb(), pelaku, kode, cek.data), 201);
    },

    async putuskanHarga(pelaku, id, isi) {
      if (!(await bolehMst(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanKeputusanHarga, isi);
      if (!cek.ok) return cek;
      return jalankan(() => putuskanHargaProduk(ambilDb(), pelaku, id, cek.data));
    },
  };
}
