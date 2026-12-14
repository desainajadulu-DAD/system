import { z } from "zod";
import { skemaPeran, skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohHargaBerhasil from "./contoh/harga-berhasil.json";
import contohHargaMasihMenunggu from "./contoh/harga-masih-menunggu.json";
import contohHargaPermintaan from "./contoh/harga-permintaan.json";
import contohKeputusanBerhasil from "./contoh/keputusan-berhasil.json";
import contohKeputusanPermintaan from "./contoh/keputusan-permintaan.json";
import contohKeputusanSendiri from "./contoh/keputusan-diri-sendiri.json";
import contohKonfirmasiBerhasil from "./contoh/konfirmasi-berhasil.json";
import contohKonfirmasiPermintaan from "./contoh/konfirmasi-permintaan.json";
import contohProdukBerhasil from "./contoh/produk-berhasil.json";
import contohSatuanBerhasil from "./contoh/satuan-berhasil.json";
import contohStatusBelumLengkap from "./contoh/status-belum-lengkap.json";
import contohStatusBerhasil from "./contoh/status-berhasil.json";
import contohStatusPermintaan from "./contoh/status-permintaan.json";
import contohTidakDitemukan from "./contoh/tidak-ditemukan.json";
import contohUbahBerhasil from "./contoh/ubah-berhasil.json";
import contohUbahPermintaan from "./contoh/ubah-permintaan.json";

/**
 * Kontrak katalog dan harga (TASK-023 frontend; dipenuhi server di TASK-019, TASK-020, TASK-021).
 * Sumber: PRD MST-01 sampai MST-09, `docs/bisnis/02-master-satuan.md` bagian 2, 6, 7, dan 9, keputusan A4 dan B1–B8.
 *
 * Aturan yang dikunci kontrak ini:
 * - Data yang belum diberikan Owner bernilai `null` dan tampil "Belum diatur"; tidak ada nilai karangan.
 * - MOQ dan kelipatan order adalah dua kolom terpisah per varian (bagian 7).
 * - Produk baru aktif bila 13 butir checklist bagian 9 terpenuhi; status diubah Owner (MST-03).
 * - Harga disimpan sebagai bilangan bulat rupiah per varian dan rentang jumlah. Usulan harga dari Manager
 *   baru berlaku setelah Owner menyetujui; usulan lama tidak pernah dihapus (MST-05). Pemohon tidak memutuskan
 *   usulannya sendiri (APV-02); harga yang diisi Owner langsung tercatat "disetujui Owner" (keputusan N30, menunggu
 *   konfirmasi Owner).
 * - Produk tanpa harga disetujui ditandai "harga lewat penawaran" (MST-08).
 * - Varian tidak dihapus, hanya dinonaktifkan (MST-09).
 */

const DASAR = "/api/v1/master";

const skemaKunciIdempotensi = z.uuid();
const skemaTanggal = z.iso.date();
const skemaTeksPendek = z.string().trim().min(1).max(120);

/** Kode satuan resmi: `02-master-satuan.md` bagian 2 ditambah BLOK (keputusan A4). */
export const DAFTAR_KODE_SATUAN = [
  "PCS",
  "LBR",
  "BUKU",
  "SET",
  "UNIT",
  "PROYEK",
  "M2",
  "M",
  "M1",
  "ROLL",
  "BATANG",
  "KG",
  "GR",
  "L",
  "ML",
  "TITIK",
  "JAM",
  "HARI",
  "BLOK",
] as const;

export const skemaKodeSatuan = z.enum(DAFTAR_KODE_SATUAN);
export const skemaJalurProduk = z.enum(["CETAK", "PROYEK"]);
export const skemaStatusProduk = z.enum(["DRAF", "PERLU_VERIFIKASI", "AKTIF", "NONAKTIF"]);

export const skemaSatuan = z
  .object({
    kode: skemaKodeSatuan,
    simbol: z.string().min(1),
    nama: z.string().min(1),
    penggunaan: z.string().min(1),
    /** Satuan yang tidak tertulis di bagian 2 diberi catatan sumber keputusannya. */
    catatan: z.string().min(1).nullable(),
  })
  .strict();

export const skemaEstimasi = z
  .object({
    min: z.int().min(1),
    maks: z.int().min(1),
    satuan: z.enum(["HARI_KERJA", "MINGGU"]),
  })
  .strict()
  .refine((e) => e.maks >= e.min, {
    error: "Estimasi paling lama tidak boleh lebih kecil dari paling cepat.",
  });

export const skemaVarian = z
  .object({
    id: z.string().regex(/^[PW]\d{2}-V\d+$/),
    nama: skemaTeksPendek,
    /** Ukuran, bahan, warna, model, atau finishing (bagian 6 butir 9–10). */
    spesifikasi: z.string().trim().min(1).max(300).nullable(),
    moq: z.int().min(1).nullable(),
    kelipatan: z.int().min(1).nullable(),
    aktif: z.boolean(),
  })
  .strict();

/** Butir checklist aktivasi, urut sama dengan `02-master-satuan.md` bagian 9. */
export const DAFTAR_BUTIR_CHECKLIST = [
  "KODE_UNIK",
  "KATEGORI",
  "SATUAN_JUAL",
  "SATUAN_PRODUKSI",
  "SATUAN_PEMBELIAN",
  "KONVERSI",
  "VARIAN",
  "MOQ_KELIPATAN",
  "BOM",
  "HPP",
  "HARGA",
  "ESTIMASI",
  "UJI_DOKUMEN",
] as const;
export const skemaButirChecklist = z.enum(DAFTAR_BUTIR_CHECKLIST);

/** Butir yang datanya belum ada di sistem (konversi, BOM, HPP, uji dokumen) dikonfirmasi Owner dengan tangan. */
export const BUTIR_KONFIRMASI = ["KONVERSI", "BOM", "HPP", "UJI_DOKUMEN"] as const;
export const skemaButirKonfirmasi = z.enum(BUTIR_KONFIRMASI);

export const skemaPelakuMaster = z
  .object({ id: z.string().min(1), nama: z.string().min(1), peran: skemaPeran })
  .strict();

export const skemaKonfirmasi = z
  .object({
    butir: skemaButirKonfirmasi,
    oleh: skemaPelakuMaster,
    pada: skemaWaktu,
  })
  .strict();

export const skemaHasilChecklist = z
  .object({
    butir: skemaButirChecklist,
    label: z.string().min(1),
    cara: z.enum(["OTOMATIS", "KONFIRMASI"]),
    terpenuhi: z.boolean(),
    keterangan: z.string().min(1),
  })
  .strict();

export const skemaProduk = z
  .object({
    kode: z.string().regex(/^[PW]\d{2}$/),
    nama: skemaTeksPendek,
    kategori: skemaTeksPendek,
    subkategori: skemaTeksPendek.nullable(),
    jalur: skemaJalurProduk,
    satuanJual: skemaKodeSatuan.nullable(),
    satuanProduksi: skemaKodeSatuan.nullable(),
    satuanPembelian: skemaKodeSatuan.nullable(),
    estimasi: skemaEstimasi.nullable(),
    /** Boleh dijual langsung di kasir (MST-02); hanya berlaku bila produk AKTIF dan berharga. */
    bolehKasir: z.boolean(),
    /** Wajib bercatatan sebelum dibayar di kasir, misalnya stempel (TASK-115, keputusan N41). */
    wajibCatatanKasir: z.boolean(),
    /** Pesanan kasir berisi produk ini masuk antrean dikerjakan → diperiksa (TASK-116, keputusan N42). */
    perluDikerjakanKasir: z.boolean(),
    status: skemaStatusProduk,
    /** Kutipan dokumen bisnis untuk data yang belum pasti, agar Owner tahu asal pilihannya. */
    catatanSumber: z.string().min(1).nullable(),
    varian: z.array(skemaVarian).min(1),
    konfirmasi: z.array(skemaKonfirmasi),
    /** Sudah dipakai transaksi: tidak bisa dihapus, hanya dinonaktifkan (MST-09). */
    terpakaiTransaksi: z.boolean(),
    diubahPada: skemaWaktu,
  })
  .strict();

export const skemaTingkatHarga = z
  .object({
    idVarian: z.string().regex(/^[PW]\d{2}-V\d+$/),
    jumlahMin: z.int().min(1),
    /** Kosong berarti "ke atas"; hanya boleh di rentang terakhir satu varian. */
    jumlahMaks: z.int().min(1).nullable(),
    hargaRp: z.int().min(1),
  })
  .strict();

export const skemaStatusUsulan = z.enum(["MENUNGGU_PERSETUJUAN", "DISETUJUI", "DITOLAK"]);

export const skemaUsulanHarga = z
  .object({
    id: z.string().regex(/^HRG-[PW]\d{2}-\d+$/),
    kodeProduk: z.string().regex(/^[PW]\d{2}$/),
    status: skemaStatusUsulan,
    tingkat: z.array(skemaTingkatHarga).min(1),
    berlakuMulai: skemaTanggal,
    alasan: z.string().trim().min(1).max(500),
    diajukan: z.object({ oleh: skemaPelakuMaster, pada: skemaWaktu }).strict(),
    keputusan: z
      .object({
        oleh: skemaPelakuMaster,
        pada: skemaWaktu,
        catatan: z.string().trim().max(500).nullable(),
      })
      .strict()
      .nullable(),
  })
  .strict();

/** Keadaan harga satu produk untuk daftar: disetujui dan berlaku, menunggu Owner, atau belum ada (penawaran). */
export const skemaKeadaanHarga = z.enum(["BERLAKU", "MENUNGGU", "PENAWARAN"]);

export const skemaRingkasanProduk = z
  .object({
    produk: skemaProduk,
    checklist: z.object({ terpenuhi: z.int().min(0), total: z.int().min(1) }).strict(),
    harga: skemaKeadaanHarga,
  })
  .strict();

export const skemaDetailProduk = z
  .object({
    produk: skemaProduk,
    checklist: z.array(skemaHasilChecklist).length(DAFTAR_BUTIR_CHECKLIST.length),
    /** Usulan disetujui yang berlaku hari ini (WIB); kosong berarti "harga lewat penawaran". */
    hargaBerlaku: skemaUsulanHarga.nullable(),
    /** Semua usulan produk ini, terbaru dulu; tidak ada yang dihapus. */
    riwayatHarga: z.array(skemaUsulanHarga),
  })
  .strict();

export const skemaPermintaanUbahProduk = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    nama: skemaTeksPendek,
    kategori: skemaTeksPendek,
    subkategori: skemaTeksPendek.nullable(),
    satuanJual: skemaKodeSatuan.nullable(),
    satuanProduksi: skemaKodeSatuan.nullable(),
    satuanPembelian: skemaKodeSatuan.nullable(),
    estimasi: skemaEstimasi.nullable(),
    bolehKasir: z.boolean(),
    wajibCatatanKasir: z.boolean(),
    perluDikerjakanKasir: z.boolean(),
    /** Varian lama membawa `id`; varian baru tanpa `id`. Varian lama yang tidak dikirim ditolak (tidak dihapus). */
    varian: z
      .array(
        z
          .object({
            id: z
              .string()
              .regex(/^[PW]\d{2}-V\d+$/)
              .nullable(),
            nama: skemaTeksPendek,
            spesifikasi: z.string().trim().min(1).max(300).nullable(),
            moq: z.int().min(1).nullable(),
            kelipatan: z.int().min(1).nullable(),
            aktif: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(30),
  })
  .strict();

export const skemaPermintaanKonfirmasi = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    butir: skemaButirKonfirmasi,
    terpenuhi: z.boolean(),
  })
  .strict();

