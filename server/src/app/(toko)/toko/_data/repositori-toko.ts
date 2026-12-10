import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import contohProfil from "@/kontrak/toko/contoh/profil-demo.json";
import {
  skemaKategoriToko,
  skemaProdukToko,
  skemaProfilToko,
  type KategoriToko,
  type ProdukToko,
  type ProfilToko,
} from "@/kontrak/toko/kontrak";

/**
 * Repositori toko untuk tahap frontend (TASK-130): membaca data contoh kontrak `toko`
 * (`profil-demo.json`, `katalog-berhasil.json`) yang sudah lolos skema. Di TASK-134 isi fungsi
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
