import { z } from "zod";
import { skemaPeran, skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import {
  skemaEstimasi,
  skemaHarga,
  skemaKodeSatuan,
  skemaProduk,
  skemaStatusProduk,
  skemaVarian,
} from "@/kontrak/katalog/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBuatBerhasil from "./contoh/buat-berhasil.json";
import contohBuatKodeDipakai from "./contoh/buat-kode-dipakai.json";
import contohBuatPermintaan from "./contoh/buat-permintaan.json";
import contohChecklistBerhasil from "./contoh/checklist-berhasil.json";
import contohChecklistOtomatis from "./contoh/checklist-otomatis.json";
import contohChecklistPermintaan from "./contoh/checklist-permintaan.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohHapusBerhasil from "./contoh/hapus-berhasil.json";
import contohHapusPermintaan from "./contoh/hapus-permintaan.json";
import contohHapusSudahDipakai from "./contoh/hapus-sudah-dipakai.json";
import contohHargaLangsungBerlaku from "./contoh/harga-langsung-berlaku.json";
import contohHargaMenunggu from "./contoh/harga-menunggu-persetujuan.json";
import contohHargaPermintaan from "./contoh/harga-permintaan.json";
import contohHargaSudahDiajukan from "./contoh/harga-sudah-diajukan.json";
import contohRiwayatBerhasil from "./contoh/riwayat-berhasil.json";
import contohStatusBerhasil from "./contoh/status-berhasil.json";
import contohStatusChecklistBelumLengkap from "./contoh/status-checklist-belum-lengkap.json";
import contohStatusPermintaan from "./contoh/status-permintaan.json";
import contohUbahBerhasil from "./contoh/ubah-berhasil.json";
import contohUbahPermintaan from "./contoh/ubah-permintaan.json";
import contohUbahVarianBerhasil from "./contoh/ubah-varian-berhasil.json";
import contohUbahVarianPermintaan from "./contoh/ubah-varian-permintaan.json";
import contohVarianBerhasil from "./contoh/varian-berhasil.json";
import contohVarianPermintaan from "./contoh/varian-permintaan.json";

/**
 * Kontrak pengelolaan master produk dan harga di web manajemen (F-018, F-019; MST-02, MST-03, MST-05, MST-09;
 * TASK-023).
 *
 * - Bentuk produk dan varian memakai skema kontrak `katalog` (TASK-022) lalu ditambah data kelola: subkategori,
 *   satuan produksi, penanda boleh kasir, penanda sudah dipakai transaksi, checklist aktivasi, dan harga yang
 *   sedang menunggu persetujuan. Kontrak `katalog` tidak diubah karena Android membacanya dengan ketat.
 * - Checklist aktivasi mengikuti `docs/bisnis/02-master-satuan.md` bagian 9 (13 butir, urutan tetap). Butir
 *   `OTOMATIS` dihitung dari data produk; butir `MANUAL` dicentang Owner (keputusan N36).
 * - Perubahan harga dari Manager atau Admin menjadi permintaan persetujuan `PERUBAHAN_HARGA`; harga lama tetap
 *   berlaku sampai Owner menyetujui (MST-05). Owner sebagai pemohon tidak masuk antrean (N29e) dan harganya
 *   langsung berlaku. Semua perubahan tercatat di riwayat harga.
 * - Produk yang sudah dipakai transaksi atau sudah pernah aktif tidak dihapus, hanya dinonaktifkan (MST-09).
 * - Harga di data contoh adalah angka rekaan (keputusan N31), sama dengan data contoh kontrak `katalog`.
 */

/** Kode satuan resmi Master Satuan bagian 2 ditambah `BLOK` (keputusan A4, MST-01). */
export const SATUAN_RESMI = [
  { kode: "PCS", nama: "Pieces / buah" },
  { kode: "LBR", nama: "Lembar" },
  { kode: "BUKU", nama: "Buku" },
  { kode: "BLOK", nama: "Blok" },
  { kode: "SET", nama: "Paket lengkap" },
  { kode: "UNIT", nama: "Unit barang" },
  { kode: "PROYEK", nama: "Pekerjaan/proyek" },
  { kode: "M2", nama: "Meter persegi" },
  { kode: "M", nama: "Meter" },
  { kode: "M1", nama: "Meter lari" },
  { kode: "ROLL", nama: "Gulungan" },
  { kode: "BATANG", nama: "Batang material" },
  { kode: "KG", nama: "Kilogram" },
  { kode: "GR", nama: "Gram" },
  { kode: "L", nama: "Liter" },
  { kode: "ML", nama: "Mililiter" },
  { kode: "TITIK", nama: "Titik instalasi" },
  { kode: "JAM", nama: "Jam kerja" },
  { kode: "HARI", nama: "Hari kerja" },
] as const;

const KODE_SATUAN_RESMI = new Set<string>(SATUAN_RESMI.map((s) => s.kode));

/** Satuan wajib salah satu kode resmi; satuan lain menunggu keputusan A3. */
export const skemaSatuanResmi = skemaKodeSatuan.refine((kode) => KODE_SATUAN_RESMI.has(kode), {
  error: "Pilih satuan dari Master Satuan.",
});

/** Urutan dan arti butir checklist aktivasi (`02-master-satuan.md` bagian 9). */
export const BUTIR_CHECKLIST = [
  { kunci: "KODE_UNIK", label: "Kode produk unik", sumber: "OTOMATIS" },
  { kunci: "KATEGORI", label: "Kategori dan subkategori benar", sumber: "MANUAL" },
  { kunci: "SATUAN_JUAL", label: "Satuan jual sudah ditetapkan", sumber: "OTOMATIS" },
  { kunci: "SATUAN_PRODUKSI", label: "Satuan produksi sudah ditetapkan", sumber: "OTOMATIS" },
  { kunci: "SATUAN_BAHAN", label: "Satuan pembelian bahan sudah ditetapkan", sumber: "MANUAL" },
  { kunci: "KONVERSI", label: "Konversi satuan telah diverifikasi", sumber: "MANUAL" },
  { kunci: "VARIAN", label: "Ukuran dan varian lengkap", sumber: "MANUAL" },
  { kunci: "MOQ_KELIPATAN", label: "MOQ dan kelipatan order dibedakan", sumber: "OTOMATIS" },
  { kunci: "BOM", label: "BOM dan kebutuhan bahan tersedia", sumber: "MANUAL" },
  { kunci: "HPP", label: "HPP sudah dihitung", sumber: "MANUAL" },
  { kunci: "HARGA", label: "Harga jual sudah disetujui", sumber: "OTOMATIS" },
  { kunci: "ESTIMASI", label: "Estimasi pengerjaan sudah ditetapkan", sumber: "OTOMATIS" },
  { kunci: "CONTOH_DOKUMEN", label: "Contoh quotation/invoice sudah diuji", sumber: "MANUAL" },
] as const;

export const skemaKunciChecklist = z.enum(BUTIR_CHECKLIST.map((b) => b.kunci) as [
  (typeof BUTIR_CHECKLIST)[number]["kunci"],
  ...(typeof BUTIR_CHECKLIST)[number]["kunci"][],
]);
export const skemaSumberChecklist = z.enum(["OTOMATIS", "MANUAL"]);

export const skemaItemChecklist = z
  .object({
    kunci: skemaKunciChecklist,
    label: z.string().min(1),
    sumber: skemaSumberChecklist,
    terpenuhi: z.boolean(),
    /** Penjelasan singkat: alasan butir otomatis belum terpenuhi, atau catatan Owner untuk butir manual. */
    catatan: z.string().min(1).nullable(),
  })
  .strict();

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaPemohon = skemaOrang.extend({ peran: skemaPeran }).strict();
const skemaRujukanPersetujuan = z.object({ id: z.string().min(1), nomor: z.string().min(1) }).strict();

/** Harga baru yang sedang menunggu keputusan; harga varian yang berlaku belum berubah (MST-05). */
export const skemaHargaMenunggu = z
  .object({
    harga: skemaHarga,
    persetujuan: skemaRujukanPersetujuan,
    pemohon: skemaPemohon,
    diajukan: skemaWaktu,
  })
  .strict();

export const skemaVarianKelola = skemaVarian.extend({ hargaMenunggu: skemaHargaMenunggu.nullable() }).strict();

export const skemaProdukKelola = skemaProduk
  .omit({ varian: true })
  .extend({
    subkategori: z.string().min(1).nullable(),
    /** Satuan hitung produksi (MST-02); `null` = belum ditetapkan. */
    satuanProduksi: skemaKodeSatuan.nullable(),
    /** Boleh dijual langsung di kasir tanpa penawaran (TASK-020). */
    bolehKasir: z.boolean(),
    /** Sudah dipakai penawaran, pesanan, atau kasir: tidak bisa dihapus (MST-09). */
    dipakaiTransaksi: z.boolean(),
    /** Wajib ada saat `NONAKTIF`. */
    alasanNonaktif: z.string().min(1).nullable(),
    checklist: z.array(skemaItemChecklist).length(BUTIR_CHECKLIST.length),
    varian: z.array(skemaVarianKelola).min(1),
  })
  .strict()
  .refine((p) => p.jalur === (p.kode.startsWith("P") ? "CETAK" : "PROYEK"), {
    error: "Kode P untuk Jalur Cetak dan kode W untuk Jalur Proyek.",
    path: ["jalur"],
  })
  .refine((p) => p.adaHarga === p.varian.some((v) => v.harga !== null), {
    error: "Penanda adaHarga harus sesuai harga varian.",
    path: ["adaHarga"],
  })
  .refine((p) => p.checklist.every((c, i) => c.kunci === BUTIR_CHECKLIST[i].kunci && c.sumber === BUTIR_CHECKLIST[i].sumber), {
    error: "Checklist harus memuat 13 butir dengan urutan dan sumber tetap.",
    path: ["checklist"],
  })
  .refine((p) => (p.status === "NONAKTIF") === (p.alasanNonaktif !== null), {
    error: "Alasan nonaktif wajib ada tepat saat produk NONAKTIF.",
    path: ["alasanNonaktif"],
  })
  .refine((p) => new Set(p.varian.map((v) => v.id)).size === p.varian.length, {
    error: "Id varian harus unik.",
    path: ["varian"],
  });

const teks = (maks: number) => z.string().trim().min(1, "Wajib diisi.").max(maks, `Paling banyak ${String(maks)} karakter.`);

export const skemaIsianVarian = z
  .object({
    nama: teks(60),
    moq: z.int().min(1, "MOQ minimal 1.").max(1_000_000).nullable(),
    kelipatan: z.int().min(1, "Kelipatan minimal 1.").max(1_000_000).nullable(),
    catatan: teks(200).nullable(),
  })
  .strict();

export const skemaIsianProduk = z
  .object({
    nama: teks(100),
    kategori: teks(60),
    subkategori: teks(60).nullable(),
    satuanJual: skemaSatuanResmi,
    satuanProduksi: skemaSatuanResmi.nullable(),
    bolehKasir: z.boolean(),
    estimasi: skemaEstimasi.nullable(),
  })
  .strict();

export const skemaPermintaanBuatProduk = skemaIsianProduk
  .extend({
    kode: z
      .string()
      .trim()
      .regex(/^[PW]\d{2}[A-Z0-9-]*$/, "Kode diawali P (Jalur Cetak) atau W (Jalur Proyek) lalu dua angka, misalnya P13."),
    varianAwal: skemaIsianVarian,
  })
  .strict();

export const skemaPermintaanUbahProduk = skemaIsianProduk;

export const skemaPermintaanTandaiChecklist = z
  .object({ terpenuhi: z.boolean(), catatan: teks(200).nullable() })
  .strict();

export const skemaPermintaanUbahStatusProduk = z
  .object({ status: skemaStatusProduk, alasan: teks(500).nullable() })
  .strict()
  .refine((s) => s.status !== "NONAKTIF" || s.alasan !== null, {
    error: "Alasan wajib diisi saat menonaktifkan produk.",
    path: ["alasan"],
  });

export const skemaPermintaanHapusProduk = z.object({ alasan: teks(500) }).strict();

export const skemaPermintaanUbahHarga = z.object({ harga: skemaHarga, alasan: teks(500) }).strict();

export const skemaStatusRiwayatHarga = z.enum(["MENUNGGU", "BERLAKU", "DITOLAK"]);

/**
 * Satu baris riwayat harga varian. Salinan harga lama dan baru disimpan apa adanya saat diajukan dan saat
 * berlaku, jadi riwayat tidak ikut berubah bila harga diubah lagi.
 */
export const skemaRiwayatHarga = z
  .object({
    id: z.string().min(1),
    varianId: z.string().min(1),
    varianNama: z.string().min(1),
    hargaLama: skemaHarga.nullable(),
    hargaBaru: skemaHarga,
    status: skemaStatusRiwayatHarga,
    alasan: z.string().min(1),
    pemohon: skemaPemohon,
    diajukan: skemaWaktu,
    /** `null` bila diubah langsung oleh Owner (tidak masuk antrean, N29e). */
    persetujuan: skemaRujukanPersetujuan.nullable(),
    /** Keputusan akhir antrean; `alasan` terisi saat ditolak. */
    diputuskan: z.object({ oleh: skemaOrang, waktu: skemaWaktu, alasan: z.string().min(1).nullable() }).strict().nullable(),
    berlakuSejak: skemaWaktu.nullable(),
  })
  .strict()
  .refine((r) => (r.status === "BERLAKU") === (r.berlakuSejak !== null), {
    error: "Hanya harga yang berlaku punya tanggal berlaku.",
    path: ["berlakuSejak"],
  })
  .refine((r) => r.status !== "MENUNGGU" || (r.persetujuan !== null && r.diputuskan === null), {
    error: "Harga menunggu wajib punya permintaan persetujuan dan belum diputuskan.",
    path: ["persetujuan"],
  })
  .refine((r) => r.status !== "DITOLAK" || (r.diputuskan !== null && r.diputuskan.alasan !== null), {
    error: "Harga yang ditolak wajib punya alasan penolakan.",
    path: ["diputuskan"],
  })
  .refine((r) => r.persetujuan !== null || (r.status === "BERLAKU" && r.pemohon.peran === "OWNER"), {
    error: "Tanpa permintaan persetujuan hanya untuk perubahan langsung oleh Owner.",
    path: ["persetujuan"],
  });

export const skemaPengajuanHarga = z.discriminatedUnion("perluPersetujuan", [
  z.object({ perluPersetujuan: z.literal(true), persetujuan: skemaRujukanPersetujuan }).strict(),
  z.object({ perluPersetujuan: z.literal(false), berlakuSejak: skemaWaktu }).strict(),
]);

export const skemaResponsDaftarProdukKelola = z.object({ produk: z.array(skemaProdukKelola) }).strict();
export const skemaResponsProdukKelola = z.object({ produk: skemaProdukKelola }).strict();
export const skemaResponsHapusProduk = z.object({ id: z.string().min(1) }).strict();
export const skemaResponsAjukanHarga = z.object({ produk: skemaProdukKelola, pengajuan: skemaPengajuanHarga }).strict();
export const skemaResponsRiwayatHarga = z
  .object({
    produk: z.object({ id: z.string().min(1), kode: z.string().min(1), nama: z.string().min(1) }).strict(),
    riwayat: z.array(skemaRiwayatHarga),
  })
  .strict();

export type KunciChecklist = z.infer<typeof skemaKunciChecklist>;
export type ItemChecklist = z.infer<typeof skemaItemChecklist>;
export type HargaMenunggu = z.infer<typeof skemaHargaMenunggu>;
export type VarianKelola = z.infer<typeof skemaVarianKelola>;
export type ProdukKelola = z.infer<typeof skemaProdukKelola>;
export type IsianVarian = z.infer<typeof skemaIsianVarian>;
export type IsianProduk = z.infer<typeof skemaIsianProduk>;
export type PermintaanBuatProduk = z.infer<typeof skemaPermintaanBuatProduk>;
export type PermintaanUbahProduk = z.infer<typeof skemaPermintaanUbahProduk>;
export type PermintaanTandaiChecklist = z.infer<typeof skemaPermintaanTandaiChecklist>;
export type PermintaanUbahStatusProduk = z.infer<typeof skemaPermintaanUbahStatusProduk>;
export type PermintaanHapusProduk = z.infer<typeof skemaPermintaanHapusProduk>;
export type PermintaanUbahHarga = z.infer<typeof skemaPermintaanUbahHarga>;
export type StatusRiwayatHarga = z.infer<typeof skemaStatusRiwayatHarga>;
export type RiwayatHarga = z.infer<typeof skemaRiwayatHarga>;
export type PengajuanHarga = z.infer<typeof skemaPengajuanHarga>;
export type ResponsAjukanHarga = z.infer<typeof skemaResponsAjukanHarga>;
export type ResponsRiwayatHarga = z.infer<typeof skemaResponsRiwayatHarga>;

/** GET /api/v1/master/produk — semua produk beserta data kelola, untuk Owner dan peran yang melihat katalog. */
export const endpointDaftarProdukKelola = {
  id: "daftarProdukKelola",
  metode: "GET",
  jalur: "/api/v1/master/produk",
  ringkasan: "Daftar master produk dengan checklist dan harga menunggu",
  respons: { status: 200, deskripsi: "Semua produk, urut kode", skema: skemaResponsDaftarProdukKelola },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarProdukKelola>;

/** GET /api/v1/master/produk/{id} — satu produk dengan checklist aktivasi. */
export const endpointDetailProdukKelola = {
  id: "detailProdukKelola",
  metode: "GET",
  jalur: "/api/v1/master/produk/{id}",
  ringkasan: "Detail master produk",
  respons: { status: 200, deskripsi: "Produk", skema: skemaResponsProdukKelola },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/** POST /api/v1/master/produk — produk baru berstatus `DRAF` tanpa harga, dengan satu varian awal (Owner). */
export const endpointBuatProduk = {
  id: "buatProduk",
  metode: "POST",
  jalur: "/api/v1/master/produk",
  ringkasan: "Buat produk baru berstatus draf",
  permintaan: skemaPermintaanBuatProduk,
  respons: { status: 201, deskripsi: "Produk dibuat", skema: skemaResponsProdukKelola },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "KODE_PRODUK_SUDAH_DIPAKAI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-permintaan.json", data: contohBuatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-berhasil.json", data: contohBuatBerhasil },
    { nama: "kode-dipakai", jenis: "galat", berkas: "buat-kode-dipakai.json", data: contohBuatKodeDipakai },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/**
 * PATCH /api/v1/master/produk/{id} — ubah data produk; kode dan jalur tidak bisa diubah (Owner). Satuan jual
 * terkunci selama ada varian berharga atau usulan harga menunggu, karena harga dan riwayatnya dibaca per satuan jual.
 */
export const endpointUbahProduk = {
  id: "ubahProduk",
  metode: "PATCH",
  jalur: "/api/v1/master/produk/{id}",
  ringkasan: "Ubah data produk",
  permintaan: skemaPermintaanUbahProduk,
  respons: { status: 200, deskripsi: "Produk sesudah diubah", skema: skemaResponsProdukKelola },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SATUAN_JUAL_SUDAH_BERHARGA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-permintaan.json", data: contohUbahPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-berhasil.json", data: contohUbahBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/** POST /api/v1/master/produk/{id}/varian — tambah varian tanpa harga (Owner). */
export const endpointBuatVarian = {
  id: "buatVarian",
  metode: "POST",
  jalur: "/api/v1/master/produk/{id}/varian",
  ringkasan: "Tambah varian produk",
  permintaan: skemaIsianVarian,
  respons: { status: 201, deskripsi: "Produk dengan varian baru", skema: skemaResponsProdukKelola },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "VARIAN_SUDAH_ADA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "varian-permintaan.json", data: contohVarianPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "varian-berhasil.json", data: contohVarianBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/** PATCH /api/v1/master/produk/{id}/varian/{varianId} — ubah nama, MOQ, kelipatan, catatan; bukan harga (Owner). */
export const endpointUbahVarian = {
  id: "ubahVarian",
  metode: "PATCH",
  jalur: "/api/v1/master/produk/{id}/varian/{varianId}",
  ringkasan: "Ubah varian produk",
  permintaan: skemaIsianVarian,
  respons: { status: 200, deskripsi: "Produk sesudah varian diubah", skema: skemaResponsProdukKelola },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "VARIAN_SUDAH_ADA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-varian-permintaan.json", data: contohUbahVarianPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-varian-berhasil.json", data: contohUbahVarianBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/** PUT /api/v1/master/produk/{id}/checklist/{kunci} — centang atau batalkan butir manual (Owner). */
export const endpointTandaiChecklist = {
  id: "tandaiChecklist",
  metode: "PUT",
  jalur: "/api/v1/master/produk/{id}/checklist/{kunci}",
  ringkasan: "Tandai butir checklist aktivasi",
  permintaan: skemaPermintaanTandaiChecklist,
  respons: { status: 200, deskripsi: "Produk dengan checklist terbaru", skema: skemaResponsProdukKelola },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "CHECKLIST_OTOMATIS"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "checklist-permintaan.json", data: contohChecklistPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "checklist-berhasil.json", data: contohChecklistBerhasil },
    { nama: "butir-otomatis", jenis: "galat", berkas: "checklist-otomatis.json", data: contohChecklistOtomatis },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/**
 * POST /api/v1/master/produk/{id}/status — ajukan verifikasi, kembalikan ke draf, aktifkan, atau nonaktifkan
 * (MST-02, MST-03; Owner). Mengaktifkan wajib checklist lengkap.
 */
export const endpointUbahStatusProduk = {
  id: "ubahStatusProduk",
  metode: "POST",
  jalur: "/api/v1/master/produk/{id}/status",
  ringkasan: "Ubah status produk",
  permintaan: skemaPermintaanUbahStatusProduk,
  respons: { status: 200, deskripsi: "Produk dengan status baru", skema: skemaResponsProdukKelola },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "STATUS_PRODUK_TIDAK_SESUAI", "CHECKLIST_BELUM_LENGKAP"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "status-permintaan.json", data: contohStatusPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "status-berhasil.json", data: contohStatusBerhasil },
    {
      nama: "checklist-belum-lengkap",
      jenis: "galat",
      berkas: "status-checklist-belum-lengkap.json",
      data: contohStatusChecklistBelumLengkap,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKelola>;

/**
 * DELETE /api/v1/master/produk/{id} — hapus produk draf yang belum pernah dipakai transaksi dan tidak punya usulan
 * harga yang menunggu (MST-09; Owner).
 */
export const endpointHapusProduk = {
  id: "hapusProduk",
  metode: "DELETE",
  jalur: "/api/v1/master/produk/{id}",
  ringkasan: "Hapus produk draf yang belum dipakai",
  permintaan: skemaPermintaanHapusProduk,
  respons: { status: 200, deskripsi: "Id produk yang dihapus", skema: skemaResponsHapusProduk },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "STATUS_PRODUK_TIDAK_SESUAI",
    "PRODUK_SUDAH_DIPAKAI",
    "PERSETUJUAN_SUDAH_DIAJUKAN",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "hapus-permintaan.json", data: contohHapusPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "hapus-berhasil.json", data: contohHapusBerhasil },
    { nama: "sudah-dipakai", jenis: "galat", berkas: "hapus-sudah-dipakai.json", data: contohHapusSudahDipakai },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsHapusProduk>;

/**
 * POST /api/v1/master/produk/{id}/varian/{varianId}/harga — ubah harga varian (MST-05). Manager dan Admin
 * membuat permintaan persetujuan; harga lama tetap berlaku sampai Owner menyetujui. Owner langsung berlaku.
 */
export const endpointAjukanHarga = {
  id: "ajukanHarga",
  metode: "POST",
  jalur: "/api/v1/master/produk/{id}/varian/{varianId}/harga",
  ringkasan: "Ajukan perubahan harga varian",
  permintaan: skemaPermintaanUbahHarga,
  respons: { status: 200, deskripsi: "Produk dan hasil pengajuan", skema: skemaResponsAjukanHarga },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "STATUS_PRODUK_TIDAK_SESUAI", "PERSETUJUAN_SUDAH_DIAJUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "harga-permintaan.json", data: contohHargaPermintaan },
    { nama: "menunggu-persetujuan", jenis: "berhasil", berkas: "harga-menunggu-persetujuan.json", data: contohHargaMenunggu },
    { nama: "langsung-berlaku", jenis: "berhasil", berkas: "harga-langsung-berlaku.json", data: contohHargaLangsungBerlaku },
    { nama: "sudah-diajukan", jenis: "galat", berkas: "harga-sudah-diajukan.json", data: contohHargaSudahDiajukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAjukanHarga>;

/** GET /api/v1/master/produk/{id}/riwayat-harga — riwayat harga semua varian, terbaru di atas. */
export const endpointRiwayatHarga = {
  id: "riwayatHarga",
  metode: "GET",
  jalur: "/api/v1/master/produk/{id}/riwayat-harga",
  ringkasan: "Riwayat harga produk",
  respons: { status: 200, deskripsi: "Riwayat, terbaru di atas", skema: skemaResponsRiwayatHarga },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "riwayat-berhasil.json", data: contohRiwayatBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsRiwayatHarga>;

export const kontrakMasterProduk: KontrakModul = {
  modul: "master-produk",
  endpoint: [
    endpointDaftarProdukKelola,
    endpointDetailProdukKelola,
    endpointBuatProduk,
    endpointUbahProduk,
    endpointBuatVarian,
    endpointUbahVarian,
    endpointTandaiChecklist,
    endpointUbahStatusProduk,
    endpointHapusProduk,
    endpointAjukanHarga,
    endpointRiwayatHarga,
  ],
};
