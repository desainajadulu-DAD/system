import { z } from "zod";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohHitungBannerBerhasil from "./contoh/hitung-banner-berhasil.json";
import contohHitungBannerPermintaan from "./contoh/hitung-banner-permintaan.json";
import contohHitungBawahMoq from "./contoh/hitung-bawah-moq.json";
import contohHitungNotaBerhasil from "./contoh/hitung-nota-berhasil.json";
import contohHitungNotaPermintaan from "./contoh/hitung-nota-permintaan.json";
import contohHitungStikerBerhasil from "./contoh/hitung-stiker-berhasil.json";
import contohHitungStikerPermintaan from "./contoh/hitung-stiker-permintaan.json";
import contohHitungTanpaHarga from "./contoh/hitung-tanpa-harga.json";

/**
 * Kontrak katalog dan kalkulator harga (F-018, F-020; MST-01 sampai MST-08; TASK-022).
 *
 * Aturan yang dikunci kontrak ini:
 * - Uang disimpan dan dikirim sebagai bilangan bulat rupiah (`z.int().min(0)`), tidak pernah desimal.
 * - Jalur produk hanya `CETAK` atau `PROYEK`.
 * - MOQ dan kelipatan order adalah dua field terpisah.
 * - Produk tanpa harga resmi (`punyaHargaResmi: false` / `caraHitung: "PENAWARAN"`) ditandai
 *   "harga lewat penawaran" dan tidak dapat dihitung lewat kalkulator (MST-08).
 */

export const skemaRupiahKatalog = z.int().min(0);
export const skemaJalurProduk = z.enum(["CETAK", "PROYEK"]);
export const skemaCaraHitung = z.enum(["LUAS_M2", "JUMLAH", "PENAWARAN"]);
export const skemaStatusProduk = z.enum(["DRAF", "PERLU_VERIFIKASI", "AKTIF", "NONAKTIF"]);

export const skemaTingkatHargaKatalog = z
  .object({
    minJumlah: z.int().min(1),
    maxJumlah: z.int().min(1).nullable(),
    hargaSatuanRp: skemaRupiahKatalog,
  })
  .strict()
  .superRefine((nilai, ctx) => {
    if (nilai.maxJumlah !== null && nilai.maxJumlah < nilai.minJumlah) {
      ctx.addIssue({
        code: "custom",
        path: ["maxJumlah"],
        message: "Batas atas jumlah tidak boleh lebih kecil dari batas bawah.",
      });
    }
  });

export const skemaVarianProdukKatalog = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1),
    catatan: z.string().nullable(),
    punyaHargaResmi: z.boolean(),
    hargaSatuanRp: skemaRupiahKatalog.nullable(),
    tingkatHarga: z.array(skemaTingkatHargaKatalog),
  })
  .strict()
  .superRefine((nilai, ctx) => {
    if (nilai.punyaHargaResmi && nilai.hargaSatuanRp === null) {
      ctx.addIssue({
        code: "custom",
        path: ["hargaSatuanRp"],
        message: "Varian dengan harga resmi wajib memiliki harga satuan.",
      });
    }
    if (!nilai.punyaHargaResmi && nilai.hargaSatuanRp !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["hargaSatuanRp"],
        message: "Varian tanpa harga resmi tidak boleh mengisi harga satuan.",
      });
    }
  });

export const skemaProdukKatalog = z
  .object({
    id: z.string().min(1),
    kode: z.string().min(1),
    nama: z.string().min(1),
    kategori: z.string().min(1),
    subkategori: z.string().min(1),
    jalur: skemaJalurProduk,
    satuanJual: z.string().min(1),
    satuanProduksi: z.string().min(1),
    caraHitung: skemaCaraHitung,
    moq: z.int().min(1),
    kelipatanOrder: z.int().min(1),
    estimasiPengerjaan: z.string().min(1),
    status: skemaStatusProduk,
    bolehKasir: z.boolean(),
    punyaHargaResmi: z.boolean(),
    keteranganSatuan: z.string().nullable(),
    varian: z.array(skemaVarianProdukKatalog).min(1),
  })
  .strict()
  .superRefine((nilai, ctx) => {
    if (nilai.caraHitung === "PENAWARAN" && nilai.punyaHargaResmi) {
      ctx.addIssue({
        code: "custom",
        path: ["punyaHargaResmi"],
        message: "Produk cara hitung PENAWARAN tidak boleh ditandai punya harga resmi.",
      });
    }
  });

export const skemaDaftarProdukKatalog = z
  .object({
    produk: z.array(skemaProdukKatalog),
  })
  .strict();

export const skemaPermintaanHitungHarga = z
  .object({
    kodeProduk: z.string().trim().min(1),
    varianId: z.string().trim().min(1),
    jumlah: z.int().min(1),
    panjangCm: z.int().min(1).nullable(),
    lebarCm: z.int().min(1).nullable(),
  })
  .strict();

