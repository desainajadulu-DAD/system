import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaNomorWhatsApp } from "@/kontrak/toko/kontrak";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohCetakProduksi from "./contoh/status-cetak-produksi.json";
import contohGabungan from "./contoh/status-gabungan.json";
import contohLacakBerhasil from "./contoh/lacak-berhasil.json";
import contohLacakPermintaan from "./contoh/lacak-permintaan.json";
import contohLacakTerlaluBanyak from "./contoh/lacak-terlalu-banyak.json";
import contohLacakTidakDitemukan from "./contoh/lacak-tidak-ditemukan.json";
import contohProyekMenungguDp from "./contoh/status-proyek-menunggu-dp.json";
import contohSelesai from "./contoh/status-selesai.json";
import contohTidakDitemukan from "./contoh/status-tidak-ditemukan.json";
import contohTautanAksesDitolak from "./contoh/tautan-status-akses-ditolak.json";
import contohTautanBaru from "./contoh/tautan-status-baru-berhasil.json";
import contohTautanBerhasil from "./contoh/tautan-status-berhasil.json";
import contohTautanKosong from "./contoh/tautan-status-kosong.json";

/**
 * Kontrak tautan status pelanggan untuk **semua** pesanan DAD: Jalur Cetak, Jalur Proyek, pesanan
 * gabungan, dan pesanan toko online (TASK-058; PRD TTS-01 sampai TTS-06; `docs/workflow-pelanggan.md`).
 *
 * Aturan yang dikunci kontrak ini:
 * - Tautan memakai kode acak minimal 128 bit (TTS-01); tanpa akun.
 * - Pelanggan yang tidak menyimpan tautan bisa melacak dengan nomor pesanan **dan** 4 angka terakhir
 *   nomor WhatsApp pemesan; jawaban salah selalu sama ("tidak ditemukan") agar tidak membocorkan
 *   nomor mana yang ada. Percobaan dibatasi lajunya (TTS-06).
 * - Tidak menampilkan alamat lengkap, nomor WhatsApp pelanggan, atau data sensitif lain (TTS-03).
 * - Pembayaran hanya menampilkan dana yang **sudah terverifikasi** staf; bukti yang belum dicocokkan
 *   tidak pernah tampil sebagai lunas.
 * - Tautan dibuat, dicabut, dan dibuat ulang oleh staf berhak kelola pesanan (TTS-01). Tautan aktif dibaca ulang
 *   dari salinan terenkripsi; tanpa kunci server, `url` kosong dan staf membuat tautan baru (keputusan N72).
 */

const skemaKodeTautan = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/, "Kode tautan tidak valid.");
const skemaStatusPesanan = z.enum(DAFTAR_STATUS_PESANAN);
export const skemaJalurPesanan = z.enum(["CETAK", "PROYEK", "GABUNGAN"]);
const skemaRupiah = z.int().min(0);

const skemaItemStatus = z
  .object({
    nama: z.string().min(1),
    jumlah: z.string().min(1),
    jalur: z.enum(["CETAK", "PROYEK"]),
    status: skemaStatusPesanan,
  })
  .strict();

export const skemaStatusPublik = z
  .object({
    kode: skemaKodeTautan,
    nomor: z.string().min(1),
    demo: z.boolean(),
    jalur: skemaJalurPesanan,
    judul: z.string().min(1).max(200),
    dibuatPada: skemaWaktu,
    /** `null` bila belum dijadwalkan staf; tidak pernah diperkirakan otomatis tanpa data. */
    perkiraanSelesai: z.iso.date().nullable(),
    status: skemaStatusPesanan,
    /** Status yang sudah dilewati beserta waktunya, berurutan. */
    riwayat: z.array(z.object({ status: skemaStatusPesanan, pada: skemaWaktu }).strict()).min(1),
    item: z.array(skemaItemStatus).min(1),
    desain: z
      .object({
        status: z.enum(["BELUM_ADA", "MENUNGGU_PERSETUJUAN", "DISETUJUI"]),
        /** `null` bila jatah revisi belum diatur. */
        sisaRevisi: z.int().min(0).nullable(),
      })
      .strict()
      .nullable(),
    fotoProgres: z.array(z.object({ url: z.string().min(1), keterangan: z.string().min(1), pada: skemaWaktu }).strict()),
    pembayaran: z
      .object({
        totalRp: skemaRupiah,
        /** Hanya dana yang sudah dicocokkan staf dengan mutasi atau tutup kasir. */
        terverifikasiRp: skemaRupiah,
        sisaRp: skemaRupiah,
        menungguVerifikasi: z.boolean(),
      })
      .strict()
      .refine((b) => b.sisaRp === b.totalRp - b.terverifikasiRp, { error: "Sisa harus total dikurangi dana terverifikasi." }),
    /** `null` bila cara serah terima belum diatur tim (data serah terima diisi di TASK-054). */
    serahTerima: z
      .object({
        cara: z.enum(["AMBIL_DI_TEMPAT", "KIRIM", "PASANG"]),
        jadwal: skemaWaktu.nullable(),
        resi: z.string().min(1).nullable(),
      })
      .strict()
      .nullable(),
    kontak: z.object({ whatsapp: skemaNomorWhatsApp.nullable(), tautanPeta: z.url().nullable() }).strict(),
  })
  .strict()
  .refine((s) => s.riwayat.at(-1)?.status === s.status, { error: "Riwayat terakhir harus sama dengan status sekarang." })
  .refine((s) => s.jalur !== "GABUNGAN" || new Set(s.item.map((i) => i.jalur)).size === 2, {
    error: "Pesanan gabungan berisi item Jalur Cetak dan Jalur Proyek.",
  });

