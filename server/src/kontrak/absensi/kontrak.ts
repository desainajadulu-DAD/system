import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import contohAbsenBerhasil from "./contoh/absen-berhasil.json";
import contohAbsenDiLuarArea from "./contoh/absen-di-luar-area.json";
import contohAbsenPermintaan from "./contoh/absen-permintaan.json";
import contohAbsenPermintaanProyek from "./contoh/absen-permintaan-proyek.json";
import contohAbsenPrivasiBelum from "./contoh/absen-privasi-belum.json";
import contohAbsenSudahTercatat from "./contoh/absen-sudah-tercatat.json";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohHariIniBelumAbsen from "./contoh/hari-ini-belum-absen.json";
import contohHariIniBelumSetuju from "./contoh/hari-ini-belum-setuju.json";
import contohHariIniLibur from "./contoh/hari-ini-libur.json";
import contohHariIniSudahMasuk from "./contoh/hari-ini-sudah-masuk.json";
import contohPrivasiBerhasil from "./contoh/privasi-berhasil.json";
import contohPrivasiPermintaan from "./contoh/privasi-permintaan.json";
import contohRiwayatBerhasil from "./contoh/riwayat-berhasil.json";
import contohRiwayatKosong from "./contoh/riwayat-kosong.json";
import contohRiwayatPermintaan from "./contoh/riwayat-permintaan.json";

/**
 * Kontrak absensi karyawan dari HP (F-073; ABS-01 sampai ABS-04; TASK-074 frontend Android, dipenuhi server di
 * TASK-073).
 *
 * Aturan yang dikunci kontrak ini:
 * - **Pemberitahuan privasi wajib disetujui** sebelum absen pertama (ABS-04, UU 27/2022); versinya dicatat server.
 * - Absen masuk dan pulang membawa **swafoto kamera depan** dan **lokasi yang diambil sekali saat tombol ditekan**
 *   (ABS-01, ABS-03). Tidak ada pelacakan latar belakang. Jarak ke titik kerja dihitung **di server** dari titik dan
 *   radius di pengaturan (keputusan N3); HP tidak menerima titik atau radius.
 * - Karyawan melihat absensinya sendiri **tanpa** swafoto dan koordinat; keduanya hanya untuk Manager dan Owner
 *   (ABS-03) lewat layar lain.
 * - Absen di lokasi proyek memilih SPK survei atau instalasi yang ditugaskan (ABS-02).
 * - Jam kerja dari pengaturan (ABS-07); `terlambatMenit` dihitung server dari jam masuk.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaId = z.string().min(1);
const skemaJam = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Jam berformat HH:MM.");

export const DAFTAR_JENIS_LOKASI_ABSEN = ["TOKO", "WORKSHOP", "PROYEK"] as const;
const skemaJenisLokasi = z.enum(DAFTAR_JENIS_LOKASI_ABSEN);

export const DAFTAR_JENIS_ABSEN = ["MASUK", "PULANG"] as const;
const skemaJenisAbsen = z.enum(DAFTAR_JENIS_ABSEN);

/** Status satu hari di riwayat; izin, sakit, dan cuti berasal dari pengajuan yang disetujui (TASK-075). */
export const DAFTAR_STATUS_HARI_ABSEN = ["BELUM_ABSEN", "BELUM_PULANG", "TEPAT_WAKTU", "TERLAMBAT", "LIBUR", "IZIN", "SAKIT", "CUTI", "ALPA"] as const;
const skemaStatusHari = z.enum(DAFTAR_STATUS_HARI_ABSEN);

export const DAFTAR_KODE_TINDAKAN_ABSEN = ["ABSEN_MASUK", "ABSEN_PULANG"] as const;

/** Batas teknis swafoto JPEG dalam base64 (sekitar 1,1 MB biner); HP memperkecil swafoto sebelum dikirim. */
export const PANJANG_MAKS_SWAFOTO = 1_500_000;
/** Akurasi GPS yang masih diterima; di atasnya HP meminta pengambilan ulang. Batas teknis, bukan radius kerja. */
export const AKURASI_MAKS_METER = 200;

const skemaLokasiAbsen = z
  .object({
    jenis: skemaJenisLokasi,
    nama: z.string().min(1).max(100),
    /** Nomor SPK untuk absen di lokasi proyek. */
    spkNomor: z.string().min(1).nullable(),
  })
  .strict()
  .refine((l) => (l.jenis === "PROYEK") === (l.spkNomor !== null), { error: "Nomor SPK hanya dan wajib untuk lokasi proyek." });

const skemaCatatanAbsen = z
  .object({
    waktu: skemaWaktu,
    lokasi: skemaLokasiAbsen,
    /** Menit terlambat dari jam masuk; 0 bila tepat waktu; null untuk absen pulang. */
    terlambatMenit: z.int().min(0).nullable(),
  })
  .strict();

