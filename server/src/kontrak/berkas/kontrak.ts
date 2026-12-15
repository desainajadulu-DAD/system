import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohBerkasPesanan from "./contoh/berkas-pesanan-berhasil.json";
import contohBerkasPesananKosong from "./contoh/berkas-pesanan-kosong.json";
import contohTautanBaruBerhasil from "./contoh/tautan-baru-berhasil.json";
import contohTautanBaruDitutup from "./contoh/tautan-baru-ditutup.json";
import contohUnggahBaca from "./contoh/unggah-baca-berhasil.json";
import contohUnggahDitutup from "./contoh/unggah-baca-ditutup.json";
import contohUnggahTidakDitemukan from "./contoh/unggah-tidak-ditemukan.json";
import contohUnggahBerhasil from "./contoh/unggah-berhasil.json";
import contohUnggahTidakDidukung from "./contoh/unggah-tidak-didukung.json";
import contohUnggahTerlaluBesar from "./contoh/unggah-terlalu-besar.json";
import contohUnggahPenuh from "./contoh/unggah-penuh.json";

/**
 * Kontrak penyimpanan berkas dan unggah file asli pelanggan (TASK-050; F-050; DSN-01; keputusan N68).
 *
 * - Pelanggan mengunggah file asli lewat tautan berkode acak `/u/{kode}` tanpa akun. Satu tautan aktif per pesanan;
 *   membuat tautan baru mencabut yang lama. Tautan berhenti menerima berkas saat pesanan selesai atau batal, atau saat
 *   jumlah berkas sudah mencapai batas pengaturan.
 * - Batas jumlah, ukuran, dan jenis berkas berasal dari pengaturan toko bagian Unggahan (satu sumber untuk toko online
 *   dan tautan unggah). Selama Owner belum mengatur ukuran, server memakai batas teknis 20 MB per berkas.
 * - Jenis berkas ditentukan server dari isinya, bukan dari nama atau kepala `Content-Type`.
 * - `url` berkas untuk staf (`/api/v1/berkas/{id}`) hanya terbuka dengan sesi yang berhak melihat desain; `url` di
 *   tautan pelanggan berupa URL bertanda tangan yang kedaluwarsa dalam 5 menit.
 */

export const TIPE_BERKAS_UNGGAH = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export const skemaBerkas = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1).max(200),
    tipe: z.enum(TIPE_BERKAS_UNGGAH),
    ukuranByte: z.int().min(1),
    url: z.string().startsWith("/api/v1/"),
    diunggahPada: skemaWaktu,
    /** Pengunggah: pelanggan lewat tautan atau staf. */
    sumber: z.enum(["PELANGGAN", "STAF"]),
  })
  .strict();

export const skemaBatasUnggah = z
  .object({
    ukuranMaksimalByte: z.int().min(1),
    jumlahMaksimal: z.int().min(1),
    tipeDiizinkan: z.array(z.enum(TIPE_BERKAS_UNGGAH)).min(1),
  })
  .strict();

