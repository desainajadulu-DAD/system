import { z } from "zod";
import { skemaNomorHp, skemaPeran, skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBlokirAkunSendiri from "./contoh/blokir-akun-sendiri.json";
import contohBlokirBerhasil from "./contoh/blokir-berhasil.json";
import contohBlokirPermintaan from "./contoh/blokir-permintaan.json";
import contohBukaBlokirBerhasil from "./contoh/buka-blokir-berhasil.json";
import contohBukaBlokirPermintaan from "./contoh/buka-blokir-permintaan.json";
import contohBukaBlokirStatusSalah from "./contoh/buka-blokir-status-salah.json";
import contohBuatBerhasil from "./contoh/buat-berhasil.json";
import contohBuatNomorDipakai from "./contoh/buat-nomor-dipakai.json";
import contohBuatPermintaan from "./contoh/buat-permintaan.json";
import contohCabutSesiBerhasil from "./contoh/cabut-sesi-berhasil.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohNonaktifkanBerhasil from "./contoh/nonaktifkan-berhasil.json";
import contohNonaktifkanPermintaan from "./contoh/nonaktifkan-permintaan.json";
import contohUbahAkunSendiri from "./contoh/ubah-akun-sendiri.json";
import contohUbahBerhasil from "./contoh/ubah-berhasil.json";
import contohUbahPermintaan from "./contoh/ubah-permintaan.json";

/**
 * Kontrak pengelolaan pengguna oleh Owner (F-012; AKS-01, AKS-04, AKS-05, AKS-07; TASK-018).
 *
 * - Hanya Owner yang boleh memanggil endpoint ini (keputusan N16); peran lain mendapat `AKSES_DITOLAK`.
 * - Akun tidak pernah dihapus. Akun yang keluar dinonaktifkan agar riwayat transaksinya tetap utuh (AKS-07).
 * - Memblokir akun sekaligus mencabut semua sesi perangkatnya; permintaan berikutnya dari HP itu ditolak
 *   dengan `SESI_DICABUT` (AKS-04).
 * - Owner tidak bisa memblokir, menonaktifkan, atau mengubah peran akunnya sendiri agar sistem tidak
 *   kehilangan satu-satunya Owner.
 */

export const skemaStatusAkun = z.enum(["AKTIF", "DIBLOKIR", "NONAKTIF"]);

/** Satu baris di daftar pengguna. */
export const skemaRingkasanPengguna = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1),
    nomorHp: skemaNomorHp,
    peran: skemaPeran,
    status: skemaStatusAkun,
    /** Jumlah perangkat yang masih masuk. Akun diblokir atau nonaktif selalu 0. */
    sesiAktif: z.int().min(0),
    /** Kapan terakhir memakai aplikasi; `null` bila belum pernah masuk. */
    terakhirAktif: skemaWaktu.nullable(),
  })
  .strict();

/** Perangkat yang sedang masuk dengan akun ini (AKS-04). */
export const skemaSesiPerangkat = z
  .object({
    id: z.string().min(1),
    namaPerangkat: z.string().min(1),
    dibuat: skemaWaktu,
    terakhirDipakai: skemaWaktu,
  })
  .strict();

export const skemaDetailPengguna = skemaRingkasanPengguna
  .extend({
    dibuat: skemaWaktu,
    /** Alasan blokir atau nonaktif terakhir; `null` untuk akun aktif. */
    alasanStatus: z.string().min(1).nullable(),
    sesi: z.array(skemaSesiPerangkat),
  })
  .strict()
  .refine((p) => p.sesi.length === p.sesiAktif, {
    error: "Jumlah sesiAktif harus sama dengan isi daftar sesi.",
    path: ["sesiAktif"],
  })
  .refine((p) => p.status === "AKTIF" || p.sesi.length === 0, {
    error: "Akun diblokir atau nonaktif tidak boleh punya sesi aktif.",
    path: ["sesi"],
  })
  .refine((p) => (p.status === "AKTIF") === (p.alasanStatus === null), {
    error: "Akun diblokir atau nonaktif wajib punya alasan; akun aktif tidak.",
    path: ["alasanStatus"],
  });

