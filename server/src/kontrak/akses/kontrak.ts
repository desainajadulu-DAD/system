import { z } from "zod";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohDuaLangkahBerhasil from "./contoh/dua-langkah-berhasil.json";
import contohDuaLangkahKodeSalah from "./contoh/dua-langkah-kode-salah.json";
import contohDuaLangkahPermintaan from "./contoh/dua-langkah-permintaan.json";
import contohDuaLangkahTantanganKedaluwarsa from "./contoh/dua-langkah-tantangan-kedaluwarsa.json";
import contohKeluarBerhasil from "./contoh/keluar-berhasil.json";
import contohPendaftaranBerhasil from "./contoh/pendaftaran-dua-langkah-berhasil.json";
import contohPendaftaranPermintaan from "./contoh/pendaftaran-dua-langkah-permintaan.json";
import contohPendaftaranSudahAktif from "./contoh/pendaftaran-dua-langkah-sudah-aktif.json";
import contohPendaftaranTantanganKedaluwarsa from "./contoh/pendaftaran-dua-langkah-tantangan-kedaluwarsa.json";
import contohMasukAkunDiblokir from "./contoh/masuk-akun-diblokir.json";
import contohMasukAkunTerkunci from "./contoh/masuk-akun-terkunci.json";
import contohMasukKredensialSalah from "./contoh/masuk-kredensial-salah.json";
import contohMasukPerluDuaLangkah from "./contoh/masuk-perlu-dua-langkah.json";
import contohMasukPermintaanAdmin from "./contoh/masuk-permintaan-admin.json";
import contohMasukPermintaanOwner from "./contoh/masuk-permintaan-owner.json";
import contohMasukSelesai from "./contoh/masuk-selesai.json";
import contohSesiAktif from "./contoh/sesi-aktif.json";
import contohSesiDicabut from "./contoh/sesi-dicabut.json";
import contohSesiKedaluwarsa from "./contoh/sesi-kedaluwarsa.json";

/**
 * Kontrak akun dan sesi (F-010, F-011; AKS-02, AKS-03, AKS-04, AKS-06).
 *
 * - Login pertama memakai nomor HP dan kata sandi. Peran `OWNER` dan `MANAGER` wajib verifikasi dua langkah
 *   (TOTP) sebelum mendapat token sesi; keputusan itu dibuat server lewat bidang `langkah`.
 * - Token sesi dikirim Android di header `Authorization: Bearer <token>`. PIN 6 angka dan sidik jari hanya
 *   membuka token yang tersimpan terenkripsi di HP; keduanya tidak pernah dikirim ke server.
 * - Sesi yang dicabut atau diblokir Owner ditolak dengan `SESI_DICABUT` pada permintaan berikutnya.
 * - Owner dan Manager yang belum memasang aplikasi autentikator mendaftar dulu dengan token tantangan
 *   (`perluPendaftaran: true`), lalu mengirim kode pertama ke `verifikasiDuaLangkah` (TASK-012).
 */

/** Tujuh peran internal (PRD bagian 2). Pelanggan tidak punya akun internal. */
export const skemaPeran = z.enum([
  "OWNER",
  "MANAGER",
  "ADMIN",
  "DESAINER",
  "PERIKLANAN",
  "KEPALA_PRODUKSI",
  "PRODUKSI",
]);

export const skemaPengguna = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1),
    peran: skemaPeran,
  })
  .strict();

/** Waktu dalam format ISO 8601 dengan zona waktu, misalnya `2026-12-15T08:00:00+07:00`. */
export const skemaWaktu = z.iso.datetime({ offset: true });

/** Sesi baru setelah login (dan verifikasi dua langkah bila perlu). */
export const skemaSesiBaru = z
  .object({
    /** Token acak; server hanya menyimpan hash-nya (PRD 8.2). */
    token: z.string().min(32),
    kedaluwarsa: skemaWaktu,
    pengguna: skemaPengguna,
  })
  .strict();

/**
 * Nomor HP Indonesia: `08…`, `628…`, atau `+628…`. Panjang nomor belum ditetapkan (keputusan terbuka I10),
 * jadi hanya awalan dan angka yang diperiksa.
 */
export const skemaNomorHp = z.string().regex(/^(?:\+62|62|0)8\d+$/, "Nomor HP harus diawali 08, 628, atau +628.");

export const skemaPermintaanMasuk = z
  .object({
    nomorHp: skemaNomorHp,
    kataSandi: z.string().min(1),
    /** Nama HP untuk daftar sesi yang bisa dicabut Owner (AKS-04), misalnya `Samsung A15`. */
    namaPerangkat: z.string().min(1).max(100),
  })
  .strict();