const skemaPemberitahuan = z
  .object({
    versi: z.string().min(1).max(20),
    disetujui: z.boolean(),
    disetujuiPada: skemaWaktu.nullable(),
    /** Butir data yang dicatat, ditampilkan apa adanya di layar pemberitahuan. */
    butir: z.array(z.string().min(1).max(200)).min(1),
    siapaMelihat: z.string().min(1).max(300),
    disimpanUntuk: z.string().min(1).max(300),
  })
  .strict()
  .refine((p) => p.disetujui === (p.disetujuiPada !== null), { error: "Waktu persetujuan hanya bila sudah disetujui." });

const skemaTindakan = z
  .object({
    kode: z.enum(DAFTAR_KODE_TINDAKAN_ABSEN),
    label: z.string().min(1),
    boleh: z.boolean(),
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib bila tindakan tidak boleh." });

export const skemaHariIniAbsensi = z
  .object({
    tanggal: skemaTanggal,
    karyawan: z.object({ id: skemaId, nama: z.string().min(1) }).strict(),
    /** Jam kerja hari ini dari pengaturan; null bila hari libur. */
    jamKerja: z.object({ masuk: skemaJam, pulang: skemaJam }).strict().nullable(),
    privasi: skemaPemberitahuan,
    masuk: skemaCatatanAbsen.nullable(),
    pulang: skemaCatatanAbsen.nullable(),
    /** Nama lokasi kerja tetap untuk ditampilkan; titik dan radius tidak dikirim ke HP. */
    lokasiKerja: z.array(z.object({ id: skemaId, nama: z.string().min(1), jenis: skemaJenisLokasi.exclude(["PROYEK"]) }).strict()),
    /** SPK survei atau instalasi yang ditugaskan hari ini, untuk absen di lokasi proyek (ABS-02). */
    spkProyek: z.array(z.object({ id: skemaId, nomor: z.string().min(1), judul: z.string().min(1) }).strict()),
    tindakan: z.array(skemaTindakan),
  })
  .strict()
  .refine((h) => h.pulang === null || h.masuk !== null, { error: "Absen pulang hanya setelah absen masuk." })
  .refine((h) => h.privasi.disetujui || h.tindakan.every((t) => !t.boleh), { error: "Absen terkunci sampai pemberitahuan privasi disetujui." })
  .refine((h) => h.masuk === null || h.masuk.terlambatMenit !== null, { error: "Absen masuk mencatat menit terlambat." })
  .refine((h) => h.pulang === null || h.pulang.terlambatMenit === null, { error: "Absen pulang tidak mencatat menit terlambat." });

export const skemaResponsAbsensi = z.object({ absensi: skemaHariIniAbsensi }).strict();

export const skemaPermintaanPrivasiAbsensi = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    /** Versi pemberitahuan yang dibaca; ditolak bila sudah ada versi lebih baru. */
    versi: z.string().min(1).max(20),
  })
  .strict();

export const skemaPermintaanAbsen = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    jenis: skemaJenisAbsen,
    /** Lokasi sekali ambil saat tombol ditekan (ABS-03). */
    lokasi: z
      .object({
        lintang: z.number().min(-90).max(90),
        bujur: z.number().min(-180).max(180),
        akurasiMeter: z.number().min(0).max(AKURASI_MAKS_METER),
      })
      .strict(),
    /** SPK proyek bila absen di lokasi proyek; null untuk toko atau workshop. */
    spkId: skemaId.nullable(),
    /** Swafoto JPEG kamera depan dalam base64, tanpa awalan `data:`; tidak boleh dari galeri. */
    swafotoJpeg: z.base64().min(100).max(PANJANG_MAKS_SWAFOTO),
  })
  .strict();

export const skemaKueriRiwayatAbsensi = z
  .object({
    /** Bulan `YYYY-MM`; kosong berarti bulan berjalan (WIB). */
    bulan: z
      .string()
      .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/, "Bulan berformat YYYY-MM.")
      .optional(),
  })
  .strict();

const skemaHariRiwayat = z
  .object({
    tanggal: skemaTanggal,
    status: skemaStatusHari,
    masuk: skemaJam.nullable(),
    pulang: skemaJam.nullable(),
    lokasi: skemaLokasiAbsen.nullable(),
    terlambatMenit: z.int().min(1).nullable(),
  })
  .strict()
  .refine((h) => (h.status === "TERLAMBAT") === (h.terlambatMenit !== null), { error: "Menit terlambat hanya untuk status terlambat." })
  .refine((h) => ["TEPAT_WAKTU", "TERLAMBAT", "BELUM_PULANG"].includes(h.status) === (h.masuk !== null), {
    error: "Jam masuk hanya untuk hari yang sudah absen masuk.",
  })
  .refine((h) => h.pulang === null || h.masuk !== null, { error: "Jam pulang hanya setelah jam masuk." })
  .refine((h) => h.status !== "BELUM_PULANG" || h.pulang === null, { error: "Belum pulang berarti jam pulang kosong." });

