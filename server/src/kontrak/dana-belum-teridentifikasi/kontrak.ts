import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohCatatBerhasil from "./contoh/catat-berhasil.json";
import contohCatatPermintaan from "./contoh/catat-permintaan.json";
import contohCocokkanBerhasil from "./contoh/cocokkan-berhasil.json";
import contohCocokkanMelebihi from "./contoh/cocokkan-melebihi.json";
import contohCocokkanPermintaan from "./contoh/cocokkan-permintaan.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarKosong from "./contoh/daftar-kosong.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohTidakDitemukan from "./contoh/tidak-ditemukan.json";

/**
 * Kontrak dana belum teridentifikasi (TASK-036; BYR-06, BYR-08; kasus 6 dan 7 `docs/alur-pembayaran.md`; keputusan N59).
 *
 * Aturan yang dikunci kontrak ini:
 * - Uang yang masuk ke rekening atau QRIS resmi tanpa keterangan pesanan dicatat di sini, bukan sebagai pembayaran:
 *   tidak ada pembayaran tanpa pesanan (BYR-08).
 * - Mencocokkan dana membuat satu pembayaran `MENUNGGU_VERIFIKASI` per pesanan. Satu dana boleh dibagi ke beberapa
 *   pesanan (kasus 6); total pencocokan tidak boleh melebihi nominal dana (R16), diperiksa server dan basis data.
 * - Pembayaran hasil pencocokan yang ditolak atau dibalik mengembalikan nominalnya ke sisa dana.
 * - Hanya transfer dan QRIS: uang tunai selalu diterima di kasir. Nilai dana tidak bisa diubah atau dihapus.
 * - Batas waktu pelaporan dana yang belum dicocokkan belum ditetapkan Owner; layar menampilkan umurnya dalam hari.
 */

const skemaId = z.string().min(1);
const skemaKunciIdempotensi = z.uuid();
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();

export const DAFTAR_STATUS_DANA = ["BELUM_DICOCOKKAN", "SEBAGIAN_DICOCOKKAN", "DICOCOKKAN"] as const;
const skemaStatusDana = z.enum(DAFTAR_STATUS_DANA);
const skemaMetodeDana = z.enum(["TRANSFER", "QRIS"]);

const skemaRekeningTujuan = z
  .object({
    id: skemaId,
    /** Label rekening atau akun QRIS resmi yang disalin saat dana dicatat. */
    label: z.string().min(1).max(100),
  })
  .strict();

const skemaPembayaranDana = z
  .object({
    id: skemaId,
    pesanan: z.object({ id: skemaId, nomor: z.string().min(1) }).strict(),
    nominalRp: z.int().min(1),
    status: z.enum(["MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITOLAK"]),
    /** Pembayaran yang dibalik tidak lagi memakai dana ini. */
    dibalik: z.boolean(),
    dicatatOleh: skemaOrang,
    dicatatPada: skemaWaktu,
  })
  .strict();

/** Pembayaran yang masih memakai dana: bukan yang ditolak dan bukan yang dibalik. */
export function memakaiDana(p: { status: string; dibalik: boolean }): boolean {
  return p.status !== "DITOLAK" && !p.dibalik;
}