const skemaResponsStatus = z.object({ status: skemaStatusPublik }).strict();

export const skemaPermintaanLacak = z
  .object({
    nomor: z.string().trim().min(3, "Isi nomor pesanan.").max(40).toUpperCase(),
    akhiranWhatsapp: z.string().regex(/^\d{4}$/, "Isi 4 angka terakhir nomor WhatsApp pemesan."),
  })
  .strict();

const skemaResponsLacak = z.object({ kode: skemaKodeTautan }).strict();

export const endpointStatusPesanan = {
  id: "statusPesanan",
  metode: "GET",
  jalur: "/api/v1/status/{kode}",
  ringkasan: "Status satu pesanan untuk pelanggan lewat tautan berkode acak (publik, dibatasi lajunya)",
  respons: { status: 200, deskripsi: "Status pesanan tanpa data sensitif", skema: skemaResponsStatus },
  galat: ["TIDAK_DITEMUKAN", "TERLALU_BANYAK_PERMINTAAN"],
  contoh: [
    { nama: "cetak-produksi", jenis: "berhasil", berkas: "status-cetak-produksi.json", data: contohCetakProduksi },
    { nama: "proyek-menunggu-dp", jenis: "berhasil", berkas: "status-proyek-menunggu-dp.json", data: contohProyekMenungguDp },
    { nama: "gabungan", jenis: "berhasil", berkas: "status-gabungan.json", data: contohGabungan },
    { nama: "selesai", jenis: "berhasil", berkas: "status-selesai.json", data: contohSelesai },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "status-tidak-ditemukan.json", data: contohTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint;

export const endpointLacakPesanan = {
  id: "lacakPesanan",
  metode: "POST",
  jalur: "/api/v1/status/lacak",
  ringkasan: "Cari tautan status dengan nomor pesanan dan 4 angka terakhir WhatsApp pemesan",
  permintaan: skemaPermintaanLacak,
  respons: { status: 200, deskripsi: "Kode tautan status", skema: skemaResponsLacak },
  galat: ["VALIDASI_GAGAL", "TIDAK_DITEMUKAN", "TERLALU_BANYAK_PERMINTAAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "lacak-permintaan.json", data: contohLacakPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "lacak-berhasil.json", data: contohLacakBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "lacak-tidak-ditemukan.json", data: contohLacakTidakDitemukan },
    { nama: "terlalu-banyak", jenis: "galat", berkas: "lacak-terlalu-banyak.json", data: contohLacakTerlaluBanyak },
  ],
} as const satisfies KontrakEndpoint;

const skemaTautanStatus = z
  .object({
    /** `null` bila salinan kode tidak bisa dibuka (kunci tautan tidak diatur); buat tautan baru untuk menyalin lagi. */
    url: z.url().nullable(),
    dibuatPada: skemaWaktu,
  })
  .strict();

const skemaResponsTautanStatus = z
  .object({
    tautanStatus: skemaTautanStatus.nullable(),
    /** Peran boleh membuat atau mengganti tautan status (hak kelola pesanan). */
    bolehBuatTautan: z.boolean(),
  })
  .strict();

const skemaResponsTautanStatusBaru = z.object({ tautanStatus: skemaTautanStatus.extend({ url: z.url() }) }).strict();

export const endpointTautanStatus = {
  id: "tautanStatusPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}/tautan-status",
  ringkasan: "Tautan status aktif sebuah pesanan untuk dikirim ulang ke pelanggan",
  respons: { status: 200, deskripsi: "Tautan status aktif, atau kosong bila belum dibuat", skema: skemaResponsTautanStatus },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "tautan-status-berhasil.json", data: contohTautanBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "tautan-status-kosong.json", data: contohTautanKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTautanStatus>;

export const endpointTautanStatusBaru = {
  id: "tautanStatusBaru",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/tautan-status",
  ringkasan: "Buat tautan status baru untuk pelanggan; tautan status lama pesanan ini dicabut",
  respons: { status: 201, deskripsi: "Tautan status baru untuk dikirim lewat WhatsApp", skema: skemaResponsTautanStatusBaru },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "tautan-status-baru-berhasil.json", data: contohTautanBaru },
    { nama: "akses-ditolak", jenis: "galat", berkas: "tautan-status-akses-ditolak.json", data: contohTautanAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTautanStatusBaru>;

export const kontrakStatusPesanan: KontrakModul = {
  modul: "status-pesanan",
  endpoint: [endpointStatusPesanan, endpointLacakPesanan, endpointTautanStatus, endpointTautanStatusBaru],
};

export type StatusPublik = z.infer<typeof skemaStatusPublik>;
export type JalurPesanan = z.infer<typeof skemaJalurPesanan>;
export type PermintaanLacak = z.infer<typeof skemaPermintaanLacak>;
export type TautanStatus = z.infer<typeof skemaTautanStatus>;
export type ResponsTautanStatus = z.infer<typeof skemaResponsTautanStatus>;
