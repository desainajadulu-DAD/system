import type { Produk, UsulanHarga } from "@/kontrak/master/kontrak";

/**
 * Kalkulator harga (TASK-021; F-020; MST-07, MST-08, R14). Fungsi murni tanpa basis data, dipakai server,
 * kasir, dan situs, agar hasilnya selalu sama.
 *
 * - Produk bersatuan jual `M2` (misalnya banner): luas dihitung dalam cm² bilangan bulat, harga = harga per m² ×
 *   luas cm² ÷ 10.000. Rentang harga dipilih dari luas dibulatkan ke atas ke m² penuh.
 * - Produk lain (lembar, pcs, blok, dan seterusnya): jumlah × harga satuan pada rentang jumlahnya.
 * - Jumlah di bawah MOQ atau tidak sesuai kelipatan order sesudah MOQ ditolak (`02-master-satuan.md` bagian 7).
 * - Produk tanpa harga disetujui tidak dihitung: "harga lewat penawaran" (MST-08).
 * - Tidak ada angka desimal: semua nilai rupiah dan ukuran bilangan bulat, pembagian dilakukan sekali di akhir.
 */

/**
 * Aturan pembulatan SEMENTARA: ke rupiah terdekat (setengah ke atas). Menunggu keputusan Owner N4
 * (`docs/keputusan-terbuka.md`); setelah diputuskan, nilai ini dipindah ke pengaturan sistem.
 */
export const PEMBULATAN_HARGA_SEMENTARA = "RUPIAH_TERDEKAT_SEMENTARA_N4" as const;

const CM2_PER_M2 = 10_000;

export type MasukanKalkulator =
  | { cara: "LUAS"; idVarian: string; lebarCm: number; tinggiCm: number; jumlah: number }
  | { cara: "JUMLAH"; idVarian: string; jumlah: number };

export type AlasanDitolak =
  | "HARGA_LEWAT_PENAWARAN"
  | "VARIAN_TIDAK_AKTIF"
  | "CARA_TIDAK_SESUAI"
  | "ANGKA_TIDAK_SAH"
  | "DI_BAWAH_MOQ"
  | "BUKAN_KELIPATAN"
  | "DI_LUAR_RENTANG";

export type HasilKalkulator =
  | {
      ok: true;
      /** Total rupiah bulat sesudah pembulatan. */
      totalRp: number;
      /** Harga per satuan jual pada rentang yang dipakai. */
      hargaSatuanRp: number;
      /** Untuk `LUAS`: luas total dalam cm²; untuk `JUMLAH`: jumlah satuan jual. */
      kuantitas: number;
      pembulatan: typeof PEMBULATAN_HARGA_SEMENTARA;
    }
  | { ok: false; alasan: AlasanDitolak; pesan: string };

function ditolak(alasan: AlasanDitolak, pesan: string): HasilKalkulator {
  return { ok: false, alasan, pesan };
}

const bulatPositif = (n: number): boolean => Number.isSafeInteger(n) && n >= 1;

/** Pembagian bilangan bulat dengan pembulatan ke terdekat, setengah ke atas (N4 sementara). */
function bagiBulatkan(pembilang: bigint, penyebut: bigint): bigint {
  const dua = BigInt(2);
  return (pembilang * dua + penyebut) / (penyebut * dua);
}

export function hitungHarga(produk: Produk, berlaku: UsulanHarga | null, masukan: MasukanKalkulator): HasilKalkulator {
  if (berlaku === null) {
    return ditolak("HARGA_LEWAT_PENAWARAN", "Produk ini belum punya harga resmi. Harga lewat penawaran.");
  }
  const varian = produk.varian.find((v) => v.id === masukan.idVarian);
  if (varian === undefined || !varian.aktif) return ditolak("VARIAN_TIDAK_AKTIF", "Varian tidak ada atau tidak aktif.");

  const perLuas = produk.satuanJual === "M2";
  if (perLuas !== (masukan.cara === "LUAS")) {
    return ditolak(
      "CARA_TIDAK_SESUAI",
      perLuas ? "Produk ini dihitung dari ukuran (lebar × tinggi)." : "Produk ini dihitung dari jumlah, bukan ukuran.",
    );
  }

  const angka = masukan.cara === "LUAS" ? [masukan.lebarCm, masukan.tinggiCm, masukan.jumlah] : [masukan.jumlah];
  if (!angka.every(bulatPositif)) return ditolak("ANGKA_TIDAK_SAH", "Ukuran dan jumlah harus bilangan bulat lebih dari 0.");

  // Kuantitas dalam satuan jual untuk MOQ, kelipatan, dan pemilihan rentang.
  const luasCm2 = masukan.cara === "LUAS" ? masukan.lebarCm * masukan.tinggiCm * masukan.jumlah : 0;
  const kuantitasJual = masukan.cara === "LUAS" ? Math.ceil(luasCm2 / CM2_PER_M2) : masukan.jumlah;

  const moq = varian.moq ?? 1;
  if (kuantitasJual < moq) {
    return ditolak("DI_BAWAH_MOQ", `Jumlah minimal pesanan ${String(moq)} ${produk.satuanJual ?? ""}`.trim() + ".");
  }
  if (masukan.cara === "JUMLAH" && varian.kelipatan !== null && (kuantitasJual - moq) % varian.kelipatan !== 0) {
    return ditolak(
      "BUKAN_KELIPATAN",
      `Jumlah sesudah ${String(moq)} harus kelipatan ${String(varian.kelipatan)}.`,
    );
  }

  const tingkat = berlaku.tingkat.find(
    (t) => t.idVarian === varian.id && t.jumlahMin <= kuantitasJual && (t.jumlahMaks === null || kuantitasJual <= t.jumlahMaks),
  );
  if (tingkat === undefined) return ditolak("DI_LUAR_RENTANG", "Jumlah ini di luar daftar harga. Harga lewat penawaran.");

  const total =
    masukan.cara === "LUAS"
      ? bagiBulatkan(BigInt(tingkat.hargaRp) * BigInt(luasCm2), BigInt(CM2_PER_M2))
      : BigInt(tingkat.hargaRp) * BigInt(masukan.jumlah);
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) return ditolak("ANGKA_TIDAK_SAH", "Jumlah terlalu besar untuk dihitung.");

  return {
    ok: true,
    totalRp: Number(total),
    hargaSatuanRp: tingkat.hargaRp,
    kuantitas: masukan.cara === "LUAS" ? luasCm2 : masukan.jumlah,
    pembulatan: PEMBULATAN_HARGA_SEMENTARA,
  };
}