export const skemaDana = z
  .object({
    id: skemaId,
    /** Penanda penguncian optimis; naik setiap kali dana dicocokkan. */
    versiData: z.int().min(1),
    metode: skemaMetodeDana,
    nominalRp: z.int().min(1),
    tanggalDana: skemaTanggal,
    rekeningTujuan: skemaRekeningTujuan,
    /** Nama pengirim di mutasi; boleh kosong bila mutasi tidak menampilkannya. */
    namaPengirim: z.string().min(1).max(100).nullable(),
    catatan: z.string().min(1).max(300).nullable(),
    status: skemaStatusDana,
    dicocokkanRp: skemaRupiah,
    sisaRp: skemaRupiah,
    /** Hari kalender WIB sejak tanggal dana; dipakai untuk menandai dana yang lama belum dicocokkan. */
    umurHari: z.int().min(0),
    pembayaran: z.array(skemaPembayaranDana),
    dicatatOleh: skemaOrang,
    dicatatPada: skemaWaktu,
    bolehCocokkan: z.boolean(),
    alasanTidakBolehCocokkan: z.string().min(1).nullable(),
  })
  .strict()
  .refine((d) => d.dicocokkanRp + d.sisaRp === d.nominalRp, { error: "Dana dicocokkan ditambah sisa harus sama dengan nominal." })
  .refine((d) => d.dicocokkanRp === d.pembayaran.filter(memakaiDana).reduce((t, p) => t + p.nominalRp, 0), {
    error: "Dana dicocokkan harus jumlah pembayaran yang tidak ditolak dan tidak dibalik.",
  })
  .refine(
    (d) =>
      d.status === (d.dicocokkanRp === 0 ? "BELUM_DICOCOKKAN" : d.sisaRp === 0 ? "DICOCOKKAN" : "SEBAGIAN_DICOCOKKAN"),
    { error: "Status dana harus sesuai nominal yang sudah dicocokkan." },
  )
  .refine((d) => d.bolehCocokkan === (d.alasanTidakBolehCocokkan === null), { error: "Alasan wajib ada bila dan hanya bila pencocokan terhalang." })
  .refine((d) => !d.bolehCocokkan || d.sisaRp > 0, { error: "Dana tanpa sisa tidak bisa dicocokkan lagi." });

export const skemaResponsDana = z.object({ dana: skemaDana }).strict();

export const skemaKueriDaftarDana = z
  .object({
    /** Tanpa saringan: `TERBUKA` (belum atau sebagian dicocokkan), terlama dulu. */
    status: z.enum(["TERBUKA", "DICOCOKKAN", "SEMUA"]).optional(),
  })
  .strict();

/** Paling banyak 200 dana per jawaban, terlama dulu; dana terbuka seharusnya jauh lebih sedikit. */
export const BATAS_DAFTAR_DANA = 200;

export const skemaResponsDaftarDana = z
  .object({
    dana: z.array(skemaDana).max(BATAS_DAFTAR_DANA),
    /** Ringkasan seluruh hasil saringan. */
    ringkasan: z.object({ jumlah: z.int().min(0), totalSisaRp: skemaRupiah }).strict(),
    bolehCatat: z.boolean(),
    alasanTidakBolehCatat: z.string().min(1).nullable(),
    /** Rekening dan akun QRIS resmi dari pengaturan toko; kosong berarti belum diatur Owner. */
    rekeningTujuan: z.array(skemaRekeningTujuan.extend({ metode: skemaMetodeDana })),
  })
  .strict()
  .refine((d) => d.dana.length <= d.ringkasan.jumlah, { error: "Ringkasan harus mencakup semua baris." })
  .refine((d) => d.bolehCatat === (d.alasanTidakBolehCatat === null), { error: "Alasan wajib ada bila dan hanya bila pencatatan terhalang." });

export const skemaPermintaanCatatDana = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    metode: skemaMetodeDana,
    nominalRp: z.int("Nominal harus bilangan bulat rupiah.").min(1, "Nominal minimal Rp1."),
    /** Tanggal dana masuk di mutasi; server menolak tanggal di masa depan. */
    tanggalDana: skemaTanggal,
    rekeningTujuanId: skemaId,
    namaPengirim: z.string().trim().min(2, "Nama pengirim minimal 2 huruf.").max(100).nullable(),
    catatan: z.string().trim().min(1).max(300, "Catatan paling banyak 300 huruf.").nullable(),
  })
  .strict();

export const BATAS_ALOKASI_DANA = 10;

