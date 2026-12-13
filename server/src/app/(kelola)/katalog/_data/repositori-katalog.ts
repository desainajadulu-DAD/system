import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, type Sinkron } from "@/contoh/repositori";
import {
  skemaPermintaanKeputusanHarga,
  skemaPermintaanKonfirmasi,
  skemaPermintaanUbahProduk,
  skemaPermintaanUbahStatus,
  skemaPermintaanUsulanHarga,
  type DetailProduk,
  type PermintaanKeputusanHarga,
  type PermintaanKonfirmasi,
  type PermintaanUbahProduk,
  type PermintaanUbahStatus,
  type PermintaanUsulanHarga,
  type Produk,
  type RingkasanProduk,
  type Satuan,
  type UsulanHarga,
} from "@/kontrak/master/kontrak";
import { buatProdukAwal, DATA_SATUAN } from "@/modul/master/data-awal";
import {
  ajukanHarga,
  bolehLihatKatalog,
  detailProduk,
  konfirmasiButir,
  putuskanHarga,
  ringkasProduk,
  ubahProduk,
  ubahStatus,
} from "@/modul/master/katalog";
import { GalatToko } from "@/modul/toko/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriKatalogServer } from "./repositori-katalog-server";

/**
 * Repositori katalog dan harga. Sumber `contoh`: data awal di memori (tahap frontend TASK-023, juga untuk tes).
 * Sumber `api`: layanan server `/api/v1/master/*` (TASK-019 sampai TASK-021), lihat `repositori-katalog-server.ts`.
 * Aturan keduanya sama, dari `src/modul/master/katalog.ts`.
 */