export const skemaResponsMasuk = z.discriminatedUnion("langkah", [
  z.object({ langkah: z.literal("selesai"), sesi: skemaSesiBaru }).strict(),
  z
    .object({
      langkah: z.literal("verifikasi_dua_langkah"),
      /** Token sementara untuk satu kali verifikasi dua langkah; bukan token sesi. */
      tokenTantangan: z.string().min(32),
      kedaluwarsa: skemaWaktu,
      /**
       * `true` bila akun belum memasang aplikasi autentikator: klien membuka layar pendaftaran
       * (`pendaftaranDuaLangkah`) dulu. Tidak ada di respons lama, jadi klien menganggap kosong = `false`.
       */
      perluPendaftaran: z.boolean().optional(),
    })
    .strict(),
]);

/** Kode cadangan `XXXXX-XXXXX`; huruf kecil dan tanpa tanda hubung juga diterima. */
export const skemaKodeCadangan = z
  .string()
  .regex(/^[A-Za-z0-9]{5}-?[A-Za-z0-9]{5}$/, "Kode cadangan harus 10 huruf atau angka, misalnya ABCDE-FGH23.");

/** Kode TOTP 6 angka dari aplikasi autentikator, atau satu kode cadangan sekali pakai bila HP hilang. */
export const skemaPermintaanDuaLangkah = z.union(
  [
    z
      .object({
        tokenTantangan: z.string().min(32),
        kode: z.string().regex(/^\d{6}$/, "Kode verifikasi harus 6 angka."),
      })
      .strict(),
    z
      .object({
        tokenTantangan: z.string().min(32),
        kodeCadangan: skemaKodeCadangan,
      })
      .strict(),
  ],
  { error: "Isi kode verifikasi 6 angka atau satu kode cadangan." },
);

export const skemaPermintaanPendaftaranDuaLangkah = z
  .object({
    tokenTantangan: z.string().min(32),
  })
  .strict();

export const skemaResponsPendaftaranDuaLangkah = z
  .object({
    /** Isi kode QR yang dipindai aplikasi autentikator (format `otpauth://totp/…`). */
    uriOtpauth: z.string().startsWith("otpauth://totp/"),
    /** Rahasia yang sama dalam base32 berkelompok, untuk diketik manual bila kamera tidak bisa dipakai. */
    kunciManual: z.string().min(16),
    /** Kode cadangan sekali pakai. Hanya ditampilkan sekali; server menyimpan hash-nya saja. */
    kodeCadangan: z.array(skemaKodeCadangan).min(1),
  })
  .strict();

export const skemaResponsSesi = z
  .object({
    kedaluwarsa: skemaWaktu,
    pengguna: skemaPengguna,
  })
  .strict();

export const skemaResponsKeluar = z.object({ status: z.literal("keluar") }).strict();

export type ResponsMasuk = z.infer<typeof skemaResponsMasuk>;
export type SesiBaru = z.infer<typeof skemaSesiBaru>;
export type ResponsPendaftaranDuaLangkah = z.infer<typeof skemaResponsPendaftaranDuaLangkah>;