export const skemaPermintaanCocokkanDana = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    alokasi: z
      .array(
        z
          .object({
            pesananId: skemaId,
            nominalRp: z.int("Nominal harus bilangan bulat rupiah.").min(1, "Nominal minimal Rp1."),
          })
          .strict(),
      )
      .min(1, "Pilih minimal satu pesanan.")
      .max(BATAS_ALOKASI_DANA, `Paling banyak ${String(BATAS_ALOKASI_DANA)} pesanan sekali cocokkan.`),
  })
  .strict()
  .refine((p) => new Set(p.alokasi.map((a) => a.pesananId)).size === p.alokasi.length, {
    error: "Satu pesanan hanya boleh muncul sekali.",
    path: ["alokasi"],
  });

export type Dana = z.infer<typeof skemaDana>;
export type PermintaanCatatDana = z.infer<typeof skemaPermintaanCatatDana>;
export type PermintaanCocokkanDana = z.infer<typeof skemaPermintaanCocokkanDana>;

const contohAksesDitolakEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;

/** GET /api/v1/dana-belum-teridentifikasi — dana yang menunggu dicocokkan. BYR LIHAT. */
export const endpointDaftarDana = {
  id: "daftarDanaBelumTeridentifikasi",
  metode: "GET",
  jalur: "/api/v1/dana-belum-teridentifikasi",
  ringkasan: "Daftar dana belum teridentifikasi",
  kueri: skemaKueriDaftarDana,
  respons: { status: 200, deskripsi: "Dana sesuai saringan, terlama dulu", skema: skemaResponsDaftarDana },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "daftar-kosong.json", data: contohDaftarKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarDana>;

/** GET /api/v1/dana-belum-teridentifikasi/{id} — satu dana beserta pembayaran hasil pencocokannya. BYR LIHAT. */
export const endpointDetailDana = {
  id: "detailDanaBelumTeridentifikasi",
  metode: "GET",
  jalur: "/api/v1/dana-belum-teridentifikasi/{id}",
  ringkasan: "Detail dana belum teridentifikasi",
  respons: { status: 200, deskripsi: "Dana dan pembayaran hasil pencocokan", skema: skemaResponsDana },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "tidak-ditemukan.json", data: contohTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDana>;

/** POST /api/v1/dana-belum-teridentifikasi — catat dana masuk tanpa keterangan (kasus 7). BYR KELOLA. */
export const endpointCatatDana = {
  id: "catatDanaBelumTeridentifikasi",
  metode: "POST",
  jalur: "/api/v1/dana-belum-teridentifikasi",
  ringkasan: "Catat dana belum teridentifikasi",
  permintaan: skemaPermintaanCatatDana,
  respons: { status: 201, deskripsi: "Dana tercatat, belum dicocokkan", skema: skemaResponsDana },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "METODE_TIDAK_TERSEDIA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "catat-permintaan.json", data: contohCatatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "catat-berhasil.json", data: contohCatatBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDana>;

/** POST /api/v1/dana-belum-teridentifikasi/{id}/cocokkan — bagi dana ke satu atau beberapa pesanan (kasus 6). BYR KELOLA. */
export const endpointCocokkanDana = {
  id: "cocokkanDanaBelumTeridentifikasi",
  metode: "POST",
  jalur: "/api/v1/dana-belum-teridentifikasi/{id}/cocokkan",
  ringkasan: "Cocokkan dana dengan pesanan",
  permintaan: skemaPermintaanCocokkanDana,
  respons: { status: 200, deskripsi: "Pembayaran menunggu verifikasi dibuat untuk tiap pesanan", skema: skemaResponsDana },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "DANA_SUDAH_DIUBAH",
    "ALOKASI_MELEBIHI_DANA",
    "PESANAN_TIDAK_MENERIMA_PEMBAYARAN",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "cocokkan-permintaan.json", data: contohCocokkanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "cocokkan-berhasil.json", data: contohCocokkanBerhasil },
    { nama: "melebihi", jenis: "galat", berkas: "cocokkan-melebihi.json", data: contohCocokkanMelebihi },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDana>;

export const kontrakDanaBelumTeridentifikasi: KontrakModul = {
  modul: "dana-belum-teridentifikasi",
  endpoint: [endpointDaftarDana, endpointDetailDana, endpointCatatDana, endpointCocokkanDana],
};
