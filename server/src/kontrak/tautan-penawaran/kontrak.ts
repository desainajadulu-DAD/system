import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohDitolak from "./contoh/penawaran-ditolak.json";
import contohMenunggu from "./contoh/penawaran-menunggu.json";
import contohSedangDiperbarui from "./contoh/penawaran-sedang-diperbarui.json";
import contohTerlaluBanyak from "./contoh/penawaran-terlalu-banyak.json";
import contohTidakDitemukan from "./contoh/penawaran-tidak-ditemukan.json";
import contohKeputusanBerhasil from "./contoh/keputusan-berhasil.json";
import contohKeputusanBerubah from "./contoh/keputusan-berubah.json";
import contohKeputusanPermintaan from "./contoh/keputusan-permintaan.json";
import contohKeputusanSudah from "./contoh/keputusan-sudah-diputuskan.json";
import contohKeputusanTolak from "./contoh/keputusan-tolak-permintaan.json";

/**
 * Kontrak tautan penawaran untuk pelanggan (TASK-033; F-033; PRD TTS-01, TTS-04, TTS-06; keputusan N51).
 *
 * - Tanpa akun. Kode tautan acak 128 bit; server hanya menyimpan hash-nya. Kode salah atau dicabut selalu
 *   dijawab `TIDAK_DITEMUKAN` tanpa data apa pun, dan percobaan dibatasi lajunya per alamat IP.
 * - Tautan menunjuk penawaran, bukan versi: pelanggan selalu melihat versi terkirim terbaru. Bila staf sedang
 *   menyusun versi yang lebih baru, statusnya `SEDANG_DIPERBARUI` dan tombol keputusan tidak tersedia.
 * - Keputusan menyebut nomor versi yang dilihat pelanggan; versi lama ditolak dengan `PENAWARAN_BERUBAH`.
 * - Tidak memuat data internal: id basis data, alasan diskon, persetujuan internal, atau kontak pelanggan.
 */

const skemaRupiah = z.int().min(0);
export const skemaKodeTautanPenawaran = z.string().regex(/^[A-Za-z0-9_-]{22}$/, "Kode tautan tidak valid.");

export const skemaStatusPenawaranPelanggan = z.enum([
  "MENUNGGU_KEPUTUSAN",
  "DISETUJUI",
  "DITOLAK",
  "KEDALUWARSA",
  "SEDANG_DIPERBARUI",
]);

const skemaKeputusan = z
  .object({
    jenis: z.enum(["SETUJU", "TOLAK"]),
    pada: skemaWaktu,
    alasan: z.string().min(1).nullable(),
  })
  .strict()
  .refine((k) => (k.jenis === "TOLAK") === (k.alasan !== null), { error: "Alasan wajib ada bila dan hanya bila menolak." });

export const skemaPenawaranPelanggan = z
  .object({
    nomor: z.string().min(1),
    versi: z.int().min(1),
    status: skemaStatusPenawaranPelanggan,
    pelanggan: z.object({ nama: z.string().min(1), namaUsaha: z.string().min(1).nullable() }).strict(),
    dikirimPada: skemaWaktu,
    berlakuSampai: z.iso.date(),
    baris: z
      .array(
        z
          .object({
            deskripsi: z.string().min(1),
            spesifikasi: z.string().min(1).nullable(),
            ukuran: z.object({ lebarCm: z.number().positive(), tinggiCm: z.number().positive() }).strict().nullable(),
            jumlah: z.number().positive(),
            satuan: z.string().min(1),
            hargaSatuanRp: skemaRupiah,
            subtotalRp: skemaRupiah,
          })
          .strict(),
      )
      .min(1),
    biayaTambahan: z.array(z.object({ deskripsi: z.string().min(1), nominalRp: skemaRupiah }).strict()),
    subtotalRp: skemaRupiah,
    /** Nilai persen hanya untuk diskon persen; alasan diskon adalah data internal dan tidak ditampilkan. */
    diskon: z.object({ nilaiBp: z.int().min(1).max(10_000).nullable(), nominalRp: z.int().min(1) }).strict().nullable(),
    totalRp: skemaRupiah,
    termin: z
      .array(
        z
          .object({
            urutan: z.int().min(1),
            nama: z.string().min(1),
            persenBp: z.int().min(1).max(10_000),
            nominalRp: skemaRupiah,
            syarat: z.string().min(1).nullable(),
          })
          .strict(),
      )
      .min(1),
    ketentuan: z
      .object({
        estimasiPengerjaan: z.string().min(1).nullable(),
        jatahRevisi: z.int().min(0).nullable(),
        pengecualian: z.string().min(1).nullable(),
        garansi: z.string().min(1).nullable(),
        ketentuanPembatalan: z.string().min(1).nullable(),
      })
      .strict(),
    catatan: z.string().min(1).nullable(),
    keputusan: skemaKeputusan.nullable(),
    bolehDiputuskan: z.boolean(),
  })
  .strict()
  .refine((p) => p.termin.reduce((t, x) => t + x.persenBp, 0) === 10_000, { error: "Total termin harus 100%." })
  .refine((p) => p.termin.reduce((t, x) => t + x.nominalRp, 0) === p.totalRp, { error: "Jumlah nominal termin harus sama dengan total." })
  .refine(
    (p) =>
      (p.status === "DISETUJUI") === (p.keputusan?.jenis === "SETUJU") && (p.status === "DITOLAK") === (p.keputusan?.jenis === "TOLAK"),
    { error: "Keputusan tidak sesuai status penawaran." },
  )
  .refine((p) => p.bolehDiputuskan === (p.status === "MENUNGGU_KEPUTUSAN"), {
    error: "Keputusan hanya bisa dibuat saat penawaran menunggu keputusan.",
  });