/** POST /api/v1/akses/masuk — login dengan nomor HP dan kata sandi. */
export const endpointMasuk = {
  id: "masuk",
  metode: "POST",
  jalur: "/api/v1/akses/masuk",
  ringkasan: "Masuk dengan nomor HP dan kata sandi",
  permintaan: skemaPermintaanMasuk,
  respons: {
    status: 200,
    deskripsi: "Login diterima: sesi baru, atau perlu verifikasi dua langkah (Owner dan Manager)",
    skema: skemaResponsMasuk,
  },
  galat: ["VALIDASI_GAGAL", "KREDENSIAL_SALAH", "AKUN_TERKUNCI", "AKUN_DIBLOKIR", "AKUN_NONAKTIF"],
  contoh: [
    { nama: "permintaan-owner", jenis: "permintaan", berkas: "masuk-permintaan-owner.json", data: contohMasukPermintaanOwner },
    { nama: "permintaan-admin", jenis: "permintaan", berkas: "masuk-permintaan-admin.json", data: contohMasukPermintaanAdmin },
    { nama: "selesai", jenis: "berhasil", berkas: "masuk-selesai.json", data: contohMasukSelesai },
    {
      nama: "perlu-dua-langkah",
      jenis: "berhasil",
      berkas: "masuk-perlu-dua-langkah.json",
      data: contohMasukPerluDuaLangkah,
    },
    { nama: "kredensial-salah", jenis: "galat", berkas: "masuk-kredensial-salah.json", data: contohMasukKredensialSalah },
    { nama: "akun-terkunci", jenis: "galat", berkas: "masuk-akun-terkunci.json", data: contohMasukAkunTerkunci },
    { nama: "akun-diblokir", jenis: "galat", berkas: "masuk-akun-diblokir.json", data: contohMasukAkunDiblokir },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsMasuk>;

/** POST /api/v1/akses/dua-langkah — verifikasi kode TOTP 6 angka. */
export const endpointVerifikasiDuaLangkah = {
  id: "verifikasiDuaLangkah",
  metode: "POST",
  jalur: "/api/v1/akses/dua-langkah",
  ringkasan: "Verifikasi dua langkah dengan kode TOTP 6 angka",
  permintaan: skemaPermintaanDuaLangkah,
  respons: { status: 200, deskripsi: "Kode benar, sesi baru dibuat", skema: skemaSesiBaru },
  galat: ["VALIDASI_GAGAL", "KODE_VERIFIKASI_SALAH", "TANTANGAN_KEDALUWARSA", "AKUN_TERKUNCI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "dua-langkah-permintaan.json", data: contohDuaLangkahPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "dua-langkah-berhasil.json", data: contohDuaLangkahBerhasil },
    { nama: "kode-salah", jenis: "galat", berkas: "dua-langkah-kode-salah.json", data: contohDuaLangkahKodeSalah },
    {
      nama: "tantangan-kedaluwarsa",
      jenis: "galat",
      berkas: "dua-langkah-tantangan-kedaluwarsa.json",
      data: contohDuaLangkahTantanganKedaluwarsa,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaSesiBaru>;

/**
 * POST /api/v1/akses/dua-langkah/pendaftaran — pasang aplikasi autentikator (TASK-012).
 * Hanya untuk akun yang verifikasi dua langkahnya belum aktif; pendaftaran baru aktif setelah kode pertama
 * diterima `verifikasiDuaLangkah`. Memanggil lagi sebelum aktif mengganti rahasia dan kode cadangan.
 */
export const endpointPendaftaranDuaLangkah = {
  id: "pendaftaranDuaLangkah",
  metode: "POST",
  jalur: "/api/v1/akses/dua-langkah/pendaftaran",
  ringkasan: "Daftarkan aplikasi autentikator (kode QR dan kode cadangan)",
  permintaan: skemaPermintaanPendaftaranDuaLangkah,
  respons: {
    status: 200,
    deskripsi: "Rahasia TOTP baru untuk kode QR dan kode cadangan sekali pakai",
    skema: skemaResponsPendaftaranDuaLangkah,
  },
  galat: ["VALIDASI_GAGAL", "TANTANGAN_KEDALUWARSA", "DUA_LANGKAH_SUDAH_AKTIF"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "pendaftaran-dua-langkah-permintaan.json",
      data: contohPendaftaranPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "pendaftaran-dua-langkah-berhasil.json",
      data: contohPendaftaranBerhasil,
    },
    {
      nama: "tantangan-kedaluwarsa",
      jenis: "galat",
      berkas: "pendaftaran-dua-langkah-tantangan-kedaluwarsa.json",
      data: contohPendaftaranTantanganKedaluwarsa,
    },
    {
      nama: "sudah-aktif",
      jenis: "galat",
      berkas: "pendaftaran-dua-langkah-sudah-aktif.json",
      data: contohPendaftaranSudahAktif,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPendaftaranDuaLangkah>;

/** GET /api/v1/akses/sesi — periksa sesi saat aplikasi dibuka dengan PIN atau sidik jari. */
export const endpointPeriksaSesi = {
  id: "periksaSesi",
  metode: "GET",
  jalur: "/api/v1/akses/sesi",
  ringkasan: "Periksa apakah sesi perangkat ini masih berlaku",
  respons: { status: 200, deskripsi: "Sesi masih berlaku", skema: skemaResponsSesi },
  galat: ["SESI_KEDALUWARSA", "SESI_DICABUT"],
  contoh: [
    { nama: "aktif", jenis: "berhasil", berkas: "sesi-aktif.json", data: contohSesiAktif },
    { nama: "dicabut", jenis: "galat", berkas: "sesi-dicabut.json", data: contohSesiDicabut },
    { nama: "kedaluwarsa", jenis: "galat", berkas: "sesi-kedaluwarsa.json", data: contohSesiKedaluwarsa },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** POST /api/v1/akses/keluar — akhiri sesi perangkat ini. Sesi yang sudah tidak berlaku tetap dijawab berhasil. */
export const endpointKeluar = {
  id: "keluar",
  metode: "POST",
  jalur: "/api/v1/akses/keluar",
  ringkasan: "Keluar dan akhiri sesi perangkat ini",
  respons: { status: 200, deskripsi: "Sesi diakhiri", skema: skemaResponsKeluar },
  galat: [],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "keluar-berhasil.json", data: contohKeluarBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsKeluar>;

export const kontrakAkses: KontrakModul = {
  modul: "akses",
  endpoint: [
    endpointMasuk,
    endpointVerifikasiDuaLangkah,
    endpointPendaftaranDuaLangkah,
    endpointPeriksaSesi,
    endpointKeluar,
  ],
};
