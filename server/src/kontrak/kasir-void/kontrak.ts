import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaMetodeBayar, skemaRupiah } from "@/kontrak/kasir/kontrak";
import contohAjukanBerhasil from "./contoh/ajukan-berhasil.json";
import contohAjukanPermintaan from "./contoh/ajukan-permintaan.json";
import contohAjukanSudahDiajukan from "./contoh/ajukan-sudah-diajukan.json";
import contohAjukanSesiDitutup from "./contoh/ajukan-sesi-ditutup.json";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarKosong from "./contoh/daftar-kosong.json";
import contohKeputusanDiriSendiri from "./contoh/keputusan-diri-sendiri.json";
import contohKeputusanPermintaanSetuju from "./contoh/keputusan-permintaan-setuju.json";
import contohKeputusanPermintaanTolak from "./contoh/keputusan-permintaan-tolak.json";
import contohKeputusanSetuju from "./contoh/keputusan-setuju.json";
import contohKeputusanSudahDiputuskan from "./contoh/keputusan-sudah-diputuskan.json";
import contohKeputusanTolak from "./contoh/keputusan-tolak.json";
import contohTransaksiSesiBerhasil from "./contoh/transaksi-sesi-berhasil.json";

/**
 * Kontrak batal (void) transaksi kasir (TASK-117; F-070; keputusan Owner N21, 14 Desember 2026).
 *
 * Aturan yang dikunci kontrak ini:
 * - Void tidak menghapus apa pun. Void yang disetujui mencatat pembayaran pembalik (`DIBALIK`) yang merujuk
 *   pembayaran asal dan menandai pesanan `DIBATALKAN`; transaksi asal tetap tampil dengan tanda dibatalkan.
 * - Alasan wajib. Void hanya untuk transaksi di sesi kasir yang masih dibuka; setelah tutup kasir, koreksi lewat
 *   refund (`docs/alur-pembayaran.md` bagian 7, bukan dari laci). Pengajuan yang belum diputuskan saat kasir ditutup
 *   menjadi `KEDALUWARSA`.
 * - Penyetuju (N21): void yang diajukan kasir disetujui Manager; void yang diajukan Manager disetujui Owner; Owner
 *   boleh menyetujui void siapa pun. Pengaju tidak boleh memutuskan void-nya sendiri. Menolak wajib beralasan.
 * - Uang tunai dikembalikan dari laci hanya setelah void disetujui. Dana QRIS atau transfer yang sudah masuk tidak
 *   dikembalikan dari laci (`uangDikembalikanRp` `null`).
 */

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaKunciIdempotensi = z.uuid();
const skemaAlasan = z.string().trim().min(1, "Alasan wajib diisi.").max(500, "Alasan maksimal 500 huruf.");

export const skemaStatusVoid = z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK", "KEDALUWARSA"]);
export const skemaPeranPenyetujuVoid = z.enum(["MANAGER", "OWNER"]);
export const skemaKeputusanVoid = z.enum(["SETUJUI", "TOLAK"]);

/** Salinan ringkas transaksi yang dimintakan void. */
export const skemaTransaksiVoid = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    totalRp: skemaRupiah,
    metode: skemaMetodeBayar,
    dibuatPada: skemaWaktu,
  })
  .strict();

