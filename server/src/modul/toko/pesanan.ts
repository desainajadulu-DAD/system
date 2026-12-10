import type {
  AturanBayar,
  PermintaanCheckout,
  PesananToko,
  ProdukToko,
  ProfilToko,
} from "@/kontrak/toko/kontrak";
import { GalatToko } from "./galat";
import { hitungBaris, metodeTersedia } from "./keranjang";
import { samarkanWhatsApp } from "./pembayaran";

export { GalatToko };

export interface KonteksPesanan {
  katalog: readonly ProdukToko[];
  profil: ProfilToko;
  nomor: string;
  waktu: Date;
}

/**
 * Menentukan aturan bayar satu pesanan. Semua baris harus berbagi aturan yang sama; pesanan campuran
 * (penuh dan DP) dipecah pelanggan menjadi dua checkout. Pesanan ber-DP belum didukung di checkout
 * langsung karena pembulatan nominal DP menunggu keputusan N4; DP berjalan lewat penawaran.
 */
function aturanPesanan(daftar: readonly ProdukToko[]): AturanBayar {
  const aturan = daftar.map((p) => p.aturanBayar);
  const pertama = aturan.at(0);
  if (pertama === undefined || pertama === null || aturan.some((a) => JSON.stringify(a) !== JSON.stringify(pertama))) {
    throw new GalatToko("VALIDASI_GAGAL", "Produk dengan aturan bayar berbeda harus dipesan terpisah.");
  }
  if (pertama.jenis !== "PENUH") {
    throw new GalatToko("PRODUK_TIDAK_BISA_DIBELI", "Produk ber-DP dipesan lewat penawaran.");
  }
  return pertama;
}

/**
 * Membuat pesanan berstatus menunggu pembayaran dengan salinan harga (aturan yang sama dipakai
 * server di TASK-135). Harga selalu dari katalog, tidak pernah dari browser.
 */
export function buatPesanan(permintaan: PermintaanCheckout, konteks: KonteksPesanan): PesananToko {
  const { katalog, profil, nomor, waktu } = konteks;
  if (!profil.checkoutTerbuka || !metodeTersedia(profil).includes(permintaan.metodeBayar)) {
    throw new GalatToko("CHECKOUT_TERTUTUP");
  }
  if (permintaan.caraAmbil === "KIRIM" && !profil.pengambilan.kirim) {
    throw new GalatToko("VALIDASI_GAGAL", "Pengiriman belum tersedia. Pilih ambil di tempat.");
  }
  const peta = new Map(katalog.map((p) => [p.kode, p]));
  const produkDipakai: ProdukToko[] = [];
  const baris = permintaan.baris.map((b) => {
    const produk = peta.get(b.kodeProduk);
    if (produk === undefined) throw new GalatToko("TIDAK_DITEMUKAN", `Produk ${b.kodeProduk} tidak ditemukan.`);
    if (!produk.bisaDibeli) {
      throw new GalatToko("PRODUK_TIDAK_BISA_DIBELI", `${produk.nama} belum bisa dibeli langsung. Silakan minta penawaran.`);
    }
    const opsi = Object.fromEntries(b.opsi.map((o) => [o.kodeOpsi, o.kodePilihan]));
    const hasil = hitungBaris({ id: b.kodeProduk, kodeProduk: b.kodeProduk, jumlah: b.jumlah, opsi, catatan: b.catatan }, produk);
    if (hasil.hargaSatuanRp === null || hasil.subtotalRp === null) {
      throw new GalatToko("VALIDASI_GAGAL", `Pilihan untuk ${produk.nama} belum lengkap.`);
    }
    produkDipakai.push(produk);
    return {
      kodeProduk: produk.kode,
      nama: produk.nama,
      opsi: hasil.labelOpsi,
      jumlah: b.jumlah,
      hargaSatuanRp: hasil.hargaSatuanRp,
      subtotalRp: hasil.subtotalRp,
      catatan: b.catatan,
    };
  });
  const aturan = aturanPesanan(produkDipakai);
  const totalRp = baris.reduce((t, b) => t + b.subtotalRp, 0);
  const batas =
    profil.batasWaktuBayarJam === null
      ? null
      : new Date(waktu.getTime() + profil.batasWaktuBayarJam * 3_600_000).toISOString();
  return {
    nomor,
    demo: profil.mode === "DEMO",
    dibuatPada: waktu.toISOString(),
    status: "MENUNGGU_DP",
    pelanggan: { nama: permintaan.pelanggan.nama, whatsappTersamar: samarkanWhatsApp(permintaan.pelanggan.whatsapp) },
    caraAmbil: permintaan.caraAmbil,
    baris,
    totalRp,
    tagihan: { aturan, nominalDimintaRp: totalRp, terverifikasiRp: 0, sisaRp: totalRp },
    pembayaran: {
      metode: permintaan.metodeBayar,
      statusBayar: "MENUNGGU_PEMBAYARAN",
      alasanDitolak: null,
      buktiDiunggahPada: null,
      batasWaktuBayar: batas,
    },
    instruksi:
      permintaan.metodeBayar === "TRANSFER"
        ? { metode: "TRANSFER", rekening: profil.transfer }
        : { metode: "QRIS", qris: profil.qris },
  };
}
