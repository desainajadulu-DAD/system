import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohBacaBerhasil from "./contoh/baca-berhasil.json";
import contohBacaTanpaUang from "./contoh/baca-tanpa-uang.json";
import contohCatatBerhasil from "./contoh/catat-berhasil.json";
import contohCatatMasihTerbuka from "./contoh/catat-masih-terbuka.json";
import contohCatatPermintaan from "./contoh/catat-permintaan.json";
import contohTindakanBelumDisetujui from "./contoh/tindakan-belum-disetujui.json";
import contohTindakanBerhasil from "./contoh/tindakan-berhasil.json";
import contohTindakanNilai from "./contoh/tindakan-nilai.json";
import contohTindakanTerapkan from "./contoh/tindakan-terapkan.json";

/**
 * Kontrak permintaan perubahan order (TASK-043b; F-038; PSN-06; SOP 03 bagian 12; `docs/workflow-tim.md` 4.3; N67).
 *
 * Alur: staf mencatat permintaan pelanggan → Desainer (Jalur Cetak), tim workshop (Jalur Proyek), atau Admin menilai
 * dampaknya → Admin membuat penawaran revisi dari versi yang berlaku lalu mengirimnya → pelanggan menyetujui lewat
 * tautan → permintaan diajukan ke Owner (N67: setiap perubahan order, berapa pun nilainya) → setelah disetujui,
 * perubahan diterapkan dan pesanan memakai versi revisi. Selama belum diterapkan, produksi tetap memakai spesifikasi
 * lama. Uang (total, selisih, syarat DP) hanya dikirim ke peran yang boleh melihat pembayaran.
 */

const skemaStatusPesanan = z.enum(DAFTAR_STATUS_PESANAN);
const skemaKunciIdempotensi = z.uuid();
const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaJejak = z.object({ oleh: skemaOrang, pada: skemaWaktu }).strict();

export const DAFTAR_STATUS_PERUBAHAN = [
  "DICATAT",
  "DINILAI",
  "MENYIAPKAN_REVISI",
  "MENUNGGU_PELANGGAN",
  "DITOLAK_PELANGGAN",
  "KEDALUWARSA",
  "DISETUJUI_PELANGGAN",
  "MENUNGGU_OWNER",
  "DITOLAK_OWNER",
  "SIAP_DITERAPKAN",
  "DITERAPKAN",
  "DIBATALKAN",
] as const;
export const skemaStatusPerubahan = z.enum(DAFTAR_STATUS_PERUBAHAN);

/**
 * Tindakan yang boleh dijalankan pelaku saat ini (dikirim server; tombol lain tidak ditampilkan):
 * - `NILAI_DAMPAK`: isi penilaian dampak bahan, jadwal, dan pekerjaan berjalan.
 * - `BUAT_REVISI`: buat draf penawaran revisi dari versi yang berlaku, lalu ubah dan kirim di layar penawaran.
 * - `AJUKAN_OWNER`: ajukan perubahan yang sudah disetujui pelanggan ke antrean Owner.
 * - `TERAPKAN`: pakai spesifikasi baru (Owner, atau setelah Owner menyetujui).
 * - `BATALKAN`: tutup permintaan tanpa mengubah pesanan; wajib beralasan.
 */
export const DAFTAR_TINDAKAN_PERUBAHAN = ["NILAI_DAMPAK", "BUAT_REVISI", "AJUKAN_OWNER", "TERAPKAN", "BATALKAN"] as const;
export const skemaTindakanPerubahan = z.enum(DAFTAR_TINDAKAN_PERUBAHAN);

const skemaTeksDampak = z.string().trim().min(1, "Isi penilaian ini.").max(500, "Paling banyak 500 huruf.");

export const skemaPenilaianDampak = z
  .object({
    /** Bahan yang bertambah, berkurang, atau sudah terpakai. */
    bahan: skemaTeksDampak,
    /** Pengaruh ke tenggat dan antrean. */
    jadwal: skemaTeksDampak,
    /** Pekerjaan yang sudah berjalan dan perlu diulang atau dibuang. */
    pekerjaanBerjalan: skemaTeksDampak,
  })
  .strict();

/** Perbandingan uang versi berlaku dan revisi; hanya untuk peran yang boleh melihat pembayaran. */
export const skemaUangPerubahan = z
  .object({
    totalLamaRp: skemaRupiah,
    totalBaruRp: skemaRupiah,
    /** Positif: harga naik (ditagih lewat invoice selisih); negatif: turun (kelebihan bayar lewat refund dan nota kredit). */
    selisihRp: z.int(),
    dpSyaratLamaRp: skemaRupiah,
    dpSyaratBaruRp: skemaRupiah,
  })
  .strict()
  .refine((u) => u.selisihRp === u.totalBaruRp - u.totalLamaRp, { error: "Selisih harus total baru dikurangi total lama." });

