import type { Produk, UsulanHarga } from "@/kontrak/master/kontrak";
import type { KategoriToko, ProdukToko, ProfilToko } from "@/kontrak/toko/kontrak";
import type { PengaturanToko, ProdukTokoStaf } from "@/kontrak/toko-pengaturan/kontrak";
import { teksEstimasi } from "@/modul/master/katalog";

/**
 * Katalog dan profil toko untuk pelanggan (TASK-134 backend bagian 2). Fungsi murni: data staf (pengaturan
 * dan produk toko) diubah ke bentuk kontrak publik `toko`.
 *
 * - Hanya produk yang AKTIF di katalog, ditampilkan staf, dan punya ringkasan serta deskripsi yang muncul.
 * - Harga hanya dari daftar harga yang disetujui Owner. Checkout memakai satu harga satuan, jadi harga hanya
 *   diisi bila daftar harga berlaku berisi tepat satu tingkat untuk semua jumlah. Harga bertingkat (per varian
 *   atau per jumlah) tidak diubah menjadi satu angka; produk itu belum bisa dibeli langsung.
 * - Alasan "belum bisa dibeli" memakai bahasa pelanggan; alasan internal (status katalog, penanda tampil)
 *   tidak pernah sampai ke pelanggan karena produknya tidak ditampilkan.
 */

export const ALASAN_PUBLIK = {
  penawaran: "Pekerjaan custom: harga ditetapkan lewat penawaran.",
  hargaBelum: "Harga belum diatur admin.",
  hargaBertingkat: "Harga bergantung pada ukuran atau jumlah: minta penawaran untuk harga pesanan Anda.",
  minimalPesan: "Ada jumlah minimal pesanan: minta penawaran untuk pesanan Anda.",
  aturanBayarBelum: "Aturan bayar belum diatur admin.",
  opsiBelumBerharga: "Harga sebagian pilihan belum diatur admin.",
  checkoutTertutup: "Pemesanan online sedang ditutup. Hubungi kami lewat WhatsApp.",
} as const;

/** Harga satuan tunggal dari daftar harga berlaku; `null` bila belum ada atau bertingkat. */
export function hargaSatuanTunggal(berlaku: UsulanHarga | null): number | null {
  if (berlaku?.tingkat.length !== 1) return null;
  const [t] = berlaku.tingkat;
  return t.jumlahMin === 1 && t.jumlahMaks === null ? t.hargaRp : null;
}

/**
 * Satu tingkat harga yang baru berlaku mulai jumlah tertentu (MOQ). Kontrak checkout belum membawa jumlah
 * minimal, jadi produk ini belum dijual langsung agar pelanggan tidak memesan di bawah MOQ.
 */
function adaMinimalPesan(berlaku: UsulanHarga): boolean {
  return berlaku.tingkat.length === 1 && berlaku.tingkat[0].jumlahMin > 1;
}

/** Kode kategori publik dari nama kategori katalog, misalnya "Produk Fabrikasi" → `PRODUK_FABRIKASI`. */
export function kodeKategori(nama: string): string {
  const kode = nama
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return kode === "" ? "LAINNYA" : kode;
}

export function tampilUntukPelanggan(p: ProdukTokoStaf): boolean {
  return p.tampilDiToko && p.statusKatalog === "AKTIF" && p.ringkasan !== null && p.deskripsi !== null;
}

export interface SumberProdukPublik {
  staf: ProdukTokoStaf;
  katalog: Produk;
  /** Daftar harga yang berlaku hari ini; `null` bila belum ada yang disetujui. */
  berlaku: UsulanHarga | null;
  /** Simbol satuan jual, misalnya `m²`; `null` bila belum diatur. */
  satuan: string | null;
}