const skemaNama = z.string().trim().min(1, "Nama wajib diisi.").max(100);
/** Alasan tindakan sensitif, wajib dan tercatat di jejak audit. */
const skemaAlasan = z.object({ alasan: z.string().trim().min(1, "Alasan wajib diisi.").max(500) }).strict();

export const skemaPermintaanBuatPengguna = z
  .object({ nama: skemaNama, nomorHp: skemaNomorHp, peran: skemaPeran })
  .strict();

export const skemaPermintaanUbahPengguna = z
  .object({ nama: skemaNama.optional(), peran: skemaPeran.optional() })
  .strict()
  .refine((p) => p.nama !== undefined || p.peran !== undefined, { error: "Ubah nama atau peran." });

export const skemaPermintaanAlasan = skemaAlasan;

export const skemaResponsDaftarPengguna = z.object({ pengguna: z.array(skemaRingkasanPengguna) }).strict();
export const skemaResponsPengguna = z.object({ pengguna: skemaDetailPengguna }).strict();
export const skemaResponsBuatPengguna = z
  .object({
    pengguna: skemaDetailPengguna,
    /** Kata sandi sementara, hanya ditampilkan sekali ke Owner untuk diberikan ke karyawan (keputusan N17). */
    kataSandiSementara: z.string().min(12),
  })
  .strict();

export type StatusAkun = z.infer<typeof skemaStatusAkun>;
export type RingkasanPengguna = z.infer<typeof skemaRingkasanPengguna>;
export type DetailPengguna = z.infer<typeof skemaDetailPengguna>;
export type SesiPerangkat = z.infer<typeof skemaSesiPerangkat>;
export type PermintaanBuatPengguna = z.infer<typeof skemaPermintaanBuatPengguna>;
export type PermintaanUbahPengguna = z.infer<typeof skemaPermintaanUbahPengguna>;

const contohAksesDitolakEndpoint: ContohEndpoint = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
};

