import { connection } from "next/server";
import { cache } from "react";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { ambilDb } from "@/db/koneksi";
import contohAkunBelum from "@/kontrak/toko/contoh/akun-program-belum-diatur.json";
import contohAkun from "@/kontrak/toko/contoh/akun-demo.json";
import contohBantuan from "@/kontrak/toko/contoh/bantuan-berhasil.json";
import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import contohPenawaranKedaluwarsa from "@/kontrak/toko/contoh/penawaran-kedaluwarsa.json";
import contohPenawaran from "@/kontrak/toko/contoh/penawaran-menunggu-persetujuan.json";
import contohProfil from "@/kontrak/toko/contoh/profil-demo.json";
import {
  skemaAkunToko,
  skemaKategoriToko,
  skemaPenawaranToko,
  skemaProdukToko,
  skemaProfilToko,
  skemaTopikBantuan,
  type AkunToko,
  type KategoriToko,
  type PenawaranToko,
  type ProdukToko,
  type ProfilToko,
  type TopikBantuan,
} from "@/kontrak/toko/kontrak";
import { katalogTokoPublik, profilTokoPublik } from "@/modul/toko/layanan-katalog-publik";

/**
 * Repositori toko pelanggan. Pada data contoh (TASK-130 dan TASK-131): data contoh kontrak `toko` yang sudah
 * lolos skema. Pada sumber `api` (TASK-134 bagian 2): profil, katalog, dan detail produk dibaca dari basis data
 * lewat layanan yang sama dengan `/api/v1/toko/*`, tanpa mengubah bentuk data. Penawaran, akun, dan bantuan
 * masih data contoh sampai task server masing-masing.
 * Pada sumber `api` halaman dibuat per permintaan (`connection()`), agar katalog selalu terbaru dan build
 * tidak membutuhkan basis data. Dibaca sekali per permintaan (`cache`).
 */

const sumberApi = (): boolean => konfigurasiDariEnv().sumber === "api";

export const bacaProfilToko = cache(async (): Promise<ProfilToko> => {
  if (!sumberApi()) return skemaProfilToko.parse(contohProfil.profil);
  await connection();
  return profilTokoPublik(ambilDb());
});

/** Halaman publik tidak menampilkan data contoh ketika profil produksi belum tersedia. */
export const profilEtalase = cache(async (): Promise<ProfilToko | null> => {
  if (!sumberApi()) return bacaProfilToko();
  await connection();
  const profil = await bacaProfilToko().catch(() => null);
  return profil?.mode === "PRODUKSI" ? profil : null;
});

export const bacaKatalogToko = cache(async (): Promise<{ kategori: KategoriToko[]; produk: ProdukToko[] }> => {
  if (!sumberApi()) {
    return {
      kategori: contohKatalog.kategori.map((k) => skemaKategoriToko.parse(k)),
      produk: contohKatalog.produk.map((p) => skemaProdukToko.parse(p)),
    };
  }
  await connection();
  if (!(await profilEtalase())) return { kategori: [], produk: [] };
  return katalogTokoPublik(ambilDb());
});

export async function cariProdukToko(kode: string): Promise<ProdukToko | undefined> {
  const { produk } = await bacaKatalogToko();
  return produk.find((p) => p.kode === kode);
}

export async function bacaDaftarPenawaranToko(): Promise<PenawaranToko[]> {
  return Promise.resolve(
    [contohPenawaran.penawaran, contohPenawaranKedaluwarsa.penawaran].map((p) => skemaPenawaranToko.parse(p)),
  );
}

export async function cariPenawaranToko(nomor: string): Promise<PenawaranToko | undefined> {
  return (await bacaDaftarPenawaranToko()).find((p) => p.nomor === nomor);
}

/** Varian `belum-diatur` memperlihatkan akun saat program member belum diatur admin (DEMO). */
export async function bacaAkunToko(varian: "demo" | "belum-diatur"): Promise<AkunToko> {
  return Promise.resolve(skemaAkunToko.parse(varian === "demo" ? contohAkun.akun : contohAkunBelum.akun));
}

export async function bacaBantuanToko(): Promise<TopikBantuan[]> {
  return Promise.resolve(contohBantuan.topik.map((t) => skemaTopikBantuan.parse(t)));
}