export function produkPublik(s: SumberProdukPublik, pengaturan: PengaturanToko): ProdukToko {
  const { staf } = s;
  const hargaRp = staf.jenisJual === "SIAP_BELI" ? hargaSatuanTunggal(s.berlaku) : null;
  const alasan: string[] = [];
  if (staf.jenisJual === "PENAWARAN") alasan.push(ALASAN_PUBLIK.penawaran);
  else {
    if (s.berlaku === null) alasan.push(ALASAN_PUBLIK.hargaBelum);
    else if (hargaRp === null)
      alasan.push(adaMinimalPesan(s.berlaku) ? ALASAN_PUBLIK.minimalPesan : ALASAN_PUBLIK.hargaBertingkat);
    if (staf.aturanBayar === null) alasan.push(ALASAN_PUBLIK.aturanBayarBelum);
    if (staf.opsi.some((o) => o.wajib && o.pilihan.some((x) => x.tambahanRp === null))) {
      alasan.push(ALASAN_PUBLIK.opsiBelumBerharga);
    }
    if (!pengaturan.checkoutTerbuka) alasan.push(ALASAN_PUBLIK.checkoutTertutup);
  }
  return {
    kode: staf.kode,
    nama: staf.nama,
    kategoriKode: kodeKategori(staf.kategori),
    jalur: staf.jalur,
    jenisJual: staf.jenisJual,
    ringkasan: staf.ringkasan ?? "",
    deskripsi: staf.deskripsi ?? "",
    foto: staf.foto.map((f) => ({ url: f.url, alt: f.alt })),
    hargaRp,
    satuan: s.satuan,
    opsi: staf.opsi,
    varian: s.katalog.varian
      .filter((v) => v.aktif)
      .map(({ id, nama, moq, kelipatan }) => ({
        id,
        nama,
        moq,
        kelipatan,
        tingkat:
          staf.jenisJual === "SIAP_BELI" && s.berlaku?.status === "DISETUJUI"
            ? s.berlaku.tingkat
                .filter((t) => t.idVarian === id)
                .map(({ jumlahMin, jumlahMaks, hargaRp }) => ({ jumlahMin, jumlahMaks, hargaRp }))
            : [],
      })),
    estimasiPengerjaan: s.katalog.estimasi === null ? null : teksEstimasi(s.katalog.estimasi),
    kebutuhanBerkas: staf.kebutuhanBerkas,
    aturanBayar: staf.aturanBayar,
    bisaDibeli: alasan.length === 0,
    alasanTidakBisaDibeli: alasan,
    demo: pengaturan.checkout.mode === "DEMO",
  };
}

/** Kategori yang punya produk tampil, urut kemunculan pertama. */
export function kategoriPublik(
  produk: readonly ProdukToko[],
  namaKategori: ReadonlyMap<string, string>,
): KategoriToko[] {
  const hasil = new Map<string, KategoriToko>();
  for (const p of produk) {
    if (!hasil.has(p.kategoriKode)) {
      hasil.set(p.kategoriKode, {
        kode: p.kategoriKode,
        nama: namaKategori.get(p.kategoriKode) ?? p.kategoriKode,
        jalur: p.jalur,
      });
    }
  }
  return [...hasil.values()];
}

/** Profil publik dari pengaturan toko. Nilai yang belum diatur tetap `null`; tidak ada nilai pengganti. */
export function profilPublik(p: PengaturanToko, kebijakanTersedia: boolean): ProfilToko {
  return {
    mode: p.checkout.mode,
    nama: p.identitasKontak.nama,
    keterangan: p.identitasKontak.keterangan,
    kontak: {
      whatsapp: p.identitasKontak.whatsapp,
      email: p.identitasKontak.email,
      alamat: p.identitasKontak.alamat,
      jamOperasional: p.identitasKontak.jamOperasional,
      tautanPeta: p.identitasKontak.tautanPeta,
    },
    transfer: p.pembayaran.transfer,
    qris: p.pembayaran.qris,
    pengambilan: p.pengambilan,
    batasWaktuBayarJam: p.pembayaran.batasWaktuBayarJam,
    batasUnggah: p.unggahan,
    kebijakanTersedia,
    checkoutTerbuka: p.checkoutTerbuka,
    alasanCheckoutTertutup: p.alasanCheckoutTertutup,
  };
}