export const skemaPermintaanUbahStatus = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    status: skemaStatusProduk,
    alasan: z.string().trim().min(3, "Tulis alasan perubahan status.").max(500),
  })
  .strict();

export const skemaPermintaanUsulanHarga = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    tingkat: z.array(skemaTingkatHarga).min(1).max(100),
    berlakuMulai: skemaTanggal,
    alasan: z.string().trim().min(3, "Tulis alasan atau dasar harga.").max(500),
  })
  .strict();

export const skemaPermintaanKeputusanHarga = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    keputusan: z.enum(["SETUJUI", "TOLAK"]),
    catatan: z.string().trim().max(500).nullable(),
  })
  .strict()
  .refine((k) => k.keputusan === "SETUJUI" || (k.catatan !== null && k.catatan.length >= 3), {
    error: "Tulis alasan penolakan.",
    path: ["catatan"],
  });

const galatAkses = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
} as const;
const galatTidakAda = {
  nama: "tidak-ditemukan",
  jenis: "galat",
  berkas: "tidak-ditemukan.json",
  data: contohTidakDitemukan,
} as const;
const responsDetail = {
  status: 200,
  deskripsi: "Detail produk terbaru",
  skema: skemaDetailProduk,
} as const;
const responsUsulan = z.object({ usulan: skemaUsulanHarga }).strict();