export const skemaRevisiPerubahan = z
  .object({
    penawaranId: z.string().min(1),
    nomorPenawaran: z.string().min(1),
    versiId: z.string().min(1),
    nomorVersi: z.int().min(2),
    statusVersi: z.enum(["DRAF", "TERKIRIM", "DISETUJUI", "DITOLAK", "KEDALUWARSA"]),
    /** `null` bila peran pelaku tidak boleh melihat uang (Desainer, tim produksi). */
    uang: skemaUangPerubahan.nullable(),
  })
  .strict();

export const skemaPerubahanOrder = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    status: skemaStatusPerubahan,
    permintaan: z.string().min(5).max(1000),
    dicatat: skemaJejak,
    penilaian: skemaPenilaianDampak.extend({ oleh: skemaOrang, pada: skemaWaktu }).strict().nullable(),
    revisi: skemaRevisiPerubahan.nullable(),
    persetujuan: z
      .object({
        id: z.string().min(1),
        nomor: z.string().min(1),
        status: z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"]),
        alasanDitolak: z.string().min(1).nullable(),
      })
      .strict()
      .nullable(),
    diterapkan: skemaJejak.nullable(),
    dibatalkan: skemaJejak.extend({ alasan: z.string().min(5).max(500) }).strict().nullable(),
    /** Penanda penguncian optimis permintaan ini, dikirim balik saat menjalankan tindakan. */
    versiData: z.int().min(1),
    tindakan: z.array(skemaTindakanPerubahan),
    /** Tindakan yang belum boleh beserta alasannya, agar tombol nonaktif tetap menjelaskan sebabnya. */
    tindakanTertahan: z.array(z.object({ tindakan: skemaTindakanPerubahan, alasan: z.string().min(1) }).strict()),
  })
  .strict()
  .refine((o) => (o.status === "DITERAPKAN") === (o.diterapkan !== null), { error: "Status DITERAPKAN bila dan hanya bila sudah diterapkan." })
  .refine((o) => (o.status === "DIBATALKAN") === (o.dibatalkan !== null), { error: "Status DIBATALKAN bila dan hanya bila sudah dibatalkan." })
  .refine((o) => o.status === "DICATAT" || o.penilaian !== null || o.status === "DIBATALKAN", {
    error: "Perubahan yang sudah lewat pencatatan wajib punya penilaian dampak.",
  })
  .refine((o) => !["DITERAPKAN", "DIBATALKAN"].includes(o.status) || o.tindakan.length === 0, {
    error: "Perubahan yang sudah ditutup tidak punya tindakan.",
  });

export const skemaResponsPerubahanOrder = z
  .object({
    /** `true` untuk data contoh; layar wajib memberi label DEMO. */
    demo: z.boolean(),
    pesanan: z
      .object({
        id: z.string().min(1),
        nomor: z.string().min(1),
        judul: z.string().min(1).max(200),
        status: skemaStatusPesanan,
        /** Penanda penguncian optimis pesanan, dikirim balik saat mencatat permintaan baru. */
        versiData: z.int().min(1),
        jalur: z.array(z.enum(["CETAK", "PROYEK"])).min(1).max(2),
        pelanggan: skemaOrang,
      })
      .strict(),
    /** Permintaan yang masih terbuka; paling banyak satu per pesanan. */
    aktif: skemaPerubahanOrder.nullable(),
    /** Permintaan yang sudah ditutup, terbaru dulu, paling banyak 20. */
    riwayat: z.array(skemaPerubahanOrder).max(20),
    /** `true` bila pelaku boleh mencatat permintaan baru sekarang. */
    bolehDicatat: z.boolean(),
    /** Sebab tidak boleh mencatat; `null` bila boleh. */
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((r) => r.bolehDicatat === (r.alasanTidakBoleh === null), { error: "Alasan ada bila dan hanya bila tidak boleh mencatat." })
  .refine((r) => r.aktif === null || !["DITERAPKAN", "DIBATALKAN"].includes(r.aktif.status), { error: "Permintaan aktif belum ditutup." })
  .refine((r) => r.riwayat.every((o) => ["DITERAPKAN", "DIBATALKAN"].includes(o.status)), { error: "Riwayat hanya berisi permintaan yang ditutup." });

export const skemaPermintaanCatatPerubahan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    permintaan: z.string().trim().min(5, "Tulis permintaan pelanggan minimal 5 huruf.").max(1000, "Permintaan paling banyak 1.000 huruf."),
  })
  .strict();