const skemaResponsPenawaranPelanggan = z.object({ penawaran: skemaPenawaranPelanggan }).strict();

export const skemaPermintaanKeputusanPelanggan = z
  .object({
    versi: z.int().min(1),
    keputusan: z.enum(["SETUJU", "TOLAK"]),
    alasan: z.string().trim().min(5, "Tulis alasan minimal 5 huruf.").max(500, "Alasan paling banyak 500 huruf.").nullable(),
  })
  .strict()
  .refine((p) => p.keputusan === "SETUJU" || p.alasan !== null, { error: "Tulis alasan menolak penawaran.", path: ["alasan"] })
  .refine((p) => p.keputusan === "TOLAK" || p.alasan === null, { error: "Alasan hanya diisi saat menolak.", path: ["alasan"] });

export const endpointPenawaranPelanggan = {
  id: "penawaranPelanggan",
  metode: "GET",
  jalur: "/api/v1/tautan/{kode}/penawaran",
  ringkasan: "Penawaran untuk pelanggan lewat tautan berkode acak (publik, dibatasi lajunya)",
  respons: { status: 200, deskripsi: "Penawaran tanpa data internal", skema: skemaResponsPenawaranPelanggan },
  galat: ["TIDAK_DITEMUKAN", "TERLALU_BANYAK_PERMINTAAN"],
  contoh: [
    { nama: "menunggu", jenis: "berhasil", berkas: "penawaran-menunggu.json", data: contohMenunggu },
    { nama: "ditolak", jenis: "berhasil", berkas: "penawaran-ditolak.json", data: contohDitolak },
    { nama: "sedang-diperbarui", jenis: "berhasil", berkas: "penawaran-sedang-diperbarui.json", data: contohSedangDiperbarui },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "penawaran-tidak-ditemukan.json", data: contohTidakDitemukan },
    { nama: "terlalu-banyak", jenis: "galat", berkas: "penawaran-terlalu-banyak.json", data: contohTerlaluBanyak },
  ],
} as const satisfies KontrakEndpoint;

export const endpointKeputusanPelanggan = {
  id: "keputusanPenawaranPelanggan",
  metode: "POST",
  jalur: "/api/v1/tautan/{kode}/penawaran/keputusan",
  ringkasan: "Pelanggan menyetujui atau menolak versi penawaran yang dilihatnya",
  permintaan: skemaPermintaanKeputusanPelanggan,
  respons: { status: 200, deskripsi: "Keputusan tercatat", skema: skemaResponsPenawaranPelanggan },
  galat: [
    "VALIDASI_GAGAL",
    "TIDAK_DITEMUKAN",
    "TERLALU_BANYAK_PERMINTAAN",
    "PENAWARAN_BERUBAH",
    "PENAWARAN_SUDAH_DIPUTUSKAN",
    "PENAWARAN_KEDALUWARSA",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "keputusan-permintaan.json", data: contohKeputusanPermintaan },
    { nama: "tolak", jenis: "permintaan", berkas: "keputusan-tolak-permintaan.json", data: contohKeputusanTolak },
    { nama: "berhasil", jenis: "berhasil", berkas: "keputusan-berhasil.json", data: contohKeputusanBerhasil },
    { nama: "berubah", jenis: "galat", berkas: "keputusan-berubah.json", data: contohKeputusanBerubah },
    { nama: "sudah-diputuskan", jenis: "galat", berkas: "keputusan-sudah-diputuskan.json", data: contohKeputusanSudah },
  ],
} as const satisfies KontrakEndpoint;

export const kontrakTautanPenawaran: KontrakModul = {
  modul: "tautan-penawaran",
  endpoint: [endpointPenawaranPelanggan, endpointKeputusanPelanggan],
};

export type PenawaranPelanggan = z.infer<typeof skemaPenawaranPelanggan>;
export type StatusPenawaranPelanggan = z.infer<typeof skemaStatusPenawaranPelanggan>;
export type PermintaanKeputusanPelanggan = z.infer<typeof skemaPermintaanKeputusanPelanggan>;
