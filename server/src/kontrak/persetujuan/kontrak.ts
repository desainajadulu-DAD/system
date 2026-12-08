import { z } from "zod";
import { skemaPeran, skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohKeputusanBerhasil from "./contoh/keputusan-berhasil.json";
import contohKeputusanDiriSendiri from "./contoh/keputusan-diri-sendiri.json";
import contohKeputusanPermintaanSetuju from "./contoh/keputusan-permintaan-setuju.json";
import contohKeputusanPermintaanTolak from "./contoh/keputusan-permintaan-tolak.json";
import contohKeputusanSudahDiputuskan from "./contoh/keputusan-sudah-diputuskan.json";

/**
 * Kontrak antrean persetujuan (F-016; APV-01, APV-02; TASK-018).
 *
 * - Dibuka Owner, Manager, dan Admin (keputusan N16). Admin hanya melihat permintaan yang ia ajukan;
 *   memutuskan langkah hanya untuk peran penyetuju langkah itu (Owner boleh memutuskan langkah mana pun).
 * - Kegiatan yang wajib disetujui mengikuti `docs/workflow-tim.md` bagian 6 dan blueprint bagian 9; batas
 *   nominalnya dari pengaturan `batas_persetujuan_owner` (A5), tidak ditulis di kode.
 * - Setiap permintaan punya langkah berurutan (misalnya Manager memeriksa lalu Owner menyetujui). Menolak di
 *   langkah mana pun mengakhiri permintaan; langkah berikutnya menjadi `DILEWATI`.
 * - Pemohon tidak bisa memutuskan permintaannya sendiri (APV-02, R09). Menolak wajib beralasan.
 */

export const skemaJenisPersetujuan = z.enum([
  "DISKON",
  "PERUBAHAN_HARGA",
  "PERUBAHAN_ORDER",
  "QC_TOLAK",
  "PEMBATALAN_REFUND",
  "VOID",
  "PO",
  "PENYESUAIAN_STOK",
  "BOM",
  "PERUBAHAN_PEMBAYARAN",
  "DATA_PEMASOK",
  "WRITE_OFF",
]);

export const skemaStatusPersetujuan = z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"]);
export const skemaStatusLangkah = z.enum(["MENUNGGU", "SETUJU", "TOLAK", "DILEWATI"]);

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();

export const skemaLangkahPersetujuan = z
  .object({
    urutan: z.int().min(1),
    peranPenyetuju: z.enum(["MANAGER", "OWNER"]),
    /** `PERIKSA`: pemeriksa meneruskan ke langkah berikutnya; `SETUJUI`: keputusan akhir. */
    tindakan: z.enum(["PERIKSA", "SETUJUI"]),
    status: skemaStatusLangkah,
    oleh: skemaOrang.nullable(),
    waktu: skemaWaktu.nullable(),
    alasan: z.string().min(1).nullable(),
  })
  .strict()
  .refine((l) => (l.status === "SETUJU" || l.status === "TOLAK") === (l.oleh !== null && l.waktu !== null), {
    error: "Langkah yang sudah diputuskan wajib punya pemutus dan waktu; langkah lain tidak.",
  })
  .refine((l) => l.status !== "TOLAK" || l.alasan !== null, { error: "Penolakan wajib beralasan." });

export const skemaPermintaanPersetujuan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    jenis: skemaJenisPersetujuan,
    ringkasan: z.string().min(1),
    /** Nilai uang yang dipertaruhkan dalam rupiah bulat; `null` bila tidak ada (misalnya perubahan data). */
    nominalRp: z.int().min(0).nullable(),
    /** Objek yang dimintakan persetujuan, misalnya penawaran atau pesanan. */
    rujukan: z.object({ jenis: z.string().min(1), nomor: z.string().min(1) }).strict().nullable(),
    pemohon: skemaOrang.extend({ peran: skemaPeran }).strict(),
    diajukan: skemaWaktu,
    status: skemaStatusPersetujuan,
    langkah: z.array(skemaLangkahPersetujuan).min(1),
    /** Rincian siap tampil (salinan saat diajukan, bukan data hidup). */
    rincian: z.array(z.object({ label: z.string().min(1), nilai: z.string().min(1) }).strict()),
    lampiran: z.array(z.object({ nama: z.string().min(1), url: z.string().min(1) }).strict()),
  })
  .strict()
  .refine((p) => p.langkah.every((l, i) => l.urutan === i + 1), {
    error: "Langkah harus berurutan mulai 1.",
    path: ["langkah"],
  })
  .refine((p) => p.langkah.every((l) => l.oleh?.id !== p.pemohon.id), {
    error: "Pemohon tidak boleh memutuskan permintaannya sendiri.",
    path: ["langkah"],
  });

