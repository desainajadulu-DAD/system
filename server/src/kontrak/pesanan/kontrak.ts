import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaJalurPesanan } from "@/kontrak/status-pesanan/kontrak";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohCatatanBerhasil from "./contoh/catatan-berhasil.json";
import contohCatatanPermintaan from "./contoh/catatan-permintaan.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarPermintaan from "./contoh/daftar-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTanpaPembayaran from "./contoh/detail-tanpa-pembayaran.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohStatusBerhasil from "./contoh/status-berhasil.json";
import contohStatusPermintaan from "./contoh/status-permintaan.json";
import contohStatusSudahBerubah from "./contoh/status-sudah-berubah.json";
import contohStatusTransisiDitolak from "./contoh/status-transisi-ditolak.json";

/**
 * Kontrak pesanan staf (F-034; PSN-02, PSN-03, PSN-05, PSN-09; TASK-040 frontend, dipenuhi server di TASK-034).
 *
 * Aturan yang dikunci kontrak ini:
 * - Dua belas status PRD 5.2. Pesanan gabungan dipecah menjadi pekerjaan per jalur, masing-masing dengan
 *   statusnya sendiri (PSN-03).
 * - **Terlambat** adalah atribut, bukan status (PSN-05): dihitung server dari tenggat dan tanggal hari ini (WIB),
 *   tidak pernah untuk pesanan `SELESAI` atau `DIBATALKAN`.
 * - Saringan PSN-09: status, jalur, penanggung jawab, tenggat, dan terlambat. Urutan: tenggat terdekat dulu,
 *   pesanan tanpa tenggat paling akhir.
 * - Data uang hanya untuk peran dengan hak lihat modul pembayaran (BYR). Peran lain (Desainer, Kepala Produksi)
 *   menerima `totalRp` dan `pembayaran` bernilai `null` (PRD bagian 2). Uang dalam bilangan bulat rupiah.
 * - `tindakan` berisi **hanya** tindakan yang boleh dilakukan peran pemanggil pada status sekarang. Layar tidak
 *   menebak sendiri; server tetap menolak tindakan lain dengan `AKSES_DITOLAK` atau `TRANSISI_STATUS_DITOLAK`.
 * - Perpindahan status yang dipicu modul lain (DP terverifikasi, desain disetujui, SPK terbit, checklist tutup,
 *   pembatalan dengan persetujuan Owner) tidak muncul sebagai tombol di sini.
 * - Penguncian optimis: setiap perubahan membawa `versi`; versi lama ditolak `PESANAN_SUDAH_BERUBAH`.
 */

export const skemaStatusPesanan = z.enum(DAFTAR_STATUS_PESANAN);
const skemaJalurPekerjaan = z.enum(["CETAK", "PROYEK"]);
export const skemaSaringanTenggat = z.enum(["HARI_INI", "MINGGU_INI"]);
export const skemaKodeTindakan = z.enum(["UBAH_STATUS", "UBAH_CATATAN"]);
const skemaRupiah = z.int().min(0);

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1).max(100) }).strict();

const ringkasan = {
  id: z.string().min(1),
  nomor: z.string().min(1),
  pelanggan: z.string().min(1).max(100),
  status: skemaStatusPesanan,
  jalur: skemaJalurPesanan,
  /** Tanggal tenggat (WIB); `null` bila belum dijadwalkan. */
  tenggat: z.iso.date().nullable(),
  terlambat: z.boolean(),
  /** Jumlah hari lewat tenggat; 0 bila tidak terlambat. */
  hariTerlambat: z.int().min(0),
  penanggungJawab: skemaOrang.nullable(),
  /** Nilai pesanan; `null` untuk peran tanpa hak lihat pembayaran. */
  totalRp: skemaRupiah.nullable(),
  versi: z.int().min(1),
};

function terlambatKonsisten(p: { terlambat: boolean; hariTerlambat: number; status: string; tenggat: string | null }) {
  const selesai = p.status === "SELESAI" || p.status === "DIBATALKAN";
  return p.terlambat === p.hariTerlambat > 0 && (!p.terlambat || (!selesai && p.tenggat !== null));
}

const pesanTerlambat = {
  error: "Tanda terlambat harus sejalan dengan jumlah hari, dan tidak berlaku untuk pesanan selesai, batal, atau tanpa tenggat.",
};

export const skemaRingkasanPesanan = z.object(ringkasan).strict().refine(terlambatKonsisten, pesanTerlambat);