export const skemaPengajuanVoid = z
  .object({
    id: z.string().min(1),
    transaksi: skemaTransaksiVoid,
    sesiId: z.string().min(1),
    alasan: skemaAlasan,
    status: skemaStatusVoid,
    diajukanOleh: skemaOrang,
    diajukanPada: skemaWaktu,
    /** Peran yang diminta menyetujui; Owner selalu boleh (N21). */
    peranPenyetuju: skemaPeranPenyetujuVoid,
    keputusan: z
      .object({ oleh: skemaOrang, pada: skemaWaktu, catatan: skemaAlasan.nullable() })
      .strict()
      .nullable(),
    /** Tunai yang diambil dari laci untuk pelanggan; hanya untuk void tunai yang disetujui. */
    uangDikembalikanRp: skemaRupiah.nullable(),
    /** Apakah pengguna yang meminta data ini boleh menyetujui atau menolak pengajuan ini sekarang. */
    bolehDiputuskan: z.boolean(),
  })
  .strict()
  .refine((v) => (v.status === "DISETUJUI" || v.status === "DITOLAK") === (v.keputusan !== null), {
    error: "Hanya pengajuan yang disetujui atau ditolak yang punya keputusan.",
    path: ["keputusan"],
  })
  .refine((v) => v.status !== "DITOLAK" || (v.keputusan?.catatan ?? null) !== null, {
    error: "Penolakan wajib beralasan.",
    path: ["keputusan", "catatan"],
  })
  .refine((v) => v.keputusan === null || v.keputusan.oleh.id !== v.diajukanOleh.id, {
    error: "Pengaju tidak boleh memutuskan void-nya sendiri.",
    path: ["keputusan", "oleh"],
  })
  .refine(
    (v) =>
      v.uangDikembalikanRp === (v.status === "DISETUJUI" && v.transaksi.metode === "TUNAI" ? v.transaksi.totalRp : null),
    { error: "Uang dikembalikan hanya untuk void tunai yang disetujui, sebesar total transaksi.", path: ["uangDikembalikanRp"] },
  )
  .refine((v) => v.status === "MENUNGGU" || !v.bolehDiputuskan, {
    error: "Pengajuan yang sudah selesai tidak bisa diputuskan lagi.",
    path: ["bolehDiputuskan"],
  });

/** Satu transaksi di daftar transaksi sesi, untuk memilih yang akan di-void. */
export const skemaTransaksiSesi = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    dibuatPada: skemaWaktu,
    /** Nama salinan pelanggan; `null` = "Pelanggan umum". */
    pelanggan: z.string().min(1).nullable(),
    /** Ringkasan barang siap tampil, misalnya "Stempel Flash × 1, Stiker A3 × 2". */
    ringkasanBarang: z.string().min(1),
    totalRp: skemaRupiah,
    metode: skemaMetodeBayar,
    dibatalkan: z.boolean(),
    /** Pengajuan void terakhir; `null` bila belum pernah diajukan. */
    void: skemaPengajuanVoid.nullable(),
    /** Pengguna ini boleh mengajukan void sekarang (sesi dibuka, belum dibatalkan, tidak ada yang menunggu). */
    bolehDiajukanVoid: z.boolean(),
  })
  .strict()
  .refine((t) => t.dibatalkan === (t.void?.status === "DISETUJUI"), {
    error: "Transaksi dibatalkan bila dan hanya bila void terakhirnya disetujui.",
    path: ["dibatalkan"],
  })
  .refine((t) => !t.bolehDiajukanVoid || (!t.dibatalkan && t.void?.status !== "MENUNGGU"), {
    error: "Void tidak bisa diajukan untuk transaksi yang sudah dibatalkan atau masih menunggu keputusan.",
    path: ["bolehDiajukanVoid"],
  });

export const skemaPermintaanAjukanVoid = z.object({ kunciIdempotensi: skemaKunciIdempotensi, alasan: skemaAlasan }).strict();

export const skemaPermintaanKeputusanVoid = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, keputusan: skemaKeputusanVoid, catatan: skemaAlasan.nullable() })
  .strict()
  .refine((k) => k.keputusan === "SETUJUI" || k.catatan !== null, { error: "Alasan penolakan wajib diisi.", path: ["catatan"] });

export const skemaKueriDaftarVoid = z.object({ status: skemaStatusVoid.optional() }).strict();

export const skemaResponsTransaksiSesi = z.object({ transaksi: z.array(skemaTransaksiSesi) }).strict();
export const skemaResponsPengajuanVoid = z.object({ void: skemaPengajuanVoid }).strict();
export const skemaResponsDaftarVoid = z.object({ void: z.array(skemaPengajuanVoid) }).strict();

export type PengajuanVoid = z.infer<typeof skemaPengajuanVoid>;
export type TransaksiSesi = z.infer<typeof skemaTransaksiSesi>;
export type StatusVoid = z.infer<typeof skemaStatusVoid>;