/** Halaman unggah pelanggan: tanpa nominal uang dan tanpa data internal. */
export const skemaUnggahPelanggan = z
  .object({
    pesanan: z.object({ nomor: z.string().min(1), judul: z.string().min(1).nullable() }).strict(),
    namaPelanggan: z.string().min(1).nullable(),
    batas: skemaBatasUnggah,
    berkas: z.array(skemaBerkas),
    bolehUnggah: z.boolean(),
    /** Alasan bila `bolehUnggah` false, dalam bahasa pelanggan. */
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((u) => u.bolehUnggah === (u.alasanTidakBoleh === null), "Alasan wajib ada tepat saat unggahan ditutup.");

const skemaResponsUnggah = z.object({ unggah: skemaUnggahPelanggan }).strict();

const skemaTautanUnggah = z
  .object({
    /** `null` bila salinan kode tidak bisa dibuka (kunci tautan tidak diatur); buat tautan baru untuk menyalin lagi. */
    url: z.url().nullable(),
    dibuatPada: skemaWaktu,
  })
  .strict();

const skemaResponsBerkasPesanan = z
  .object({
    berkas: z.array(skemaBerkas),
    tautanUnggah: skemaTautanUnggah.nullable(),
    batas: skemaBatasUnggah,
    /** Boleh membuat tautan unggah baru (peran berhak dan pesanan belum selesai atau batal). */
    bolehBuatTautan: z.boolean(),
  })
  .strict();

const skemaResponsTautanBaru = z.object({ tautanUnggah: skemaTautanUnggah }).strict();

const ULASAN_BERKAS = "Satu berkas biner per permintaan. Nama berkas di kepala `X-Nama-Berkas` (dikodekan URI).";

export const endpointBacaUnggah = {
  id: "bacaUnggahPelanggan",
  metode: "GET",
  jalur: "/api/v1/tautan/{kode}/unggah",
  ringkasan: "Halaman unggah file asli pelanggan lewat tautan berkode acak (publik, dibatasi lajunya)",
  respons: { status: 200, deskripsi: "Pesanan, batas unggah, dan berkas yang sudah diterima", skema: skemaResponsUnggah },
  galat: ["TIDAK_DITEMUKAN", "TERLALU_BANYAK_PERMINTAAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "unggah-baca-berhasil.json", data: contohUnggahBaca },
    { nama: "ditutup", jenis: "berhasil", berkas: "unggah-baca-ditutup.json", data: contohUnggahDitutup },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "unggah-tidak-ditemukan.json", data: contohUnggahTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsUnggah>;

export const endpointUnggah = {
  id: "unggahBerkasPelanggan",
  metode: "POST",
  jalur: "/api/v1/tautan/{kode}/unggah",
  ringkasan: "Pelanggan mengunggah satu file asli lewat tautan",
  permintaanBerkas: { tipe: TIPE_BERKAS_UNGGAH, keterangan: ULASAN_BERKAS },
  respons: { status: 200, deskripsi: "Halaman unggah dengan berkas baru", skema: skemaResponsUnggah },
  galat: [
    "VALIDASI_GAGAL",
    "TIDAK_DITEMUKAN",
    "TERLALU_BANYAK_PERMINTAAN",
    "BERKAS_TIDAK_DIDUKUNG",
    "BERKAS_TERLALU_BESAR",
    "UNGGAHAN_DITUTUP",
  ],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "unggah-berhasil.json", data: contohUnggahBerhasil },
    { nama: "tidak-didukung", jenis: "galat", berkas: "unggah-tidak-didukung.json", data: contohUnggahTidakDidukung },
    { nama: "terlalu-besar", jenis: "galat", berkas: "unggah-terlalu-besar.json", data: contohUnggahTerlaluBesar },
    { nama: "penuh", jenis: "galat", berkas: "unggah-penuh.json", data: contohUnggahPenuh },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsUnggah>;

export const endpointBerkasPesanan = {
  id: "berkasPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}/berkas",
  ringkasan: "Daftar file asli pelanggan dan tautan unggah aktif sebuah pesanan",
  respons: { status: 200, deskripsi: "Berkas pesanan, terbaru dulu", skema: skemaResponsBerkasPesanan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "berkas-pesanan-berhasil.json", data: contohBerkasPesanan },
    { nama: "kosong", jenis: "berhasil", berkas: "berkas-pesanan-kosong.json", data: contohBerkasPesananKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsBerkasPesanan>;

export const endpointTautanUnggahBaru = {
  id: "tautanUnggahBaru",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/tautan-unggah",
  ringkasan: "Buat tautan unggah file untuk pelanggan; tautan lama pesanan ini dicabut",
  respons: { status: 201, deskripsi: "Tautan unggah baru untuk dikirim lewat WhatsApp", skema: skemaResponsTautanBaru },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "UNGGAHAN_DITUTUP"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "tautan-baru-berhasil.json", data: contohTautanBaruBerhasil },
    { nama: "ditutup", jenis: "galat", berkas: "tautan-baru-ditutup.json", data: contohTautanBaruDitutup },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTautanBaru>;

export const kontrakBerkas: KontrakModul = {
  modul: "berkas",
  endpoint: [endpointBacaUnggah, endpointUnggah, endpointBerkasPesanan, endpointTautanUnggahBaru],
};

export type Berkas = z.infer<typeof skemaBerkas>;
export type BatasUnggah = z.infer<typeof skemaBatasUnggah>;
export type UnggahPelanggan = z.infer<typeof skemaUnggahPelanggan>;
export type BerkasPesanan = z.infer<typeof skemaResponsBerkasPesanan>;
export type TautanUnggah = z.infer<typeof skemaTautanUnggah>;