export interface RepositoriKatalog {
  satuan(pelaku: Pelaku): Promise<HasilApi<Satuan[]>>;
  daftar(pelaku: Pelaku): Promise<HasilApi<{ produk: RingkasanProduk[]; usulanMenunggu: UsulanHarga[] }>>;
  detail(pelaku: Pelaku, kode: string): Promise<HasilApi<DetailProduk>>;
  ubah(pelaku: Pelaku, kode: string, isi: PermintaanUbahProduk): Promise<HasilApi<DetailProduk>>;
  konfirmasi(pelaku: Pelaku, kode: string, isi: PermintaanKonfirmasi): Promise<HasilApi<DetailProduk>>;
  ubahStatus(pelaku: Pelaku, kode: string, isi: PermintaanUbahStatus): Promise<HasilApi<DetailProduk>>;
  ajukanHarga(pelaku: Pelaku, kode: string, isi: PermintaanUsulanHarga): Promise<HasilApi<UsulanHarga>>;
  putuskanHarga(pelaku: Pelaku, id: string, isi: PermintaanKeputusanHarga): Promise<HasilApi<UsulanHarga>>;
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriKatalog}. */
export function buatRepositoriKatalogContoh(sekarang: () => Date = () => new Date()): RepositoriKatalog {
  const produk = new Map<string, Produk>(buatProdukAwal().map((p) => [p.kode, p]));
  const usulan: UsulanHarga[] = [];
  const kunciTerpakai = new Map<string, unknown>();

  const tanggal = (): string => tanggalWib(sekarang());
  const waktu = (): string => waktuWib(sekarang());
  const riwayat = (kode: string): UsulanHarga[] => usulan.filter((u) => u.kodeProduk === kode);

  function jalankan<T>(kerja: () => T): HasilApi<T> {
    try {
      return berhasil(kerja());
    } catch (e) {
      if (e instanceof GalatToko) return gagal(e.kode, e.message);
      throw e;
    }
  }

  /** Kiriman ulang dengan kunci yang sama mengembalikan hasil pertama tanpa mengubah apa pun. */
  function sekali<T>(kunci: string, kerja: () => HasilApi<T>): HasilApi<T> {
    if (kunciTerpakai.has(kunci)) return berhasil(structuredClone(kunciTerpakai.get(kunci) as T));
    const hasil = kerja();
    if (hasil.ok) kunciTerpakai.set(kunci, structuredClone(hasil.data));
    return hasil;
  }

  function denganProduk<T>(pelaku: Pelaku, kode: string, kerja: (p: Produk) => HasilApi<T>): HasilApi<T> {
    if (!bolehLihatKatalog(pelaku.peran)) return gagal("AKSES_DITOLAK");
    const p = produk.get(kode);
    if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Produk tidak ditemukan di katalog.");
    return kerja(p);
  }

  /** Simpan produk hasil aturan lalu kembalikan detailnya. */
  function simpanProduk(kerja: () => Produk): HasilApi<DetailProduk> {
    return jalankan(() => {
      const baru = kerja();
      produk.set(baru.kode, baru);
      return structuredClone(detailProduk(baru, riwayat(baru.kode), tanggal()));
    });
  }

  const sinkron: Sinkron<RepositoriKatalog> = {
    satuan: (pelaku) =>
      bolehLihatKatalog(pelaku.peran) ? berhasil(structuredClone([...DATA_SATUAN])) : gagal("AKSES_DITOLAK"),

    daftar(pelaku) {
      if (!bolehLihatKatalog(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const hari = tanggal();
      return berhasil(
        structuredClone({
          produk: [...produk.values()].map((p) => ringkasProduk(p, riwayat(p.kode), hari)),
          usulanMenunggu: usulan.filter((u) => u.status === "MENUNGGU_PERSETUJUAN"),
        }),
      );
    },

    detail: (pelaku, kode) =>
      denganProduk(pelaku, kode, (p) => berhasil(structuredClone(detailProduk(p, riwayat(kode), tanggal())))),

    ubah(pelaku, kode, isi) {
      const cek = periksaIsi(skemaPermintaanUbahProduk, isi);
      if (!cek.ok) return cek;
      return denganProduk(pelaku, kode, (p) =>
        sekali(cek.data.kunciIdempotensi, () =>
          simpanProduk(() => ubahProduk(p, cek.data, riwayat(kode), pelaku, waktu(), tanggal())),
        ),
      );
    },

    konfirmasi(pelaku, kode, isi) {
      const cek = periksaIsi(skemaPermintaanKonfirmasi, isi);
      if (!cek.ok) return cek;
      return denganProduk(pelaku, kode, (p) =>
        sekali(cek.data.kunciIdempotensi, () => simpanProduk(() => konfirmasiButir(p, cek.data, pelaku, waktu()))),
      );
    },

    ubahStatus(pelaku, kode, isi) {
      const cek = periksaIsi(skemaPermintaanUbahStatus, isi);
      if (!cek.ok) return cek;
      return denganProduk(pelaku, kode, (p) =>
        sekali(cek.data.kunciIdempotensi, () =>
          simpanProduk(() => ubahStatus(p, cek.data, riwayat(kode), pelaku, waktu(), tanggal())),
        ),
      );
    },

    ajukanHarga(pelaku, kode, isi) {
      const cek = periksaIsi(skemaPermintaanUsulanHarga, isi);
      if (!cek.ok) return cek;
      return denganProduk(pelaku, kode, (p) =>
        sekali(cek.data.kunciIdempotensi, () =>
          jalankan(() => {
            const baru = ajukanHarga(p, riwayat(kode), cek.data, pelaku, waktu(), tanggal());
            usulan.push(baru);
            return structuredClone(baru);
          }),
        ),
      );
    },

    putuskanHarga(pelaku, id, isi) {
      const cek = periksaIsi(skemaPermintaanKeputusanHarga, isi);
      if (!cek.ok) return cek;
      const i = usulan.findIndex((u) => u.id === id);
      if (i < 0) return gagal("TIDAK_DITEMUKAN", "Usulan harga tidak ditemukan.");
      const lama = usulan[i];
      return denganProduk(pelaku, lama.kodeProduk, (p) =>
        sekali(cek.data.kunciIdempotensi, () =>
          jalankan(() => {
            const baru = putuskanHarga(p, lama, cek.data, pelaku, waktu());
            usulan[i] = baru;
            return structuredClone(baru);
          }),
        ),
      );
    },
  };
  return jadikanJanji<RepositoriKatalog>(sinkron);
}

/** Repositori yang dipakai layar, sesuai `NEXT_PUBLIC_SUMBER_DATA`. */
export function repositoriKatalog(): RepositoriKatalog {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriKatalogServer();
  return simpanGlobal("dad:repositori-katalog", () => buatRepositoriKatalogContoh());
}