export const skemaRiwayatStatus = z
  .object({ status: skemaStatusPesanan, pada: skemaWaktu, oleh: z.string().min(1).max(100).nullable() })
  .strict();

export const skemaItemPekerjaan = z
  .object({ id: z.string().min(1), nama: z.string().min(1).max(200), jumlah: z.string().min(1).max(40) })
  .strict();

/** Pekerjaan satu jalur; pesanan gabungan punya dua (PSN-03). */
export const skemaPekerjaanPesanan = z
  .object({ jalur: skemaJalurPekerjaan, status: skemaStatusPesanan, item: z.array(skemaItemPekerjaan).min(1) })
  .strict();

export const skemaPembayaranPesanan = z
  .object({
    totalRp: skemaRupiah,
    /** Hanya dana yang sudah diverifikasi dari mutasi rekening atau tutup kasir. */
    terverifikasiRp: skemaRupiah,
    sisaRp: skemaRupiah,
    /** Bukti bayar yang sudah dicatat tetapi belum diverifikasi. */
    menungguVerifikasi: z.int().min(0),
  })
  .strict()
  .refine((b) => b.sisaRp === Math.max(0, b.totalRp - b.terverifikasiRp), {
    error: "Sisa harus sama dengan total dikurangi yang terverifikasi.",
  });

export const skemaTindakanPesanan = z
  .object({
    kode: skemaKodeTindakan,
    label: z.string().min(1).max(60),
    /** Status tujuan untuk `UBAH_STATUS`; `null` untuk tindakan lain. */
    statusTujuan: skemaStatusPesanan.nullable(),
  })
  .strict()
  .refine((t) => (t.kode === "UBAH_STATUS") === (t.statusTujuan !== null), {
    error: "Status tujuan hanya dan wajib diisi untuk tindakan ubah status.",
  });

export const skemaDetailPesanan = z
  .object({
    ...ringkasan,
    dibuatPada: skemaWaktu,
    /** Riwayat status, urut waktu; entri terakhir adalah status sekarang. */
    riwayat: z.array(skemaRiwayatStatus).min(1),
    pekerjaan: z.array(skemaPekerjaanPesanan).min(1).max(2),
    pembayaran: skemaPembayaranPesanan.nullable(),
    catatan: z.string().max(500).nullable(),
    tindakan: z.array(skemaTindakanPesanan),
  })
  .strict()
  .refine(terlambatKonsisten, pesanTerlambat)
  .refine((p) => p.riwayat.at(-1)?.status === p.status, {
    error: "Entri terakhir riwayat harus sama dengan status pesanan.",
    path: ["riwayat"],
  })
  .refine((p) => (p.totalRp === null) === (p.pembayaran === null), {
    error: "Total dan rincian pembayaran disaring bersama untuk peran tanpa hak lihat pembayaran.",
    path: ["pembayaran"],
  })
  .refine((p) => p.pembayaran === null || p.pembayaran.totalRp === p.totalRp, {
    error: "Total pembayaran harus sama dengan total pesanan.",
    path: ["pembayaran"],
  })
  .refine(
    (p) => {
      const jalur = p.pekerjaan.map((k) => k.jalur);
      if (new Set(jalur).size !== jalur.length) return false;
      return p.jalur === "GABUNGAN" ? jalur.length === 2 : jalur.length === 1 && jalur[0] === p.jalur;
    },
    { error: "Pekerjaan harus sesuai jalur pesanan: satu jalur, atau Cetak dan Proyek untuk gabungan.", path: ["pekerjaan"] },
  );

export const skemaKueriDaftarPesanan = z
  .object({
    status: skemaStatusPesanan.optional(),
    jalur: skemaJalurPesanan.optional(),
    penanggungJawabId: z.string().min(1).optional(),
    tenggat: skemaSaringanTenggat.optional(),
    /** Teks `ya` untuk hanya pesanan terlambat. */
    terlambat: z.literal("ya").optional(),
    cari: z.string().trim().max(100).optional(),
  })
  .strict();

export const skemaResponsDaftarPesanan = z
  .object({
    pesanan: z.array(skemaRingkasanPesanan),
    /** Pilihan saringan penanggung jawab: staf yang memegang minimal satu pesanan aktif. */
    penanggungJawab: z.array(skemaOrang),
    /** Waktu server saat daftar disusun; acuan "hari ini" untuk saringan tenggat dan tanda terlambat. */
    diperbaruiPada: skemaWaktu,
  })
  .strict();

