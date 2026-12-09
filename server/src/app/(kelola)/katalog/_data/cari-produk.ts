import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import type { ProdukKelola } from "@/kontrak/master-produk/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { repositoriMasterProduk } from "./repositori-master-produk";

/**
 * Alamat layar memakai kode produk (`/katalog/P04`) agar mudah dibaca dan dibagikan; repositori dan API memakai id.
 * Kode dicari tanpa membedakan huruf besar dan kecil.
 */
export async function produkMenurutKode(pelaku: Pelaku, kode: string): Promise<HasilApi<ProdukKelola>> {
  const daftar = await repositoriMasterProduk().daftar(pelaku);
  if (!daftar.ok) return daftar;
  const dicari = decodeURIComponent(kode).trim().toUpperCase();
  const produk = daftar.data.find((p) => p.kode === dicari);
  return produk === undefined ? gagal("TIDAK_DITEMUKAN", "Produk tidak ditemukan.") : berhasil(produk);
}