export const skemaPermintaanKeputusan = z
  .object({
    keputusan: z.enum(["SETUJU", "TOLAK"]),
    alasan: z.string().trim().min(1).max(500).nullable(),
  })
  .strict()
  .refine((k) => k.keputusan === "SETUJU" || k.alasan !== null, {
    error: "Alasan wajib diisi saat menolak.",
    path: ["alasan"],
  });

export const skemaResponsDaftarPersetujuan = z.object({ permintaan: z.array(skemaPermintaanPersetujuan) }).strict();
export const skemaResponsPersetujuan = z.object({ permintaan: skemaPermintaanPersetujuan }).strict();

export type JenisPersetujuan = z.infer<typeof skemaJenisPersetujuan>;
export type StatusPersetujuan = z.infer<typeof skemaStatusPersetujuan>;
export type LangkahPersetujuan = z.infer<typeof skemaLangkahPersetujuan>;
export type PermintaanPersetujuan = z.infer<typeof skemaPermintaanPersetujuan>;
export type PermintaanKeputusan = z.infer<typeof skemaPermintaanKeputusan>;

/** GET /api/v1/persetujuan — antrean; Admin hanya menerima permintaannya sendiri. */
export const endpointDaftarPersetujuan = {
  id: "daftarPersetujuan",
  metode: "GET",
  jalur: "/api/v1/persetujuan",
  ringkasan: "Antrean permintaan persetujuan",
  respons: { status: 200, deskripsi: "Permintaan, terbaru di atas", skema: skemaResponsDaftarPersetujuan },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPersetujuan>;

/** GET /api/v1/persetujuan/{id} — rincian satu permintaan. */
export const endpointDetailPersetujuan = {
  id: "detailPersetujuan",
  metode: "GET",
  jalur: "/api/v1/persetujuan/{id}",
  ringkasan: "Rincian permintaan persetujuan",
  respons: { status: 200, deskripsi: "Rincian permintaan", skema: skemaResponsPersetujuan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    {
      nama: "tidak-ditemukan",
      jenis: "galat",
      berkas: "detail-tidak-ditemukan.json",
      data: contohDetailTidakDitemukan,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPersetujuan>;

/** POST /api/v1/persetujuan/{id}/keputusan — setujui atau tolak langkah yang sedang menunggu. */
export const endpointKeputusanPersetujuan = {
  id: "keputusanPersetujuan",
  metode: "POST",
  jalur: "/api/v1/persetujuan/{id}/keputusan",
  ringkasan: "Setujui atau tolak permintaan",
  permintaan: skemaPermintaanKeputusan,
  respons: { status: 200, deskripsi: "Keputusan tercatat", skema: skemaResponsPersetujuan },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "PERSETUJUAN_SUDAH_DIPUTUSKAN",
    "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
  ],
  contoh: [
    {
      nama: "permintaan-setuju",
      jenis: "permintaan",
      berkas: "keputusan-permintaan-setuju.json",
      data: contohKeputusanPermintaanSetuju,
    },
    {
      nama: "permintaan-tolak",
      jenis: "permintaan",
      berkas: "keputusan-permintaan-tolak.json",
      data: contohKeputusanPermintaanTolak,
    },
    { nama: "berhasil", jenis: "berhasil", berkas: "keputusan-berhasil.json", data: contohKeputusanBerhasil },
    {
      nama: "sudah-diputuskan",
      jenis: "galat",
      berkas: "keputusan-sudah-diputuskan.json",
      data: contohKeputusanSudahDiputuskan,
    },
    {
      nama: "diri-sendiri",
      jenis: "galat",
      berkas: "keputusan-diri-sendiri.json",
      data: contohKeputusanDiriSendiri,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPersetujuan>;

export const kontrakPersetujuan: KontrakModul = {
  modul: "persetujuan",
  endpoint: [endpointDaftarPersetujuan, endpointDetailPersetujuan, endpointKeputusanPersetujuan],
};