export const skemaResponsPesanan = z.object({ pesanan: skemaDetailPesanan }).strict();

export const skemaPermintaanUbahStatusPesanan = z
  .object({ kunciIdempotensi: z.uuid(), statusTujuan: skemaStatusPesanan, versi: z.int().min(1) })
  .strict();

export const skemaPermintaanUbahCatatanPesanan = z
  .object({
    catatan: z.string().trim().max(500, "Catatan paling panjang 500 huruf."),
    versi: z.int().min(1),
  })
  .strict();

export type StatusPesananKontrak = z.infer<typeof skemaStatusPesanan>;
export type RingkasanPesanan = z.infer<typeof skemaRingkasanPesanan>;
export type DetailPesanan = z.infer<typeof skemaDetailPesanan>;
export type TindakanPesanan = z.infer<typeof skemaTindakanPesanan>;
export type KueriDaftarPesanan = z.infer<typeof skemaKueriDaftarPesanan>;
export type PermintaanUbahStatusPesanan = z.infer<typeof skemaPermintaanUbahStatusPesanan>;
export type PermintaanUbahCatatanPesanan = z.infer<typeof skemaPermintaanUbahCatatanPesanan>;

const contohAksesDitolakEndpoint: ContohEndpoint = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
};

/** GET /api/v1/pesanan — daftar pesanan dengan saringan PSN-09. */
export const endpointDaftarPesanan = {
  id: "daftarPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan",
  ringkasan: "Daftar pesanan dengan saringan status, jalur, penanggung jawab, tenggat, dan terlambat",
  kueri: skemaKueriDaftarPesanan,
  respons: { status: 200, deskripsi: "Daftar pesanan, tenggat terdekat dulu", skema: skemaResponsDaftarPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "daftar-permintaan.json", data: contohDaftarPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPesanan>;

/** GET /api/v1/pesanan/{id} — garis waktu, pekerjaan per jalur, pembayaran, dan tindakan peran pemanggil. */
export const endpointDetailPesanan = {
  id: "detailPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}",
  ringkasan: "Rincian pesanan beserta tindakan yang boleh dilakukan peran pemanggil",
  respons: { status: 200, deskripsi: "Rincian pesanan", skema: skemaResponsPesanan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    {
      nama: "tanpa-pembayaran",
      jenis: "berhasil",
      berkas: "detail-tanpa-pembayaran.json",
      data: contohDetailTanpaPembayaran,
    },
    {
      nama: "tidak-ditemukan",
      jenis: "galat",
      berkas: "detail-tidak-ditemukan.json",
      data: contohDetailTidakDitemukan,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

/** POST /api/v1/pesanan/{id}/status — pindahkan status lewat transisi PRD 5.2 yang boleh untuk peran pemanggil. */
export const endpointUbahStatusPesanan = {
  id: "ubahStatusPesanan",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/status",
  ringkasan: "Pindahkan status pesanan",
  permintaan: skemaPermintaanUbahStatusPesanan,
  respons: { status: 200, deskripsi: "Pesanan sesudah status dipindahkan", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_STATUS_DITOLAK", "PESANAN_SUDAH_BERUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "status-permintaan.json", data: contohStatusPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "status-berhasil.json", data: contohStatusBerhasil },
    contohAksesDitolakEndpoint,
    {
      nama: "transisi-ditolak",
      jenis: "galat",
      berkas: "status-transisi-ditolak.json",
      data: contohStatusTransisiDitolak,
    },
    { nama: "sudah-berubah", jenis: "galat", berkas: "status-sudah-berubah.json", data: contohStatusSudahBerubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

/** PUT /api/v1/pesanan/{id}/catatan — catatan internal pesanan (tidak tampil ke pelanggan). */
export const endpointUbahCatatanPesanan = {
  id: "ubahCatatanPesanan",
  metode: "PUT",
  jalur: "/api/v1/pesanan/{id}/catatan",
  ringkasan: "Ubah catatan internal pesanan",
  permintaan: skemaPermintaanUbahCatatanPesanan,
  respons: { status: 200, deskripsi: "Pesanan sesudah catatan diubah", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PESANAN_SUDAH_BERUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "catatan-permintaan.json", data: contohCatatanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "catatan-berhasil.json", data: contohCatatanBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

export const kontrakPesanan: KontrakModul = {
  modul: "pesanan",
  endpoint: [endpointDaftarPesanan, endpointDetailPesanan, endpointUbahStatusPesanan, endpointUbahCatatanPesanan],
};
