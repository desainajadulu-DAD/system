import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaKodeTautanPenawaran } from "@/kontrak/tautan-penawaran/kontrak";
import contohKeputusanBerhasil from "./contoh/keputusan-berhasil.json";
import contohKeputusanBerubah from "./contoh/keputusan-berubah.json";
import contohKeputusanPermintaan from "./contoh/keputusan-permintaan.json";
import contohKeputusanRevisi from "./contoh/keputusan-revisi-permintaan.json";
import contohLihatBerhasil from "./contoh/lihat-berhasil.json";
import contohLihatMelebihiJatah from "./contoh/lihat-melebihi-jatah.json";
import contohLihatTidakDitemukan from "./contoh/lihat-tidak-ditemukan.json";

/**
 * Kontrak draf desain untuk pelanggan lewat tautan berkode acak (TASK-051; F-051; DSN-02 sampai DSN-04; keputusan N71).
 *
 * - Satu tautan desain per pesanan; pesanan gabungan menampilkan desain Jalur Cetak dan Jalur Proyek masing-masing.
 * - Pelanggan melihat versi terkirim terbaru dan menekan **Setuju** atau **Minta revisi** (catatan wajib, 5–1000 huruf).
 *   Keputusan menyebut nomor versi yang dilihat; versi lain ditolak dengan `DESAIN_BERUBAH`.
 * - Persetujuan menyimpan versi, waktu, IP, dan perangkat (DSN-04). Revisi dihitung terhadap jatah dari penawaran
 *   (DSN-03); revisi di atas jatah tetap bisa diminta, tetapi baru dikerjakan setelah biaya tambahannya disetujui lewat
 *   perubahan order. Halaman hanya memberi tahu hal itu, **tanpa nominal**.
 * - Berkas dibuka lewat URL bertanda tangan berumur pendek. Tidak ada id basis data pesanan, kontak, atau uang.
 */

const skemaBerkasDraf = z
  .object({
    nama: z.string().min(1).max(200),
    tipe: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
    ukuranByte: z.int().min(1),
    /** URL bertanda tangan berumur 5 menit. */
    url: z.string().startsWith("/api/v1/berkas/unduh?"),
  })
  .strict();

const skemaRevisiPelanggan = z
  .object({
    dipakai: z.int().min(0),
    /** `null` bila jatah revisi belum diatur di penawaran. */
    jatah: z.int().min(0).nullable(),
    /** `null` bila jatah belum diatur. */
    sisa: z.int().min(0).nullable(),
  })
  .strict()
  .refine((r) => (r.jatah === null) === (r.sisa === null), { error: "Sisa ada bila dan hanya bila jatah diatur." })
  .refine((r) => r.jatah === null || r.sisa === Math.max(0, r.jatah - r.dipakai), { error: "Sisa harus jatah dikurangi revisi terpakai." });

const skemaDesainPelanggan = z
  .object({
    /** Penanda desain untuk dikirim kembali saat memutuskan (bukan id pesanan). */
    id: z.string().min(1),
    jalur: z.enum(["CETAK", "PROYEK"]),
    /** `DIKERJAKAN`: desainer sedang menyiapkan draf atau revisi. */
    status: z.enum(["DIKERJAKAN", "MENUNGGU_PERSETUJUAN", "REVISI_DIMINTA", "DISETUJUI"]),
    /** Versi terkirim terbaru; `null` bila belum ada draf yang dikirim. */
    versi: z
      .object({
        nomor: z.int().min(1),
        catatanDesainer: z.string().min(1).max(500).nullable(),
        dikirimPada: skemaWaktu,
        berkas: z.array(skemaBerkasDraf).min(1).max(10),
      })
      .strict()
      .nullable(),
    revisi: skemaRevisiPelanggan,
    /** Revisi terakhir melebihi jatah dan menunggu biaya tambahan disetujui lewat perubahan order. */
    menungguBiayaTambahan: z.boolean(),
    bolehPutuskan: z.boolean(),
    riwayat: z.array(
      z
        .object({ versi: z.int().min(1), keputusan: z.enum(["SETUJU", "REVISI"]), catatan: z.string().min(1).nullable(), pada: skemaWaktu })
        .strict(),
    ),
  })
  .strict()
  .refine((d) => !d.bolehPutuskan || (d.status === "MENUNGGU_PERSETUJUAN" && d.versi !== null), {
    error: "Keputusan hanya untuk versi yang menunggu persetujuan.",
  })
  .refine((d) => !d.menungguBiayaTambahan || d.status === "REVISI_DIMINTA", { error: "Biaya tambahan hanya ditunggu saat revisi diminta." });

