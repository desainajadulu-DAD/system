import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohAjukanBerhasil from "./contoh/ajukan-berhasil.json";
import contohAjukanPermintaan from "./contoh/ajukan-permintaan.json";
import contohAjukanSudahDiajukan from "./contoh/ajukan-sudah-diajukan.json";
import contohAjukanTidakSah from "./contoh/ajukan-tidak-sah.json";
import contohJalankanBelumDisetujui from "./contoh/jalankan-belum-disetujui.json";
import contohJalankanBerhasil from "./contoh/jalankan-berhasil.json";
import contohJalankanPermintaan from "./contoh/jalankan-permintaan.json";
import contohPratinjauBerhasil from "./contoh/pratinjau-berhasil.json";
import contohPratinjauDisetujui from "./contoh/pratinjau-disetujui.json";
import contohPratinjauTidakBoleh from "./contoh/pratinjau-tidak-boleh.json";

/**
 * Kontrak pembatalan pesanan (TASK-043a; F-038; PSN-07; U13; keputusan N65).
 *
 * Alur: staf dengan hak kelola pesanan membuka pratinjau (pekerjaan dan dana yang sudah masuk), menulis alasan dan
 * biaya yang sudah keluar, lalu mengajukan. Permintaan masuk antrean persetujuan Owner; setelah disetujui, staf
 * menjalankan pembatalan sehingga semua pekerjaan dan pesanan menjadi `DIBATALKAN`. Owner yang membatalkan sendiri,
 * atau pesanan yang penawarannya ditolak atau kedaluwarsa, langsung dibatalkan tanpa antrean. DP tidak dikembalikan
 * (keputusan G2): pembatalan tidak pernah membuat refund. Kelebihan di atas DP diajukan lewat alur refund (TASK-038).
 */

const skemaStatusPesanan = z.enum(DAFTAR_STATUS_PESANAN);
const skemaJalurPekerjaan = z.enum(["CETAK", "PROYEK"]);
const skemaKunciIdempotensi = z.uuid();
const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();

/** Pekerjaan dan dana pesanan pada saat pratinjau atau pengajuan; salinan, bukan data hidup. */
export const skemaRingkasanPembatalan = z
  .object({
    pekerjaan: z.array(z.object({ jalur: skemaJalurPekerjaan, status: skemaStatusPesanan }).strict()).min(1).max(2),
    totalRp: skemaRupiah,
    dpSyaratRp: skemaRupiah,
    /** Dana terverifikasi bersih (dikurangi refund yang sudah ditransfer). */
    terverifikasiRp: skemaRupiah,
    /** Bukti bayar yang belum dicocokkan Manager; pembatalan ditahan selama masih ada. */
    menungguVerifikasiRp: skemaRupiah,
    /** Bagian dana yang menutup DP; tidak dikembalikan (keputusan G2). */
    dpTidakDikembalikanRp: skemaRupiah,
    /** Dana di atas syarat DP; bisa diajukan lewat alur refund setelah pesanan dibatalkan. */
    kelebihanDpRp: skemaRupiah,
  })
  .strict()
  .refine((r) => r.dpTidakDikembalikanRp === Math.min(r.terverifikasiRp, r.dpSyaratRp), {
    error: "DP yang tidak dikembalikan harus dana terverifikasi, paling banyak sebesar syarat DP.",
  })
  .refine((r) => r.kelebihanDpRp === Math.max(0, r.terverifikasiRp - r.dpSyaratRp), {
    error: "Kelebihan harus dana terverifikasi di atas syarat DP.",
  });

export const skemaStatusPembatalan = z.enum(["MENUNGGU_PERSETUJUAN", "DISETUJUI", "DITOLAK", "SELESAI"]);
export const skemaDasarPembatalan = z.enum(["PERSETUJUAN", "OWNER", "PENAWARAN_BERAKHIR"]);

const STATUS_DARI_PERSETUJUAN = { MENUNGGU: "MENUNGGU_PERSETUJUAN", DISETUJUI: "DISETUJUI", DITOLAK: "DITOLAK" } as const;