const contohAkses = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;

/** GET /api/v1/kasir/sesi/{id}/transaksi — transaksi satu sesi kasir, terbaru di atas, dengan status void. */
export const endpointTransaksiSesi = {
  id: "transaksiSesiKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/sesi/{id}/transaksi",
  ringkasan: "Daftar transaksi sesi kasir",
  respons: { status: 200, deskripsi: "Transaksi sesi dengan pengajuan void terakhir", skema: skemaResponsTransaksiSesi },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "transaksi-sesi-berhasil.json", data: contohTransaksiSesiBerhasil },
    contohAkses,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTransaksiSesi>;

/** POST /api/v1/kasir/transaksi/{id}/void — ajukan void dengan alasan; belum mengubah uang atau pesanan. */
export const endpointAjukanVoid = {
  id: "ajukanVoidKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/transaksi/{id}/void",
  ringkasan: "Ajukan void transaksi kasir",
  permintaan: skemaPermintaanAjukanVoid,
  respons: { status: 201, deskripsi: "Pengajuan void menunggu persetujuan", skema: skemaResponsPengajuanVoid },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SESI_KASIR_SUDAH_DITUTUP", "VOID_TIDAK_BISA_DIAJUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ajukan-permintaan.json", data: contohAjukanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ajukan-berhasil.json", data: contohAjukanBerhasil },
    { nama: "sudah-diajukan", jenis: "galat", berkas: "ajukan-sudah-diajukan.json", data: contohAjukanSudahDiajukan },
    { nama: "sesi-ditutup", jenis: "galat", berkas: "ajukan-sesi-ditutup.json", data: contohAjukanSesiDitutup },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengajuanVoid>;

/** GET /api/v1/kasir/void — pengajuan void, terbaru di atas; saring `status=MENUNGGU` untuk antrean persetujuan. */
export const endpointDaftarVoid = {
  id: "daftarVoidKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/void",
  ringkasan: "Daftar pengajuan void kasir",
  kueri: skemaKueriDaftarVoid,
  respons: { status: 200, deskripsi: "Pengajuan void", skema: skemaResponsDaftarVoid },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "daftar-kosong.json", data: contohDaftarKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarVoid>;

/** POST /api/v1/kasir/void/{id}/keputusan — Manager atau Owner menyetujui atau menolak void (N21). */
export const endpointKeputusanVoid = {
  id: "putuskanVoidKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/void/{id}/keputusan",
  ringkasan: "Setujui atau tolak void kasir",
  permintaan: skemaPermintaanKeputusanVoid,
  respons: { status: 200, deskripsi: "Void diputuskan; bila disetujui transaksi dibatalkan", skema: skemaResponsPengajuanVoid },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
    "PERSETUJUAN_SUDAH_DIPUTUSKAN",
    "SESI_KASIR_SUDAH_DITUTUP",
  ],
  contoh: [
    {
      nama: "permintaan-setuju",
      jenis: "permintaan",
      berkas: "keputusan-permintaan-setuju.json",
      data: contohKeputusanPermintaanSetuju,
    },
    { nama: "setuju", jenis: "berhasil", berkas: "keputusan-setuju.json", data: contohKeputusanSetuju },
    {
      nama: "permintaan-tolak",
      jenis: "permintaan",
      berkas: "keputusan-permintaan-tolak.json",
      data: contohKeputusanPermintaanTolak,
    },
    { nama: "tolak", jenis: "berhasil", berkas: "keputusan-tolak.json", data: contohKeputusanTolak },
    { nama: "diri-sendiri", jenis: "galat", berkas: "keputusan-diri-sendiri.json", data: contohKeputusanDiriSendiri },
    {
      nama: "sudah-diputuskan",
      jenis: "galat",
      berkas: "keputusan-sudah-diputuskan.json",
      data: contohKeputusanSudahDiputuskan,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengajuanVoid>;

export const kontrakKasirVoid: KontrakModul = {
  modul: "kasir-void",
  endpoint: [endpointTransaksiSesi, endpointAjukanVoid, endpointDaftarVoid, endpointKeputusanVoid],
};