export const skemaTautanDesainPelanggan = z
  .object({
    pesanan: z.object({ nomor: z.string().min(1), judul: z.string().min(1).nullable() }).strict(),
    namaPelanggan: z.string().min(1).nullable(),
    /** Satu per jalur pesanan; kosong bila desain belum dimulai. */
    desain: z.array(skemaDesainPelanggan).max(2),
  })
  .strict();

const skemaRespons = z.object({ tautanDesain: skemaTautanDesainPelanggan }).strict();

export const skemaPermintaanKeputusanDesain = z
  .object({
    desainId: z.string().min(1).max(64),
    versi: z.int().min(1),
    keputusan: z.enum(["SETUJU", "REVISI"]),
    catatan: z.string().trim().min(5, "Tulis catatan revisi minimal 5 huruf.").max(1000, "Catatan paling banyak 1000 huruf.").nullable(),
  })
  .strict()
  .refine((p) => p.keputusan === "SETUJU" || p.catatan !== null, { error: "Tulis apa yang perlu direvisi.", path: ["catatan"] });

export type TautanDesainPelanggan = z.infer<typeof skemaTautanDesainPelanggan>;
export type DesainPelanggan = z.infer<typeof skemaDesainPelanggan>;
export type PermintaanKeputusanDesain = z.infer<typeof skemaPermintaanKeputusanDesain>;
export { skemaKodeTautanPenawaran as skemaKodeTautanDesain };

export const endpointLihatDesainPelanggan = {
  id: "lihatDesainPelanggan",
  metode: "GET",
  jalur: "/api/v1/tautan/{kode}/desain",
  ringkasan: "Draf desain untuk pelanggan lewat tautan berkode acak (publik, dibatasi lajunya)",
  respons: { status: 200, deskripsi: "Draf desain terbaru per jalur tanpa data internal", skema: skemaRespons },
  galat: ["TIDAK_DITEMUKAN", "TERLALU_BANYAK_PERMINTAAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "lihat-berhasil.json", data: contohLihatBerhasil },
    { nama: "melebihi-jatah", jenis: "berhasil", berkas: "lihat-melebihi-jatah.json", data: contohLihatMelebihiJatah },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "lihat-tidak-ditemukan.json", data: contohLihatTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaRespons>;

export const endpointKeputusanDesainPelanggan = {
  id: "keputusanDesainPelanggan",
  metode: "POST",
  jalur: "/api/v1/tautan/{kode}/desain/keputusan",
  ringkasan: "Pelanggan menyetujui draf desain atau meminta revisi",
  permintaan: skemaPermintaanKeputusanDesain,
  respons: { status: 200, deskripsi: "Keputusan tercatat", skema: skemaRespons },
  galat: ["VALIDASI_GAGAL", "TIDAK_DITEMUKAN", "TERLALU_BANYAK_PERMINTAAN", "DESAIN_BERUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "keputusan-permintaan.json", data: contohKeputusanPermintaan },
    { nama: "revisi-permintaan", jenis: "permintaan", berkas: "keputusan-revisi-permintaan.json", data: contohKeputusanRevisi },
    { nama: "berhasil", jenis: "berhasil", berkas: "keputusan-berhasil.json", data: contohKeputusanBerhasil },
    { nama: "berubah", jenis: "galat", berkas: "keputusan-berubah.json", data: contohKeputusanBerubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaRespons>;

export const kontrakDesainPelanggan: KontrakModul = {
  modul: "desain-pelanggan",
  endpoint: [endpointLihatDesainPelanggan, endpointKeputusanDesainPelanggan],
};