export const endpointDaftarSatuan = {
  id: "daftarSatuan",
  metode: "GET",
  jalur: `${DASAR}/satuan`,
  ringkasan: "Satuan resmi DAD (MST-01); semua peran internal yang masuk",
  respons: {
    status: 200,
    deskripsi: "Daftar satuan",
    skema: z.object({ satuan: z.array(skemaSatuan) }).strict(),
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "satuan-berhasil.json",
      data: contohSatuanBerhasil,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointDaftarProduk = {
  id: "daftarProdukMaster",
  metode: "GET",
  jalur: `${DASAR}/produk`,
  ringkasan: "Produk dua jalur dengan kemajuan checklist, keadaan harga, dan usulan yang menunggu Owner",
  respons: {
    status: 200,
    deskripsi: "Daftar produk",
    skema: z
      .object({
        produk: z.array(skemaRingkasanProduk),
        usulanMenunggu: z.array(skemaUsulanHarga),
      })
      .strict(),
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "produk-berhasil.json",
      data: contohProdukBerhasil,
    },
    galatAkses,
  ],
} as const satisfies KontrakEndpoint;

export const endpointDetailProduk = {
  id: "detailProdukMaster",
  metode: "GET",
  jalur: `${DASAR}/produk/{kode}`,
  ringkasan: "Produk, varian, checklist aktivasi, harga berlaku, dan riwayat harga",
  respons: responsDetail,
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "detail-berhasil.json",
      data: contohDetailBerhasil,
    },
    galatTidakAda,
  ],
} as const satisfies KontrakEndpoint;

