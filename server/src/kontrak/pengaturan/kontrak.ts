import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohRiwayatBerhasil from "./contoh/riwayat-berhasil.json";
import contohUbahBerhasil from "./contoh/ubah-berhasil.json";
import contohUbahNilaiSalah from "./contoh/ubah-nilai-salah.json";
import contohUbahPermintaan from "./contoh/ubah-permintaan.json";
import contohUbahTidakDitemukan from "./contoh/ubah-tidak-ditemukan.json";

/**
 * Kontrak pengaturan sistem (F-015; PGT-01, PGT-02, PGT-03; TASK-018). Hanya Owner (keputusan N16).
 *
 * - Angka bisnis (persentase DP, batas persetujuan, jatah revisi, dan seterusnya) disimpan di sini, tidak
 *   ditulis mati di kode (R18). Nilai awal berasal dari keputusan Owner di `docs/keputusan-terbuka.md`.
 * - `nilai: null` berarti belum diisi Owner (PGT-03): layar menampilkan peringatan, dan fitur yang
 *   membutuhkannya menolak berjalan.
 * - Perubahan punya tanggal berlaku. Perubahan untuk tanggal mendatang disimpan sebagai `terjadwal` dan
 *   baru menggantikan `nilai` pada tanggal itu; transaksi lama tetap memakai nilai saat dibuat (PGT-02).
 * - Uang dalam bilangan bulat rupiah; persentase dalam basis poin (5000 = 50%).
 */

export const skemaKunciPengaturan = z.enum([
  "dp_persen",
  "rekening_resmi",
  "batas_persetujuan_owner",
  "tindak_lanjut_penawaran",
  "revisi_gratis_printshop",
  "revisi_gratis_desain_3d",
  "lokasi_absensi",
  "radius_absensi",
  "jam_kerja",
  "kanal_alamat",
  "kanal_whatsapp",
  "kanal_google_maps",
  "kanal_media_sosial",
]);

export const skemaKelompokPengaturan = z.enum(["Pembayaran", "Persetujuan", "Penawaran dan desain", "Absensi", "Kanal dan kontak"]);

/** Tanggal kalender `YYYY-MM-DD` (zona WIB). */
export const skemaTanggal = z.iso.date();

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();

/** Bentuk nilai menurut jenis pengaturan. */
const NILAI_PER_JENIS = {
  /** Basis poin: 10000 = 100%. */
  persen_bp: z.int().min(0).max(10_000),
  rupiah: z.int().min(0),
  hari: z.int().min(0),
  kali: z.int().min(0),
  meter: z.int().min(1),
  teks: z.string().trim().min(1).max(1000),
} as const;

export type JenisPengaturan = keyof typeof NILAI_PER_JENIS;
export const DAFTAR_JENIS_PENGATURAN = Object.keys(NILAI_PER_JENIS) as [JenisPengaturan, ...JenisPengaturan[]];

function skemaItem<J extends JenisPengaturan>(jenis: J) {
  const nilai = NILAI_PER_JENIS[jenis];
  return z
    .object({
      kunci: skemaKunciPengaturan,
      label: z.string().min(1),
      kelompok: skemaKelompokPengaturan,
      keterangan: z.string().min(1),
      jenis: z.literal(jenis),
      /** Nilai yang berlaku hari ini; `null` bila belum diisi Owner. */
      nilai: nilai.nullable(),
      /** Asal nilai, misalnya `Keputusan A5`. */
      sumber: z.string().min(1),
      berlakuSejak: skemaTanggal.nullable(),
      diubahOleh: skemaOrang.nullable(),
      diubahPada: skemaWaktu.nullable(),
      /** Perubahan yang menunggu tanggal berlakunya. */
      terjadwal: z
        .object({ nilai, berlakuMulai: skemaTanggal, diubahOleh: skemaOrang, diubahPada: skemaWaktu })
        .strict()
        .nullable(),
    })
    .strict();
}

export const skemaPengaturan = z.discriminatedUnion("jenis", [
  skemaItem("persen_bp"),
  skemaItem("rupiah"),
  skemaItem("hari"),
  skemaItem("kali"),
  skemaItem("meter"),
  skemaItem("teks"),
]);