export const skemaResponsRiwayatAbsensi = z
  .object({
    bulan: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
    ringkasan: z
      .object({
        hadir: z.int().min(0),
        terlambat: z.int().min(0),
        izin: z.int().min(0),
        sakit: z.int().min(0),
        cuti: z.int().min(0),
        alpa: z.int().min(0),
      })
      .strict(),
    /** Hari terbaru lebih dulu, hanya sampai hari ini. */
    hari: z.array(skemaHariRiwayat),
  })
  .strict()
  .refine((r) => r.hari.every((h) => h.tanggal.startsWith(r.bulan)), { error: "Semua hari harus di bulan yang diminta." })
  .refine((r) => r.ringkasan.terlambat <= r.ringkasan.hadir, { error: "Terlambat termasuk hadir." });

export type HariIniAbsensi = z.infer<typeof skemaHariIniAbsensi>;
export type PermintaanAbsen = z.infer<typeof skemaPermintaanAbsen>;
export type ResponsRiwayatAbsensi = z.infer<typeof skemaResponsRiwayatAbsensi>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak };

/** GET /api/v1/absensi/hari-ini — keadaan absensi pelaku hari ini. */
export const endpointHariIniAbsensi = {
  id: "hariIniAbsensi",
  metode: "GET",
  jalur: "/api/v1/absensi/hari-ini",
  ringkasan: "Absensi saya hari ini",
  respons: { status: 200, deskripsi: "Jam kerja, pemberitahuan privasi, absen masuk dan pulang, dan tindakan", skema: skemaResponsAbsensi },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "belum-setuju", jenis: "berhasil", berkas: "hari-ini-belum-setuju.json", data: contohHariIniBelumSetuju },
    { nama: "belum-absen", jenis: "berhasil", berkas: "hari-ini-belum-absen.json", data: contohHariIniBelumAbsen },
    { nama: "sudah-masuk", jenis: "berhasil", berkas: "hari-ini-sudah-masuk.json", data: contohHariIniSudahMasuk },
    { nama: "libur", jenis: "berhasil", berkas: "hari-ini-libur.json", data: contohHariIniLibur },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAbsensi>;

/** POST /api/v1/absensi/privasi — setujui pemberitahuan data absensi (ABS-04). */
export const endpointPrivasiAbsensi = {
  id: "privasiAbsensi",
  metode: "POST",
  jalur: "/api/v1/absensi/privasi",
  ringkasan: "Setujui pemberitahuan data absensi",
  permintaan: skemaPermintaanPrivasiAbsensi,
  respons: { status: 200, deskripsi: "Absensi hari ini sesudah persetujuan dicatat", skema: skemaResponsAbsensi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "privasi-permintaan.json", data: contohPrivasiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "privasi-berhasil.json", data: contohPrivasiBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAbsensi>;

/** POST /api/v1/absensi — absen masuk atau pulang dengan swafoto dan lokasi sekali ambil (ABS-01 sampai ABS-03). */
export const endpointAbsen = {
  id: "absen",
  metode: "POST",
  jalur: "/api/v1/absensi",
  ringkasan: "Absen masuk atau pulang",
  permintaan: skemaPermintaanAbsen,
  respons: { status: 201, deskripsi: "Absensi hari ini sesudah absen dicatat", skema: skemaResponsAbsensi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "ABSEN_DI_LUAR_AREA", "ABSEN_SUDAH_TERCATAT", "PRIVASI_ABSENSI_BELUM_DISETUJUI", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "absen-permintaan.json", data: contohAbsenPermintaan },
    { nama: "permintaan-proyek", jenis: "permintaan", berkas: "absen-permintaan-proyek.json", data: contohAbsenPermintaanProyek },
    { nama: "berhasil", jenis: "berhasil", berkas: "absen-berhasil.json", data: contohAbsenBerhasil },
    { nama: "di-luar-area", jenis: "galat", berkas: "absen-di-luar-area.json", data: contohAbsenDiLuarArea },
    { nama: "sudah-tercatat", jenis: "galat", berkas: "absen-sudah-tercatat.json", data: contohAbsenSudahTercatat },
    { nama: "privasi-belum", jenis: "galat", berkas: "absen-privasi-belum.json", data: contohAbsenPrivasiBelum },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAbsensi>;

/** GET /api/v1/absensi/riwayat — riwayat absensi pelaku per bulan, tanpa swafoto dan koordinat. */
export const endpointRiwayatAbsensi = {
  id: "riwayatAbsensi",
  metode: "GET",
  jalur: "/api/v1/absensi/riwayat",
  ringkasan: "Riwayat absensi saya",
  kueri: skemaKueriRiwayatAbsensi,
  respons: { status: 200, deskripsi: "Ringkasan dan daftar hari dalam satu bulan", skema: skemaResponsRiwayatAbsensi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "riwayat-permintaan.json", data: contohRiwayatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "riwayat-berhasil.json", data: contohRiwayatBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "riwayat-kosong.json", data: contohRiwayatKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsRiwayatAbsensi>;

export const kontrakAbsensi: KontrakModul = {
  modul: "absensi",
  endpoint: [endpointHariIniAbsensi, endpointPrivasiAbsensi, endpointAbsen, endpointRiwayatAbsensi],
};
