import { z } from "zod";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohHitungBanner from "./contoh/hitung-banner.json";
import contohHitungBannerTanpaUkuran from "./contoh/hitung-banner-tanpa-ukuran.json";
import contohHitungKaosDiBawahMoq from "./contoh/hitung-kaos-dtf-di-bawah-moq.json";
import contohHitungNota from "./contoh/hitung-nota.json";
import contohHitungPaperbagLewatPenawaran from "./contoh/hitung-paperbag-lewat-penawaran.json";
import contohHitungPermintaanBanner from "./contoh/hitung-permintaan-banner.json";
import contohHitungPermintaanBannerTanpaUkuran from "./contoh/hitung-permintaan-banner-tanpa-ukuran.json";
import contohHitungPermintaanKaos from "./contoh/hitung-permintaan-kaos-dtf.json";
import contohHitungPermintaanNota from "./contoh/hitung-permintaan-nota.json";
import contohHitungPermintaanPaperbag from "./contoh/hitung-permintaan-paperbag.json";
import contohHitungPermintaanStiker from "./contoh/hitung-permintaan-stiker.json";
import contohHitungStiker from "./contoh/hitung-stiker.json";

/**
 * Kontrak katalog produk dan kalkulator harga (F-018, F-020; MST-02, MST-05 sampai MST-08, R14; TASK-022).
 *
 * - Produk punya jalur `CETAK` (printshop, kode P) atau `PROYEK` (workshop, kode W), status MST-02, dan minimal
 *   satu varian. MOQ, kelipatan, dan harga melekat di varian karena satu produk bisa punya MOQ berbeda per varian
 *   (misalnya kaos DTF 2 pcs dan sablon 12 pcs, keputusan B6).
 * - `moq` dan `kelipatan` adalah dua bidang terpisah (R14). `null` berarti belum ditetapkan Owner.
 * - `harga: null` berarti belum ada harga resmi: produk tidak bisa dihitung di kalkulator dan ditandai
 *   "harga lewat penawaran" (MST-08).
 * - Kalkulator dihitung server agar layar Android, web, dan situs memakai aturan yang sama (MST-07, SIT-02).
 *   Uang bilangan bulat rupiah; luas dalam cm² bilangan bulat, tidak pernah meter pecahan.
 * - Harga di data contoh adalah angka rekaan untuk tinjauan layar, bukan harga resmi (keputusan N31).
 */

export const skemaJalur = z.enum(["CETAK", "PROYEK"]);
export const skemaStatusProduk = z.enum(["DRAF", "PERLU_VERIFIKASI", "AKTIF", "NONAKTIF"]);
/** Kode satuan resmi Master Satuan (`PCS`, `LBR`, `BLOK`, `M2`, `UNIT`, `PROYEK`, dan seterusnya). */
export const skemaKodeSatuan = z.string().regex(/^[A-Z0-9]+$/, "Kode satuan huruf besar tanpa spasi.");

/** Estimasi pengerjaan dalam rentang, misalnya 2–3 minggu (MST-06). */
export const skemaEstimasi = z
  .object({ min: z.int().min(1), maks: z.int().min(1), satuan: z.enum(["HARI_KERJA", "MINGGU"]) })
  .strict()
  .refine((e) => e.maks >= e.min, { error: "Estimasi maks tidak boleh lebih kecil dari min.", path: ["maks"] });

/** Satu rentang jumlah daftar harga (MST-05). `jumlahMaks: null` berarti tanpa batas atas. */
export const skemaTingkatHarga = z
  .object({ jumlahMin: z.int().min(1), jumlahMaks: z.int().min(1).nullable(), hargaRp: z.int().min(1) })
  .strict();

/**
 * Harga satu varian. `PER_M2`: `hargaRp` per m² dan total dihitung dari luas (banner). `PER_SATUAN`: `hargaRp`
 * per satuan jual (stiker per lembar, nota per blok, kaos per pcs).
 */
