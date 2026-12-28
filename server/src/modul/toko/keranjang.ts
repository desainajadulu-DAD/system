import type { MetodeBayarToko, ProdukToko, ProfilToko } from "@/kontrak/toko/kontrak";

/**
 * Logika keranjang toko online (TASK-130). Murni, tanpa basis data, dipakai layar dan nanti server
 * (TASK-135) agar aturan harga dan syarat checkout sama di kedua sisi. Harga di layar hanya
 * perkiraan; harga sah selalu dihitung ulang server saat checkout.
 */

export interface BarisKeranjang {
  id: string;
  kodeProduk: string;
  idVarian?: string;
  jumlah: number;
  /** kode opsi → kode pilihan. */
  opsi: Record<string, string>;
  catatan: string | null;
}

export type MasalahBaris = "TIDAK_BISA_DIBELI" | "OPSI_WAJIB_KOSONG" | "OPSI_TIDAK_DIKENAL" | "JUMLAH_TIDAK_VALID";

export const PESAN_MASALAH: Record<MasalahBaris, string> = {
  TIDAK_BISA_DIBELI: "Produk ini hanya bisa diminta penawaran.",
  OPSI_WAJIB_KOSONG: "Pilihan wajib belum diisi.",
  OPSI_TIDAK_DIKENAL: "Pilihan tidak tersedia lagi. Pilih ulang.",
  JUMLAH_TIDAK_VALID: "Jumlah harus angka bulat minimal 1.",
};

export interface BarisTerhitung {
  baris: BarisKeranjang;
  produk: ProdukToko | null;
  labelOpsi: { nama: string; pilihan: string }[];
  hargaSatuanRp: number | null;
  subtotalRp: number | null;
  masalah: MasalahBaris[];
}

export interface RingkasanKeranjang {
  siapBeli: BarisTerhitung[];
  penawaran: BarisTerhitung[];
  /** Baris yang produknya sudah tidak ada di katalog. */
  hilang: BarisTerhitung[];
  subtotalRp: number;
}

export const JUMLAH_MAKSIMAL = 100_000;

/** Harga satu unit dengan opsi terpilih; `null` bila harga atau pilihan wajib belum lengkap. */
export function hargaSatuan(
  produk: ProdukToko,
  opsiTerpilih: Record<string, string>,
): { hargaRp: number | null; masalah: MasalahBaris[] } {
  const masalah: MasalahBaris[] = [];
  let tambahan = 0;
  let lengkap = produk.hargaRp !== null;
  for (const [kodeOpsi, kodePilihan] of Object.entries(opsiTerpilih)) {
    const opsi = produk.opsi.find((o) => o.kode === kodeOpsi);
    if (!opsi?.pilihan.some((p) => p.kode === kodePilihan)) masalah.push("OPSI_TIDAK_DIKENAL");
  }
  for (const opsi of produk.opsi) {
    const kodePilihan = opsiTerpilih[opsi.kode];
    const pilihan = opsi.pilihan.find((p) => p.kode === kodePilihan);
    if (pilihan === undefined) {
      if (opsi.wajib) {
        masalah.push("OPSI_WAJIB_KOSONG");
        lengkap = false;
      }
      continue;
    }
    if (pilihan.tambahanRp === null) lengkap = false;
    else tambahan += pilihan.tambahanRp;
  }
  const unik = [...new Set(masalah)];
  if (!lengkap || unik.length > 0 || produk.hargaRp === null) return { hargaRp: null, masalah: unik };
  return { hargaRp: produk.hargaRp + tambahan, masalah: [] };
}

export function labelOpsi(
  produk: ProdukToko,
  opsiTerpilih: Record<string, string>,
): { nama: string; pilihan: string }[] {
  return produk.opsi.flatMap((opsi) => {
    const pilihan = opsi.pilihan.find((p) => p.kode === opsiTerpilih[opsi.kode]);
    return pilihan ? [{ nama: opsi.nama, pilihan: pilihan.nama }] : [];
  });
}

function jumlahSah(jumlah: number): boolean {
  return Number.isInteger(jumlah) && jumlah >= 1 && jumlah <= JUMLAH_MAKSIMAL;
}

export function hitungBaris(baris: BarisKeranjang, produk: ProdukToko | undefined): BarisTerhitung {
  if (produk === undefined) {
    return { baris, produk: null, labelOpsi: [], hargaSatuanRp: null, subtotalRp: null, masalah: [] };
  }
  const label = labelOpsi(produk, baris.opsi);
  if (!produk.bisaDibeli) {
    return { baris, produk, labelOpsi: label, hargaSatuanRp: null, subtotalRp: null, masalah: ["TIDAK_BISA_DIBELI"] };
  }
  const { hargaRp, masalah } = hargaSatuan(produk, baris.opsi);
  const semua: MasalahBaris[] = jumlahSah(baris.jumlah) ? masalah : [...masalah, "JUMLAH_TIDAK_VALID"];
  const subtotalRp = hargaRp !== null && semua.length === 0 ? hargaRp * baris.jumlah : null;
  return { baris, produk, labelOpsi: label, hargaSatuanRp: hargaRp, subtotalRp, masalah: semua };
}

export function hitungKeranjang(daftar: readonly BarisKeranjang[], katalog: readonly ProdukToko[]): RingkasanKeranjang {
  const peta = new Map(katalog.map((p) => [p.kode, p]));
  const hasil: RingkasanKeranjang = { siapBeli: [], penawaran: [], hilang: [], subtotalRp: 0 };
  for (const baris of daftar) {
    const terhitung = hitungBaris(baris, peta.get(baris.kodeProduk));
    if (terhitung.produk === null) hasil.hilang.push(terhitung);
    else if (terhitung.produk.bisaDibeli) hasil.siapBeli.push(terhitung);
    else hasil.penawaran.push(terhitung);
  }
  hasil.subtotalRp = hasil.siapBeli.reduce((t, b) => t + (b.subtotalRp ?? 0), 0);
  return hasil;
}

/** Metode bayar yang boleh dipilih: hanya transfer dan QRIS (T12); di produksi hanya yang sudah diatur. */
export function metodeTersedia(profil: ProfilToko): MetodeBayarToko[] {
  if (profil.mode === "DEMO") return ["TRANSFER", "QRIS"];
  const daftar: MetodeBayarToko[] = [];
  if (profil.transfer !== null) daftar.push("TRANSFER");
  if (profil.qris !== null) daftar.push("QRIS");
  return daftar;
}

/** Alasan checkout belum bisa dilakukan; kosong berarti boleh lanjut. */
export function syaratCheckout(profil: ProfilToko, ringkasan: RingkasanKeranjang): string[] {
  if (!profil.checkoutTerbuka) return [...profil.alasanCheckoutTertutup];
  const alasan: string[] = [];
  if (metodeTersedia(profil).length === 0) alasan.push("Rekening bank atau QRIS resmi belum diatur.");
  if (ringkasan.siapBeli.length === 0) alasan.push("Keranjang belum berisi produk siap beli.");
  if (ringkasan.siapBeli.some((b) => b.masalah.length > 0)) alasan.push("Lengkapi pilihan wajib di keranjang.");
  if (ringkasan.hilang.length > 0) alasan.push("Hapus produk yang sudah tidak tersedia.");
  return alasan;
}
