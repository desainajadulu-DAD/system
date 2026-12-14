import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaProdukToko, skemaProfilToko, type KategoriToko, type ProdukToko, type ProfilToko } from "@/kontrak/toko/kontrak";
import { hargaBerlaku } from "@/modul/master/katalog";
import { bacaRiwayatHarga } from "@/modul/master/baca-harga";
import { bacaProduk } from "@/modul/master/produk";
import { buatGalat } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { kategoriPublik, kodeKategori, produkPublik, profilPublik, tampilUntukPelanggan } from "./katalog-publik";
import { bacaDataPengaturanToko, bacaProdukToko, KEBIJAKAN_TOKO_TERSEDIA } from "./layanan-pengaturan-toko";

/**
 * Layanan toko untuk pelanggan (TASK-134 backend bagian 2): profil, katalog, dan detail produk dari basis data.
 * Tanpa login; tidak ada data internal (status katalog, pengubah, izin foto) yang ikut keluar.
 */

/** GET /api/v1/toko/profil. */
export async function profilTokoPublik(db: Kysely<Basisdata>): Promise<ProfilToko> {
  const { pengaturan } = await bacaDataPengaturanToko(db);
  return skemaProfilToko.parse(profilPublik(pengaturan, KEBIJAKAN_TOKO_TERSEDIA));
}

/** GET /api/v1/toko/katalog: kategori dan produk yang tampil untuk pelanggan, urut kode produk. */
export async function katalogTokoPublik(
  db: Kysely<Basisdata>,
  sekarang = new Date(),
): Promise<{ kategori: KategoriToko[]; produk: ProdukToko[] }> {
  const staf = (await bacaProdukToko(db, sekarang)).filter(tampilUntukPelanggan);
  if (staf.length === 0) return { kategori: [], produk: [] };
  const { pengaturan } = await bacaDataPengaturanToko(db);
  const katalog = new Map((await bacaProduk(db)).map((b) => [b.produk.kode, b]));
  const harga = await bacaRiwayatHarga(db, { produkId: [...katalog.values()].map((b) => b.id) });
  const simbol = new Map((await db.selectFrom("satuan").select(["kode", "simbol"]).execute()).map((s) => [s.kode, s.simbol]));
  const tanggal = tanggalWib(sekarang);

  const produk = staf.flatMap((s) => {
    const baris = katalog.get(s.kode);
    if (baris === undefined) return [];
    const satuan = baris.produk.satuanJual === null ? null : (simbol.get(baris.produk.satuanJual) ?? null);
    const berlaku = hargaBerlaku(harga.get(baris.id) ?? [], tanggal);
    return [skemaProdukToko.parse(produkPublik({ staf: s, katalog: baris.produk, berlaku, satuan }, pengaturan))];
  });
  const namaKategori = new Map(staf.map((s) => [kodeKategori(s.kategori), s.kategori]));
  return { kategori: kategoriPublik(produk, namaKategori), produk };
}

/** GET /api/v1/toko/katalog/{kode}: hanya produk yang tampil untuk pelanggan. */
export async function detailProdukTokoPublik(db: Kysely<Basisdata>, kode: string, sekarang = new Date()): Promise<ProdukToko> {
  const produk = (await katalogTokoPublik(db, sekarang)).produk.find((p) => p.kode === kode);
  if (produk === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Produk tidak ditemukan.");
  return produk;
}