const dasarTindakan = { kunciIdempotensi: skemaKunciIdempotensi, perubahanId: z.string().min(1), versiData: z.int().min(1) };

export const skemaPermintaanTindakanPerubahan = z.discriminatedUnion("tindakan", [
  z.object({ ...dasarTindakan, tindakan: z.literal("NILAI_DAMPAK"), penilaian: skemaPenilaianDampak }).strict(),
  z.object({ ...dasarTindakan, tindakan: z.literal("BUAT_REVISI") }).strict(),
  z.object({ ...dasarTindakan, tindakan: z.literal("AJUKAN_OWNER") }).strict(),
  z.object({ ...dasarTindakan, tindakan: z.literal("TERAPKAN") }).strict(),
  z
    .object({
      ...dasarTindakan,
      tindakan: z.literal("BATALKAN"),
      alasan: z.string().trim().min(5, "Tulis alasan minimal 5 huruf.").max(500, "Alasan paling banyak 500 huruf."),
    })
    .strict(),
]);

export type StatusPerubahan = z.infer<typeof skemaStatusPerubahan>;
export type TindakanPerubahan = z.infer<typeof skemaTindakanPerubahan>;
export type PenilaianDampak = z.infer<typeof skemaPenilaianDampak>;
export type UangPerubahan = z.infer<typeof skemaUangPerubahan>;
export type PerubahanOrder = z.infer<typeof skemaPerubahanOrder>;
export type ResponsPerubahanOrder = z.infer<typeof skemaResponsPerubahanOrder>;
export type PermintaanCatatPerubahan = z.infer<typeof skemaPermintaanCatatPerubahan>;
export type PermintaanTindakanPerubahan = z.infer<typeof skemaPermintaanTindakanPerubahan>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

/** GET /api/v1/pesanan/{id}/perubahan — permintaan perubahan yang terbuka, riwayatnya, dan tindakan pelaku. */
export const endpointBacaPerubahan = {
  id: "bacaPerubahanOrder",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}/perubahan",
  ringkasan: "Permintaan perubahan order sebuah pesanan",
  respons: { status: 200, deskripsi: "Permintaan aktif, riwayat, dan tindakan yang boleh", skema: skemaResponsPerubahanOrder },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "baca-berhasil.json", data: contohBacaBerhasil },
    { nama: "tanpa-uang", jenis: "berhasil", berkas: "baca-tanpa-uang.json", data: contohBacaTanpaUang },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPerubahanOrder>;

/** POST /api/v1/pesanan/{id}/perubahan — catat permintaan perubahan dari pelanggan (PSN-06). */
export const endpointCatatPerubahan = {
  id: "catatPerubahanOrder",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/perubahan",
  ringkasan: "Catat permintaan perubahan order",
  permintaan: skemaPermintaanCatatPerubahan,
  respons: { status: 201, deskripsi: "Permintaan tercatat", skema: skemaResponsPerubahanOrder },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PESANAN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "catat-permintaan.json", data: contohCatatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "catat-berhasil.json", data: contohCatatBerhasil },
    { nama: "masih-terbuka", jenis: "galat", berkas: "catat-masih-terbuka.json", data: contohCatatMasihTerbuka },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPerubahanOrder>;

/** POST /api/v1/pesanan/{id}/perubahan/tindakan — nilai dampak, buat revisi, ajukan ke Owner, terapkan, atau batalkan. */
export const endpointTindakanPerubahan = {
  id: "tindakanPerubahanOrder",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/perubahan/tindakan",
  ringkasan: "Jalankan tindakan perubahan order",
  permintaan: skemaPermintaanTindakanPerubahan,
  respons: { status: 200, deskripsi: "Permintaan sesudah tindakan", skema: skemaResponsPerubahanOrder },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "PERUBAHAN_SUDAH_DIUBAH",
    "TRANSISI_TIDAK_SAH",
    "PERSETUJUAN_SUDAH_DIAJUKAN",
    "PERSETUJUAN_BELUM_DISETUJUI",
  ],
  contoh: [
    { nama: "nilai", jenis: "permintaan", berkas: "tindakan-nilai.json", data: contohTindakanNilai },
    { nama: "terapkan", jenis: "permintaan", berkas: "tindakan-terapkan.json", data: contohTindakanTerapkan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tindakan-berhasil.json", data: contohTindakanBerhasil },
    { nama: "belum-disetujui", jenis: "galat", berkas: "tindakan-belum-disetujui.json", data: contohTindakanBelumDisetujui },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPerubahanOrder>;

export const kontrakPerubahanOrder: KontrakModul = {
  modul: "perubahan-order",
  endpoint: [endpointBacaPerubahan, endpointCatatPerubahan, endpointTindakanPerubahan],
};