export const skemaHarga = z
  .object({ metode: z.enum(["PER_M2", "PER_SATUAN"]), tingkat: z.array(skemaTingkatHarga).min(1) })
  .strict()
  .superRefine((harga, ctx) => {
    harga.tingkat.forEach((t, i) => {
      if (t.jumlahMaks !== null && t.jumlahMaks < t.jumlahMin) {
        ctx.addIssue({ code: "custom", message: "Batas atas rentang lebih kecil dari batas bawah.", path: ["tingkat", i] });
      }
      if (t.jumlahMaks === null && i < harga.tingkat.length - 1) {
        ctx.addIssue({ code: "custom", message: "Hanya rentang terakhir yang boleh tanpa batas atas.", path: ["tingkat", i] });
      }
      const batasSebelum = i > 0 ? harga.tingkat[i - 1].jumlahMaks : null;
      if (batasSebelum !== null && t.jumlahMin <= batasSebelum) {
        ctx.addIssue({ code: "custom", message: "Rentang jumlah tumpang tindih.", path: ["tingkat", i] });
      }
    });
  });

export const skemaVarian = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1),
    /** Jumlah minimum pesanan dalam satuan jual; `null` = belum ditetapkan (lewat penawaran). */
    moq: z.int().min(1).nullable(),
    /** Interval jumlah setelah MOQ (R14); `null` = belum ditetapkan, jumlah berapa pun di atas MOQ sah. */
    kelipatan: z.int().min(1).nullable(),
    /** Keterangan dari dokumen bisnis, misalnya "1 blok = 50 lembar". */
    catatan: z.string().min(1).nullable(),
    harga: skemaHarga.nullable(),
  })
  .strict();

export const skemaProduk = z
  .object({
    id: z.string().min(1),
    kode: z.string().regex(/^[PW]\d{2}[A-Z0-9-]*$/, "Kode produk P01–P12, W01–W06, atau turunannya."),
    nama: z.string().min(1),
    jalur: skemaJalur,
    kategori: z.string().min(1),
    satuanJual: skemaKodeSatuan,
    status: skemaStatusProduk,
    /** `true` bila minimal satu varian punya harga resmi; `false` = "harga lewat penawaran" (MST-08). */
    adaHarga: z.boolean(),
    estimasi: skemaEstimasi.nullable(),
    varian: z.array(skemaVarian).min(1),
  })
  .strict();

export const skemaPermintaanHitungHarga = z
  .object({
    varianId: z.string().min(1),
    /** Jumlah dalam satuan jual produk. */
    jumlah: z.int().min(1).max(1_000_000),
    /** Wajib untuk varian `PER_M2`; `null` untuk metode lain. */
    ukuran: z.object({ lebarCm: z.int().min(1).max(10_000), tinggiCm: z.int().min(1).max(10_000) }).strict().nullable(),
  })
  .strict();

/** Aturan pembulatan dari pengaturan (keputusan N4). `sementara: true` selama N4 belum diputuskan Owner. */
export const skemaPembulatan = z
  .object({ aturan: z.enum(["KE_RUPIAH_TERDEKAT", "KE_RUPIAH_ATAS", "KE_RATUSAN"]), sementara: z.boolean() })
  .strict();

export const skemaHitungan = z
  .object({
    produkId: z.string().min(1),
    varianId: z.string().min(1),
    metode: z.enum(["PER_M2", "PER_SATUAN"]),
    jumlah: z.int().min(1),
    satuan: skemaKodeSatuan,
    ukuran: skemaPermintaanHitungHarga.shape.ukuran,
    /** Luas satu satuan dalam cm² untuk `PER_M2`; `null` untuk metode lain. */
    luasCm2: z.int().min(1).nullable(),
    /** Harga dari rentang jumlah yang dipakai: per m² (`PER_M2`) atau per satuan jual. */
    hargaSatuanRp: z.int().min(1),
    totalRp: z.int().min(0),
    pembulatan: skemaPembulatan,
  })
  .strict();

export const skemaResponsDaftarProduk = z.object({ produk: z.array(skemaProduk) }).strict();
export const skemaResponsDetailProduk = z.object({ produk: skemaProduk }).strict();
export const skemaResponsHitungHarga = z.object({ hitungan: skemaHitungan }).strict();

