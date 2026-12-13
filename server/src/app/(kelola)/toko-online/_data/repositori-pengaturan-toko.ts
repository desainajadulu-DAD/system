import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohPengaturan from "@/kontrak/toko-pengaturan/contoh/pengaturan-berhasil.json";
import contohProduk from "@/kontrak/toko-pengaturan/contoh/produk-berhasil.json";
import {
  skemaPengaturanToko,
  skemaPermintaanUbahPengaturanToko,
  skemaPermintaanUbahProdukToko,
  skemaProdukTokoStaf,
  type PengaturanToko,
  type PermintaanUbahPengaturanToko,
  type PermintaanUbahProdukToko,
  type ProdukTokoStaf,
  type RiwayatPengaturanToko,
} from "@/kontrak/toko-pengaturan/kontrak";
import { GalatToko } from "@/modul/toko/galat";
import {
  alasanProdukTidakBisaDibeli,
  bolehLihatPengaturanToko,
  ubahPengaturanToko,
  ubahProdukToko,
  type KonteksProdukToko,
} from "@/modul/toko/pengaturan-toko";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPengaturanTokoServer } from "./repositori-pengaturan-toko-server";

export interface DataPengaturanToko {
  pengaturan: PengaturanToko;
  riwayat: RiwayatPengaturanToko[];
}

/**
 * Repositori pengaturan dan produk toko (TASK-134). Pada data contoh, data awal dari contoh kontrak
 * `toko-pengaturan` dan aturan dari `src/modul/toko/pengaturan-toko.ts`; pada sumber `api` dipenuhi layanan
 * server (`repositori-pengaturan-toko-server.ts`) tanpa mengubah layar.
 */
export interface RepositoriPengaturanToko {
  pengaturan(pelaku: Pelaku): Promise<HasilApi<DataPengaturanToko>>;
  ubahPengaturan(pelaku: Pelaku, isi: PermintaanUbahPengaturanToko): Promise<HasilApi<DataPengaturanToko>>;
  daftarProduk(pelaku: Pelaku): Promise<HasilApi<ProdukTokoStaf[]>>;
  detailProduk(pelaku: Pelaku, kode: string): Promise<HasilApi<ProdukTokoStaf>>;
  ubahProduk(pelaku: Pelaku, kode: string, isi: PermintaanUbahProdukToko): Promise<HasilApi<ProdukTokoStaf>>;
}

/** Teks syarat, pembatalan, dan refund belum diisi Owner (keputusan T6 terbuka). */
const KEBIJAKAN_TERSEDIA = false;
/** DP minimal dari pengaturan sistem `dp_persen` (5000 bp = 50%); server membacanya dari tabel pengaturan. */
const DP_MINIMAL_BP = 5000;

export function buatRepositoriPengaturanTokoContoh(sekarang: () => Date = () => new Date()): RepositoriPengaturanToko {
  let pengaturan = skemaPengaturanToko.parse(contohPengaturan.pengaturan);
  const riwayat: RiwayatPengaturanToko[] = [];
  const produk = new Map(contohProduk.produk.map((p) => [p.kode, skemaProdukTokoStaf.parse(p)]));
  /** Kunci idempotensi yang sudah dipakai; kiriman ulang mengembalikan keadaan sekarang tanpa perubahan. */
  const kunciTerpakai = new Set<string>();

  const konteks = (): KonteksProdukToko => ({
    checkoutTerbuka: pengaturan.checkoutTerbuka,
    dpMinimalBp: DP_MINIMAL_BP,
  });
  const salinPengaturan = (): DataPengaturanToko => structuredClone({ pengaturan, riwayat });

  function jalankan<T>(kerja: () => T): HasilApi<T> {
    try {
      return berhasil(kerja());
    } catch (e) {
      if (e instanceof GalatToko) return gagal(e.kode, e.message);
      throw e;
    }
  }

  const sinkron: Sinkron<RepositoriPengaturanToko> = {
    pengaturan(pelaku) {
      if (!bolehLihatPengaturanToko(pelaku.peran)) return gagal("AKSES_DITOLAK");
      return berhasil(salinPengaturan());
    },

    ubahPengaturan(pelaku, isi) {
      const cek = periksaIsi(skemaPermintaanUbahPengaturanToko, isi);
      if (!cek.ok) return cek;
      if (!bolehLihatPengaturanToko(pelaku.peran)) return gagal("AKSES_DITOLAK");
      if (kunciTerpakai.has(cek.data.kunciIdempotensi)) return berhasil(salinPengaturan());
      return jalankan(() => {
        const hasil = ubahPengaturanToko(pengaturan, riwayat, cek.data, pelaku, waktuWib(sekarang()), KEBIJAKAN_TERSEDIA);
        pengaturan = skemaPengaturanToko.parse(hasil.pengaturan);
        riwayat.unshift(hasil.entri);
        kunciTerpakai.add(cek.data.kunciIdempotensi);
        // Status checkout memengaruhi alasan "tidak bisa dibeli" di semua produk.
        for (const [kode, p] of produk)
          produk.set(kode, {
            ...p,
            alasanTidakBisaDibeli: alasanProdukTidakBisaDibeli(p, konteks()),
          });
        return salinPengaturan();
      });
    },

    daftarProduk(pelaku) {
      if (!bolehLihatPengaturanToko(pelaku.peran)) return gagal("AKSES_DITOLAK");
      return berhasil(structuredClone([...produk.values()]));
    },

    detailProduk(pelaku, kode) {
      if (!bolehLihatPengaturanToko(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const p = produk.get(kode);
      return p ? berhasil(structuredClone(p)) : gagal("TIDAK_DITEMUKAN");
    },

    ubahProduk(pelaku, kode, isi) {
      const cek = periksaIsi(skemaPermintaanUbahProdukToko, isi);
      if (!cek.ok) return cek;
      if (!bolehLihatPengaturanToko(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const lama = produk.get(kode);
      if (!lama) return gagal("TIDAK_DITEMUKAN");
      if (kunciTerpakai.has(cek.data.kunciIdempotensi)) return berhasil(structuredClone(lama));
      return jalankan(() => {
        const baru = skemaProdukTokoStaf.parse(ubahProdukToko(lama, cek.data, pelaku, waktuWib(sekarang()), konteks()));
        produk.set(kode, baru);
        kunciTerpakai.add(cek.data.kunciIdempotensi);
        return structuredClone(baru);
      });
    },
  };
  return jadikanJanji(sinkron);
}

/** Repositori sesuai sumber data: data contoh pada `contoh`, layanan server dan basis data pada `api`. */
export function repositoriPengaturanToko(): RepositoriPengaturanToko {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPengaturanTokoServer();
  return simpanGlobal("dad:repositori-pengaturan-toko", () => buatRepositoriPengaturanTokoContoh());
}