export const skemaPembatalan = z
  .object({
    id: z.string().min(1),
    status: skemaStatusPembatalan,
    dasar: skemaDasarPembatalan,
    alasan: z.string().min(5).max(500),
    /** Perkiraan biaya bahan atau jasa yang sudah keluar, diisi pengaju; `null` bila belum ada. */
    biayaKeluarRp: skemaRupiah.nullable(),
    catatanBiaya: z.string().min(1).max(500).nullable(),
    ringkasan: skemaRingkasanPembatalan,
    persetujuan: z
      .object({
        id: z.string().min(1),
        nomor: z.string().min(1),
        status: z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"]),
        alasanDitolak: z.string().min(1).nullable(),
      })
      .strict()
      .nullable(),
    diajukan: z.object({ oleh: skemaOrang, pada: skemaWaktu }).strict(),
    dijalankan: z.object({ oleh: skemaOrang, pada: skemaWaktu }).strict().nullable(),
  })
  .strict()
  .refine((b) => (b.dasar === "PERSETUJUAN") === (b.persetujuan !== null), {
    error: "Hanya pembatalan lewat persetujuan yang merujuk permintaan persetujuan.",
  })
  .refine((b) => (b.status === "SELESAI") === (b.dijalankan !== null), { error: "Status SELESAI bila dan hanya bila sudah dijalankan." })
  .refine((b) => b.status === "SELESAI" || (b.persetujuan !== null && b.status === STATUS_DARI_PERSETUJUAN[b.persetujuan.status]), {
    error: "Status pembatalan yang belum dijalankan mengikuti status persetujuannya.",
  })
  .refine((b) => b.persetujuan === null || b.dijalankan === null || b.persetujuan.status === "DISETUJUI", {
    error: "Pembatalan lewat persetujuan hanya dijalankan setelah disetujui.",
  })
  .refine((b) => (b.persetujuan?.status === "DITOLAK") === (b.persetujuan !== null && b.persetujuan.alasanDitolak !== null), {
    error: "Alasan penolakan ada bila dan hanya bila persetujuan ditolak.",
  });

/**
 * Langkah berikutnya untuk pelaku:
 * - `AJUKAN`: belum ada pengajuan yang berjalan; formulir ditampilkan.
 * - `MENUNGGU_PERSETUJUAN`: pengajuan terakhir masih menunggu Owner.
 * - `JALANKAN`: pengajuan terakhir disetujui; tombol "Jalankan pembatalan".
 * - `SUDAH_DIBATALKAN`: pesanan sudah dibatalkan.
 * - `TIDAK_BOLEH`: status pesanan, pekerjaan, atau dana belum memungkinkan; alasannya di `alasanTidakBoleh`.
 */
export const skemaLangkahPembatalan = z.enum(["AJUKAN", "MENUNGGU_PERSETUJUAN", "JALANKAN", "SUDAH_DIBATALKAN", "TIDAK_BOLEH"]);

export const skemaResponsPembatalan = z
  .object({
    /** `true` untuk data contoh; layar wajib memberi label DEMO. */
    demo: z.boolean(),
    pesanan: z
      .object({
        id: z.string().min(1),
        nomor: z.string().min(1),
        judul: z.string().min(1).max(200),
        status: skemaStatusPesanan,
        /** Penanda penguncian optimis pesanan, dikirim balik saat mengajukan atau menjalankan. */
        versiData: z.int().min(1),
        pelanggan: skemaOrang,
      })
      .strict(),
    /** Ringkasan saat ini; pengajuan menyimpan salinannya sendiri di `terakhir.ringkasan`. */
    ringkasan: skemaRingkasanPembatalan,
    /** `false` bila pelaku Owner atau penawaran pesanan sudah ditolak atau kedaluwarsa. */
    butuhPersetujuan: z.boolean(),
    langkah: skemaLangkahPembatalan,
    alasanTidakBoleh: z.string().min(1).nullable(),
    /** Pengajuan pembatalan terakhir; `null` bila belum pernah diajukan. */
    terakhir: skemaPembatalan.nullable(),
  })
  .strict()
  .refine((r) => (r.langkah === "TIDAK_BOLEH") === (r.alasanTidakBoleh !== null), {
    error: "Alasan ada bila dan hanya bila langkahnya TIDAK_BOLEH.",
  })
  .refine((r) => r.langkah !== "MENUNGGU_PERSETUJUAN" || r.terakhir?.status === "MENUNGGU_PERSETUJUAN", {
    error: "Langkah menunggu persetujuan butuh pengajuan yang masih menunggu.",
  })
  .refine((r) => r.langkah !== "JALANKAN" || r.terakhir?.status === "DISETUJUI", {
    error: "Langkah jalankan butuh pengajuan yang sudah disetujui.",
  })
  .refine((r) => (r.langkah === "SUDAH_DIBATALKAN") === (r.pesanan.status === "DIBATALKAN"), {
    error: "Langkah sudah dibatalkan bila dan hanya bila pesanan berstatus DIBATALKAN.",
  })
  .refine((r) => r.ringkasan.pekerjaan.length > 0, { error: "Ringkasan wajib memuat pekerjaan." });