export type Produk = z.infer<typeof skemaProduk>;
export type Varian = z.infer<typeof skemaVarian>;
export type PermintaanHitungHarga = z.infer<typeof skemaPermintaanHitungHarga>;
export type Hitungan = z.infer<typeof skemaHitungan>;

/** GET /api/v1/katalog/produk — semua produk beserta varian, MOQ, estimasi, dan harga resmi. */
export const endpointDaftarProduk = {
  id: "daftarProduk",
  metode: "GET",
  jalur: "/api/v1/katalog/produk",
  ringkasan: "Daftar produk katalog dua jalur",
  respons: { status: 200, deskripsi: "Semua produk, urut kode", skema: skemaResponsDaftarProduk },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarProduk>;

/** GET /api/v1/katalog/produk/{id} — satu produk. */
export const endpointDetailProduk = {
  id: "detailProduk",
  metode: "GET",
  jalur: "/api/v1/katalog/produk/{id}",
  ringkasan: "Detail produk dengan MOQ, estimasi, dan varian",
  respons: { status: 200, deskripsi: "Produk", skema: skemaResponsDetailProduk },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDetailProduk>;

/**
 * POST /api/v1/katalog/hitung-harga — hitung harga satu varian (MST-07). Contoh memuat tabel contoh TASK-021:
 * banner 300 × 100 cm, stiker A3, kaos DTF 1 pcs (ditolak), dan nota 40 blok (diterima).
 */
export const endpointHitungHarga = {
  id: "hitungHarga",
  metode: "POST",
  jalur: "/api/v1/katalog/hitung-harga",
  ringkasan: "Hitung harga dari ukuran dan jumlah",
  permintaan: skemaPermintaanHitungHarga,
  respons: { status: 200, deskripsi: "Hasil hitungan", skema: skemaResponsHitungHarga },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "JUMLAH_DI_BAWAH_MOQ",
    "JUMLAH_BUKAN_KELIPATAN",
    "HARGA_LEWAT_PENAWARAN",
  ],
  contoh: [
    { nama: "permintaan-banner", jenis: "permintaan", berkas: "hitung-permintaan-banner.json", data: contohHitungPermintaanBanner },
    { nama: "permintaan-stiker", jenis: "permintaan", berkas: "hitung-permintaan-stiker.json", data: contohHitungPermintaanStiker },
    { nama: "permintaan-kaos-dtf", jenis: "permintaan", berkas: "hitung-permintaan-kaos-dtf.json", data: contohHitungPermintaanKaos },
    { nama: "permintaan-nota", jenis: "permintaan", berkas: "hitung-permintaan-nota.json", data: contohHitungPermintaanNota },
    {
      nama: "permintaan-paperbag",
      jenis: "permintaan",
      berkas: "hitung-permintaan-paperbag.json",
      data: contohHitungPermintaanPaperbag,
    },
    {
      nama: "permintaan-banner-tanpa-ukuran",
      jenis: "permintaan",
      berkas: "hitung-permintaan-banner-tanpa-ukuran.json",
      data: contohHitungPermintaanBannerTanpaUkuran,
    },
    { nama: "banner", jenis: "berhasil", berkas: "hitung-banner.json", data: contohHitungBanner },
    { nama: "stiker", jenis: "berhasil", berkas: "hitung-stiker.json", data: contohHitungStiker },
    { nama: "nota", jenis: "berhasil", berkas: "hitung-nota.json", data: contohHitungNota },
    { nama: "kaos-dtf-di-bawah-moq", jenis: "galat", berkas: "hitung-kaos-dtf-di-bawah-moq.json", data: contohHitungKaosDiBawahMoq },
    {
      nama: "paperbag-lewat-penawaran",
      jenis: "galat",
      berkas: "hitung-paperbag-lewat-penawaran.json",
      data: contohHitungPaperbagLewatPenawaran,
    },
    {
      nama: "banner-tanpa-ukuran",
      jenis: "galat",
      berkas: "hitung-banner-tanpa-ukuran.json",
      data: contohHitungBannerTanpaUkuran,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsHitungHarga>;

export const kontrakKatalog: KontrakModul = {
  modul: "katalog",
  endpoint: [endpointDaftarProduk, endpointDetailProduk, endpointHitungHarga],
};