/** GET /api/v1/pengguna — semua akun, termasuk yang diblokir dan nonaktif. */
export const endpointDaftarPengguna = {
  id: "daftarPengguna",
  metode: "GET",
  jalur: "/api/v1/pengguna",
  ringkasan: "Daftar semua akun internal",
  respons: { status: 200, deskripsi: "Daftar pengguna", skema: skemaResponsDaftarPengguna },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPengguna>;

/** GET /api/v1/pengguna/{id} — rincian akun dan perangkat yang sedang masuk. */
export const endpointDetailPengguna = {
  id: "detailPengguna",
  metode: "GET",
  jalur: "/api/v1/pengguna/{id}",
  ringkasan: "Rincian satu akun beserta sesi perangkatnya",
  respons: { status: 200, deskripsi: "Rincian pengguna", skema: skemaResponsPengguna },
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
} as const satisfies KontrakEndpoint<typeof skemaResponsPengguna>;

/** POST /api/v1/pengguna — buat akun baru; server membuat kata sandi sementara. */
export const endpointBuatPengguna = {
  id: "buatPengguna",
  metode: "POST",
  jalur: "/api/v1/pengguna",
  ringkasan: "Buat akun karyawan baru",
  permintaan: skemaPermintaanBuatPengguna,
  respons: { status: 201, deskripsi: "Akun dibuat", skema: skemaResponsBuatPengguna },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "NOMOR_HP_SUDAH_DIPAKAI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-permintaan.json", data: contohBuatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-berhasil.json", data: contohBuatBerhasil },
    { nama: "nomor-dipakai", jenis: "galat", berkas: "buat-nomor-dipakai.json", data: contohBuatNomorDipakai },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsBuatPengguna>;

/** PATCH /api/v1/pengguna/{id} — ubah nama atau peran. */
export const endpointUbahPengguna = {
  id: "ubahPengguna",
  metode: "PATCH",
  jalur: "/api/v1/pengguna/{id}",
  ringkasan: "Ubah nama atau peran akun",
  permintaan: skemaPermintaanUbahPengguna,
  respons: { status: 200, deskripsi: "Akun diperbarui", skema: skemaResponsPengguna },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TIDAK_BOLEH_AKUN_SENDIRI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-permintaan.json", data: contohUbahPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-berhasil.json", data: contohUbahBerhasil },
    { nama: "akun-sendiri", jenis: "galat", berkas: "ubah-akun-sendiri.json", data: contohUbahAkunSendiri },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengguna>;

/** POST /api/v1/pengguna/{id}/blokir — blokir akun dan cabut semua sesinya (AKS-04). */
export const endpointBlokirPengguna = {
  id: "blokirPengguna",
  metode: "POST",
  jalur: "/api/v1/pengguna/{id}/blokir",
  ringkasan: "Blokir akun dan keluarkan semua perangkatnya",
  permintaan: skemaPermintaanAlasan,
  respons: { status: 200, deskripsi: "Akun diblokir, semua sesi dicabut", skema: skemaResponsPengguna },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TIDAK_BOLEH_AKUN_SENDIRI", "STATUS_AKUN_TIDAK_SESUAI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "blokir-permintaan.json", data: contohBlokirPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "blokir-berhasil.json", data: contohBlokirBerhasil },
    { nama: "akun-sendiri", jenis: "galat", berkas: "blokir-akun-sendiri.json", data: contohBlokirAkunSendiri },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengguna>;

/** POST /api/v1/pengguna/{id}/buka-blokir — aktifkan lagi akun yang diblokir. */
export const endpointBukaBlokirPengguna = {
  id: "bukaBlokirPengguna",
  metode: "POST",
  jalur: "/api/v1/pengguna/{id}/buka-blokir",
  ringkasan: "Buka blokir akun",
  permintaan: skemaPermintaanAlasan,
  respons: { status: 200, deskripsi: "Akun aktif lagi; karyawan masuk ulang dengan kata sandinya", skema: skemaResponsPengguna },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "STATUS_AKUN_TIDAK_SESUAI"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "buka-blokir-permintaan.json",
      data: contohBukaBlokirPermintaan,
    },
    { nama: "berhasil", jenis: "berhasil", berkas: "buka-blokir-berhasil.json", data: contohBukaBlokirBerhasil },
    {
      nama: "status-salah",
      jenis: "galat",
      berkas: "buka-blokir-status-salah.json",
      data: contohBukaBlokirStatusSalah,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengguna>;

/** POST /api/v1/pengguna/{id}/nonaktifkan — karyawan keluar; akun disimpan, tidak dihapus (AKS-07). */
export const endpointNonaktifkanPengguna = {
  id: "nonaktifkanPengguna",
  metode: "POST",
  jalur: "/api/v1/pengguna/{id}/nonaktifkan",
  ringkasan: "Nonaktifkan akun karyawan yang sudah keluar",
  permintaan: skemaPermintaanAlasan,
  respons: { status: 200, deskripsi: "Akun nonaktif, semua sesi dicabut", skema: skemaResponsPengguna },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TIDAK_BOLEH_AKUN_SENDIRI", "STATUS_AKUN_TIDAK_SESUAI"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "nonaktifkan-permintaan.json",
      data: contohNonaktifkanPermintaan,
    },
    { nama: "berhasil", jenis: "berhasil", berkas: "nonaktifkan-berhasil.json", data: contohNonaktifkanBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengguna>;

/** POST /api/v1/pengguna/{id}/cabut-sesi — keluarkan semua perangkat tanpa memblokir akun. */
export const endpointCabutSesiPengguna = {
  id: "cabutSesiPengguna",
  metode: "POST",
  jalur: "/api/v1/pengguna/{id}/cabut-sesi",
  ringkasan: "Keluarkan akun dari semua perangkat",
  respons: { status: 200, deskripsi: "Semua sesi dicabut; akun tetap aktif", skema: skemaResponsPengguna },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "cabut-sesi-berhasil.json", data: contohCabutSesiBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengguna>;

export const kontrakPengguna: KontrakModul = {
  modul: "pengguna",
  endpoint: [
    endpointDaftarPengguna,
    endpointDetailPengguna,
    endpointBuatPengguna,
    endpointUbahPengguna,
    endpointBlokirPengguna,
    endpointBukaBlokirPengguna,
    endpointNonaktifkanPengguna,
    endpointCabutSesiPengguna,
  ],
};