export const endpointUbahProduk = {
  id: "ubahProdukMaster",
  metode: "PUT",
  jalur: `${DASAR}/produk/{kode}`,
  ringkasan: "Ubah data produk dan varian (Owner dan Manager); produk aktif tidak boleh jadi tidak lengkap",
  permintaan: skemaPermintaanUbahProduk,
  respons: responsDetail,
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PRODUK_BELUM_LENGKAP"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "ubah-permintaan.json",
      data: contohUbahPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "ubah-berhasil.json",
      data: contohUbahBerhasil,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointKonfirmasiChecklist = {
  id: "konfirmasiChecklistProduk",
  metode: "POST",
  jalur: `${DASAR}/produk/{kode}/konfirmasi`,
  ringkasan: "Owner menandai butir checklist yang diperiksa tangan (konversi, BOM, HPP, uji dokumen)",
  permintaan: skemaPermintaanKonfirmasi,
  respons: responsDetail,
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "konfirmasi-permintaan.json",
      data: contohKonfirmasiPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "konfirmasi-berhasil.json",
      data: contohKonfirmasiBerhasil,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointUbahStatusProduk = {
  id: "ubahStatusProduk",
  metode: "POST",
  jalur: `${DASAR}/produk/{kode}/status`,
  ringkasan: "Owner mengubah status produk; aktif hanya bila checklist lengkap (MST-03)",
  permintaan: skemaPermintaanUbahStatus,
  respons: responsDetail,
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PRODUK_BELUM_LENGKAP"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "status-permintaan.json",
      data: contohStatusPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "status-berhasil.json",
      data: contohStatusBerhasil,
    },
    {
      nama: "belum-lengkap",
      jenis: "galat",
      berkas: "status-belum-lengkap.json",
      data: contohStatusBelumLengkap,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointUsulanHarga = {
  id: "ajukanHargaProduk",
  metode: "POST",
  jalur: `${DASAR}/produk/{kode}/harga`,
  ringkasan: "Ajukan daftar harga per varian dan rentang jumlah; dari Manager menunggu Owner (MST-05)",
  permintaan: skemaPermintaanUsulanHarga,
  respons: { status: 201, deskripsi: "Usulan tercatat", skema: responsUsulan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "USULAN_HARGA_MASIH_MENUNGGU"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "harga-permintaan.json",
      data: contohHargaPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "harga-berhasil.json",
      data: contohHargaBerhasil,
    },
    {
      nama: "masih-menunggu",
      jenis: "galat",
      berkas: "harga-masih-menunggu.json",
      data: contohHargaMasihMenunggu,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointKeputusanHarga = {
  id: "putuskanHargaProduk",
  metode: "POST",
  jalur: `${DASAR}/harga/{id}/keputusan`,
  ringkasan: "Owner menyetujui atau menolak usulan harga; pemohon tidak memutuskan usulannya sendiri",
  permintaan: skemaPermintaanKeputusanHarga,
  respons: {
    status: 200,
    deskripsi: "Usulan diputuskan",
    skema: responsUsulan,
  },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "PERSETUJUAN_SUDAH_DIPUTUSKAN",
    "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
  ],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "keputusan-permintaan.json",
      data: contohKeputusanPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "keputusan-berhasil.json",
      data: contohKeputusanBerhasil,
    },
    {
      nama: "diri-sendiri",
      jenis: "galat",
      berkas: "keputusan-diri-sendiri.json",
      data: contohKeputusanSendiri,
    },
  ],
} as const satisfies KontrakEndpoint;

export const kontrakMaster: KontrakModul = {
  modul: "master",
  endpoint: [
    endpointDaftarSatuan,
    endpointDaftarProduk,
    endpointDetailProduk,
    endpointUbahProduk,
    endpointKonfirmasiChecklist,
    endpointUbahStatusProduk,
    endpointUsulanHarga,
    endpointKeputusanHarga,
  ],
};

export type KodeSatuan = z.infer<typeof skemaKodeSatuan>;
export type Satuan = z.infer<typeof skemaSatuan>;
export type JalurProduk = z.infer<typeof skemaJalurProduk>;
export type StatusProduk = z.infer<typeof skemaStatusProduk>;
export type Estimasi = z.infer<typeof skemaEstimasi>;
export type Varian = z.infer<typeof skemaVarian>;
export type ButirChecklist = z.infer<typeof skemaButirChecklist>;
export type ButirKonfirmasi = z.infer<typeof skemaButirKonfirmasi>;
export type PelakuMaster = z.infer<typeof skemaPelakuMaster>;
export type HasilChecklist = z.infer<typeof skemaHasilChecklist>;
export type Produk = z.infer<typeof skemaProduk>;
export type TingkatHarga = z.infer<typeof skemaTingkatHarga>;
export type UsulanHarga = z.infer<typeof skemaUsulanHarga>;
export type StatusUsulan = z.infer<typeof skemaStatusUsulan>;
export type KeadaanHarga = z.infer<typeof skemaKeadaanHarga>;
export type RingkasanProduk = z.infer<typeof skemaRingkasanProduk>;
export type DetailProduk = z.infer<typeof skemaDetailProduk>;
export type PermintaanUbahProduk = z.infer<typeof skemaPermintaanUbahProduk>;
export type PermintaanKonfirmasi = z.infer<typeof skemaPermintaanKonfirmasi>;
export type PermintaanUbahStatus = z.infer<typeof skemaPermintaanUbahStatus>;
export type PermintaanUsulanHarga = z.infer<typeof skemaPermintaanUsulanHarga>;
export type PermintaanKeputusanHarga = z.infer<typeof skemaPermintaanKeputusanHarga>;