/** Nilai mentah pengaturan apa pun: angka bulat atau teks. */
const skemaNilaiApaPun = z.union([z.int(), z.string().trim().min(1).max(1000)]);

export const skemaRiwayatPengaturan = z
  .object({
    id: z.string().min(1),
    kunci: skemaKunciPengaturan,
    label: z.string().min(1),
    jenis: z.enum(DAFTAR_JENIS_PENGATURAN),
    nilaiLama: skemaNilaiApaPun.nullable(),
    nilaiBaru: skemaNilaiApaPun,
    pengubah: skemaOrang,
    waktu: skemaWaktu,
    berlakuMulai: skemaTanggal,
    alasan: z.string().min(1),
  })
  .strict();

export const skemaPermintaanUbahPengaturan = z
  .object({
    nilai: skemaNilaiApaPun,
    /** Hari ini atau tanggal mendatang; server menolak tanggal lampau. */
    berlakuMulai: skemaTanggal,
    alasan: z.string().trim().min(1, "Alasan wajib diisi.").max(500),
  })
  .strict();

export const skemaResponsDaftarPengaturan = z.object({ pengaturan: z.array(skemaPengaturan) }).strict();
export const skemaResponsPengaturan = z.object({ pengaturan: skemaPengaturan }).strict();
export const skemaResponsRiwayatPengaturan = z.object({ riwayat: z.array(skemaRiwayatPengaturan) }).strict();

export type KunciPengaturan = z.infer<typeof skemaKunciPengaturan>;
export type Pengaturan = z.infer<typeof skemaPengaturan>;
export type RiwayatPengaturan = z.infer<typeof skemaRiwayatPengaturan>;
export type PermintaanUbahPengaturan = z.infer<typeof skemaPermintaanUbahPengaturan>;

/** Periksa nilai baru terhadap jenis pengaturannya; dipakai formulir web dan nanti oleh server. */
export function nilaiSesuaiJenis(jenis: JenisPengaturan, nilai: unknown): boolean {
  return NILAI_PER_JENIS[jenis].safeParse(nilai).success;
}

/** GET /api/v1/pengaturan — semua pengaturan beserta nilai yang berlaku. */
export const endpointDaftarPengaturan = {
  id: "daftarPengaturan",
  metode: "GET",
  jalur: "/api/v1/pengaturan",
  ringkasan: "Daftar pengaturan sistem",
  respons: { status: 200, deskripsi: "Semua pengaturan", skema: skemaResponsDaftarPengaturan },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPengaturan>;

/** PUT /api/v1/pengaturan/{kunci} — ubah nilai mulai tanggal tertentu (PGT-02). */
export const endpointUbahPengaturan = {
  id: "ubahPengaturan",
  metode: "PUT",
  jalur: "/api/v1/pengaturan/{kunci}",
  ringkasan: "Ubah nilai pengaturan mulai tanggal tertentu",
  permintaan: skemaPermintaanUbahPengaturan,
  respons: { status: 200, deskripsi: "Perubahan tersimpan (langsung berlaku atau terjadwal)", skema: skemaResponsPengaturan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-permintaan.json", data: contohUbahPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-berhasil.json", data: contohUbahBerhasil },
    { nama: "nilai-salah", jenis: "galat", berkas: "ubah-nilai-salah.json", data: contohUbahNilaiSalah },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "ubah-tidak-ditemukan.json", data: contohUbahTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPengaturan>;

/** GET /api/v1/pengaturan/riwayat — semua perubahan, terbaru di atas (PGT-02). */
export const endpointRiwayatPengaturan = {
  id: "riwayatPengaturan",
  metode: "GET",
  jalur: "/api/v1/pengaturan/riwayat",
  ringkasan: "Riwayat perubahan pengaturan",
  respons: { status: 200, deskripsi: "Riwayat perubahan, terbaru di atas", skema: skemaResponsRiwayatPengaturan },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "riwayat-berhasil.json", data: contohRiwayatBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsRiwayatPengaturan>;

export const kontrakPengaturan: KontrakModul = {
  modul: "pengaturan",
  endpoint: [endpointDaftarPengaturan, endpointUbahPengaturan, endpointRiwayatPengaturan],
};