export const skemaPermintaanAjukanPembatalan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    alasan: z.string().trim().min(5, "Tulis alasan minimal 5 huruf.").max(500, "Alasan paling banyak 500 huruf."),
    biayaKeluarRp: z.int("Biaya harus rupiah bulat.").min(0, "Biaya tidak boleh negatif.").max(Number.MAX_SAFE_INTEGER).nullable(),
    catatanBiaya: z.string().trim().max(500, "Catatan biaya paling banyak 500 huruf.").nullable(),
  })
  .strict();

export const skemaPermintaanJalankanPembatalan = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, versiData: z.int().min(1) })
  .strict();

export type RingkasanPembatalan = z.infer<typeof skemaRingkasanPembatalan>;
export type Pembatalan = z.infer<typeof skemaPembatalan>;
export type StatusPembatalan = z.infer<typeof skemaStatusPembatalan>;
export type LangkahPembatalan = z.infer<typeof skemaLangkahPembatalan>;
export type ResponsPembatalan = z.infer<typeof skemaResponsPembatalan>;
export type PermintaanAjukanPembatalan = z.infer<typeof skemaPermintaanAjukanPembatalan>;
export type PermintaanJalankanPembatalan = z.infer<typeof skemaPermintaanJalankanPembatalan>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

/** GET /api/v1/pesanan/{id}/pembatalan — pratinjau pekerjaan, dana, dan langkah pembatalan berikutnya. */
export const endpointPratinjauPembatalan = {
  id: "pratinjauPembatalan",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}/pembatalan",
  ringkasan: "Pratinjau pembatalan pesanan",
  respons: { status: 200, deskripsi: "Ringkasan pekerjaan, dana, dan pengajuan terakhir", skema: skemaResponsPembatalan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "pratinjau-berhasil.json", data: contohPratinjauBerhasil },
    { nama: "disetujui", jenis: "berhasil", berkas: "pratinjau-disetujui.json", data: contohPratinjauDisetujui },
    { nama: "tidak-boleh", jenis: "berhasil", berkas: "pratinjau-tidak-boleh.json", data: contohPratinjauTidakBoleh },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembatalan>;

/**
 * POST /api/v1/pesanan/{id}/pembatalan — ajukan pembatalan beralasan (PSN-07). Masuk antrean persetujuan Owner;
 * Owner, atau pesanan dengan penawaran yang ditolak atau kedaluwarsa, langsung dibatalkan.
 */
export const endpointAjukanPembatalan = {
  id: "ajukanPembatalan",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/pembatalan",
  ringkasan: "Ajukan pembatalan pesanan",
  permintaan: skemaPermintaanAjukanPembatalan,
  respons: { status: 201, deskripsi: "Pengajuan pembatalan, atau pesanan yang sudah dibatalkan", skema: skemaResponsPembatalan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PESANAN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH", "PERSETUJUAN_SUDAH_DIAJUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ajukan-permintaan.json", data: contohAjukanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ajukan-berhasil.json", data: contohAjukanBerhasil },
    { nama: "tidak-sah", jenis: "galat", berkas: "ajukan-tidak-sah.json", data: contohAjukanTidakSah },
    { nama: "sudah-diajukan", jenis: "galat", berkas: "ajukan-sudah-diajukan.json", data: contohAjukanSudahDiajukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembatalan>;

/** POST /api/v1/pesanan/{id}/pembatalan/jalankan — jalankan pembatalan yang sudah disetujui Owner. */
export const endpointJalankanPembatalan = {
  id: "jalankanPembatalan",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/pembatalan/jalankan",
  ringkasan: "Jalankan pembatalan yang disetujui",
  permintaan: skemaPermintaanJalankanPembatalan,
  respons: { status: 200, deskripsi: "Pesanan berstatus DIBATALKAN", skema: skemaResponsPembatalan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PESANAN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH", "PERSETUJUAN_BELUM_DISETUJUI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "jalankan-permintaan.json", data: contohJalankanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "jalankan-berhasil.json", data: contohJalankanBerhasil },
    { nama: "belum-disetujui", jenis: "galat", berkas: "jalankan-belum-disetujui.json", data: contohJalankanBelumDisetujui },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembatalan>;

export const kontrakPembatalanPesanan: KontrakModul = {
  modul: "pembatalan-pesanan",
  endpoint: [endpointPratinjauPembatalan, endpointAjukanPembatalan, endpointJalankanPembatalan],
};