export const skemaHasilHitungHarga = z
  .object({
    kodeProduk: z.string().min(1),
    namaProduk: z.string().min(1),
    namaVarian: z.string().min(1),
    satuanJual: z.string().min(1),
    caraHitung: z.enum(["LUAS_M2", "JUMLAH"]),
    jumlah: z.int().min(1),
    panjangCm: z.int().min(1).nullable(),
    lebarCm: z.int().min(1).nullable(),
    luasM2PerUnit: z.string().nullable(),
    hargaSatuanRp: skemaRupiahKatalog,
    totalRp: skemaRupiahKatalog,
    aturanPembulatan: z.string().min(1),
  })
  .strict()
  .superRefine((nilai, ctx) => {
    if (nilai.caraHitung === "LUAS_M2") {
      if (nilai.panjangCm === null || nilai.lebarCm === null) {
        ctx.addIssue({
          code: "custom",
          path: ["panjangCm"],
          message: "Perhitungan luas wajib menyertakan panjang dan lebar dalam cm.",
        });
        return;
      }
      const pembilang = BigInt(nilai.panjangCm) * BigInt(nilai.lebarCm) * BigInt(nilai.jumlah) * BigInt(nilai.hargaSatuanRp);
      const diharapkan = Number((pembilang + BigInt(5_000)) / BigInt(10_000));
      if (nilai.totalRp !== diharapkan) {
        ctx.addIssue({
          code: "custom",
          path: ["totalRp"],
          message: "Total harga luas tidak sesuai perhitungan bulat rupiah.",
        });
      }
    } else {
      const diharapkan = nilai.jumlah * nilai.hargaSatuanRp;
      if (nilai.totalRp !== diharapkan) {
        ctx.addIssue({
          code: "custom",
          path: ["totalRp"],
          message: "Total harga tidak sama dengan jumlah × harga satuan.",
        });
      }
    }
  });

const daftarProduk: KontrakEndpoint<typeof skemaDaftarProdukKatalog> = {
  id: "katalog.daftarProduk",
  metode: "GET",
  jalur: "/api/v1/katalog/produk",
  ringkasan: "Daftar produk katalog beserta varian, MOQ, kelipatan order, dan tingkat harga.",
  respons: {
    status: 200,
    deskripsi: "Daftar produk katalog aktif.",
    skema: skemaDaftarProdukKatalog,
  },
  galat: ["SESI_KEDALUWARSA", "SESI_DICABUT", "BASIS_DATA_TIDAK_TERSEDIA"],
  contoh: [{ nama: "daftar", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil }],
};

const hitungHarga: KontrakEndpoint<typeof skemaHasilHitungHarga> = {
  id: "katalog.hitungHarga",
  metode: "POST",
  jalur: "/api/v1/katalog/hitung",
  ringkasan: "Hitung harga produk dari varian, ukuran (untuk luas m²), dan jumlah; tolak di bawah MOQ atau di luar kelipatan.",
  permintaan: skemaPermintaanHitungHarga,
  respons: {
    status: 200,
    deskripsi: "Hasil perhitungan harga dalam bilangan bulat rupiah.",
    skema: skemaHasilHitungHarga,
  },
  galat: ["VALIDASI_GAGAL", "TIDAK_DITEMUKAN", "SESI_KEDALUWARSA", "SESI_DICABUT"],
  contoh: [
    {
      nama: "hitung-banner-permintaan",
      jenis: "permintaan",
      berkas: "hitung-banner-permintaan.json",
      data: contohHitungBannerPermintaan,
    },
    {
      nama: "hitung-banner-berhasil",
      jenis: "berhasil",
      berkas: "hitung-banner-berhasil.json",
      data: contohHitungBannerBerhasil,
    },
    {
      nama: "hitung-stiker-permintaan",
      jenis: "permintaan",
      berkas: "hitung-stiker-permintaan.json",
      data: contohHitungStikerPermintaan,
    },
    {
      nama: "hitung-stiker-berhasil",
      jenis: "berhasil",
      berkas: "hitung-stiker-berhasil.json",
      data: contohHitungStikerBerhasil,
    },
    {
      nama: "hitung-nota-permintaan",
      jenis: "permintaan",
      berkas: "hitung-nota-permintaan.json",
      data: contohHitungNotaPermintaan,
    },
    {
      nama: "hitung-nota-berhasil",
      jenis: "berhasil",
      berkas: "hitung-nota-berhasil.json",
      data: contohHitungNotaBerhasil,
    },
    {
      nama: "hitung-bawah-moq",
      jenis: "galat",
      berkas: "hitung-bawah-moq.json",
      data: contohHitungBawahMoq,
    },
    {
      nama: "hitung-tanpa-harga",
      jenis: "galat",
      berkas: "hitung-tanpa-harga.json",
      data: contohHitungTanpaHarga,
    },
  ],
};

export const kontrakKatalog: KontrakModul = {
  modul: "katalog",
  endpoint: [daftarProduk, hitungHarga],
};
