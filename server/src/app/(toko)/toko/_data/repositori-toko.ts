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

/**
 * Repositori toko untuk tahap frontend (TASK-130): membaca data contoh kontrak `toko`
 * yang sudah lolos skema (TASK-130 dan TASK-131). Di TASK-134 isi fungsi
 * diganti panggilan ke `/api/v1/toko/*` tanpa mengubah bentuk data.
 */

export async function bacaProfilToko(): Promise<ProfilToko> {
  return Promise.resolve(skemaProfilToko.parse(contohProfil.profil));
}

export async function bacaKatalogToko(): Promise<{ kategori: KategoriToko[]; produk: ProdukToko[] }> {
  return Promise.resolve({
    kategori: contohKatalog.kategori.map((k) => skemaKategoriToko.parse(k)),
    produk: contohKatalog.produk.map((p) => skemaProdukToko.parse(p)),
  });
}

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
