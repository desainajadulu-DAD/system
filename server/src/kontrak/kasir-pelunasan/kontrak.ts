import { z } from "zod";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import { skemaJenisInvoice } from "@/kontrak/invoice/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaMetodeBayar, skemaRupiah } from "@/kontrak/kasir/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBayarBerhasil from "./contoh/bayar-berhasil.json";
import contohBayarKasirBelumDibuka from "./contoh/bayar-kasir-belum-dibuka.json";
import contohBayarKelebihan from "./contoh/bayar-kelebihan.json";
import contohBayarPermintaan from "./contoh/bayar-permintaan.json";
import contohBayarPermintaanQris from "./contoh/bayar-permintaan-qris.json";
import contohBayarQris from "./contoh/bayar-qris.json";
import contohBayarTidakMenerima from "./contoh/bayar-tidak-menerima.json";
import contohCariBerhasil from "./contoh/cari-berhasil.json";
import contohCariKosong from "./contoh/cari-kosong.json";
import contohCariPermintaan from "./contoh/cari-permintaan.json";
import contohTagihanBerhasil from "./contoh/tagihan-berhasil.json";
import contohTagihanLunas from "./contoh/tagihan-lunas.json";
import contohTagihanTidakDitemukan from "./contoh/tagihan-tidak-ditemukan.json";

/**
 * Kontrak pelunasan pesanan proyek di kasir (TASK-118; F-070, F-036; `docs/alur-pembayaran.md` bagian 5 dan 6;
 * keputusan N39 dan N60).
 *
 * Aturan yang dikunci kontrak ini:
 * - Kasir mencari pesanan non-kasir (dari penawaran) dengan nomor pesanan atau nama pelanggan, lalu melihat invoice
 *   terbuka dan sisa tagihan. Semua angka dihitung server.
 * - Pembayaran masuk sesi kasir yang sedang dibuka kasir itu sendiri. Tunai masuk laci dan diverifikasi saat tutup
 *   kasir diverifikasi; QRIS dan transfer menunggu verifikasi mutasi seperti biasa. Pembayaran baru selalu
 *   `MENUNGGU_VERIFIKASI` dan dialokasikan ke invoice terbuka, termin terkecil dulu.
 * - Kelebihan bayar hanya untuk pelanggan terdaftar dan menjadi saldo pelanggan setelah terverifikasi (kasus 4).
 * - Serah terima terkunci sampai sisa tagihan nol. Tunai yang diterima kasir dihitung diterima (N39); QRIS dan transfer
 *   baru dihitung setelah mutasinya terverifikasi.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaStatusPesanan = z.enum(DAFTAR_STATUS_PESANAN);
const skemaAlasan = z.string().min(1);

export const BATAS_HASIL_CARI_PELUNASAN = 20;
export const PANJANG_MIN_CARI_PELUNASAN = 2;

/** Ringkasan pesanan di hasil cari. */
export const skemaPesananPelunasan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    /** Nama salinan pelanggan; `null` = "Pelanggan umum". */
    pelanggan: z.string().min(1).nullable(),
    status: skemaStatusPesanan,
    totalRp: skemaRupiah,
    /** Yang masih bisa ditagih sekarang: total dikurangi pembayaran terverifikasi dan yang menunggu verifikasi. */
    sisaRp: skemaRupiah,
  })
  .strict();

/** Invoice terbit yang belum lunas. `terbayarRp` = alokasi pembayaran yang tidak ditolak dan tidak dibalik. */
export const skemaInvoicePelunasan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    jenis: skemaJenisInvoice,
    urutan: z.int().min(1),
    nominalRp: skemaRupiah,
    terbayarRp: skemaRupiah,
    sisaRp: skemaRupiah,
  })
  .strict()
  .refine((i) => i.terbayarRp <= i.nominalRp && i.sisaRp === i.nominalRp - i.terbayarRp, {
    error: "Sisa invoice = nominal dikurangi terbayar, dan terbayar tidak melebihi nominal.",
    path: ["sisaRp"],
  });

export const skemaRingkasanPelunasan = z
  .object({
    totalRp: skemaRupiah,
    terverifikasiRp: skemaRupiah,
    /** Pembayaran tercatat yang belum diverifikasi (tunai kasir sebelum tutup kasir, QRIS, transfer). */
    menungguRp: skemaRupiah,
    sisaRp: skemaRupiah,
    kelebihanRp: skemaRupiah,
  })
  .strict()
  .refine((r) => r.sisaRp === Math.max(0, r.totalRp - r.terverifikasiRp - r.menungguRp), {
    error: "Sisa = total dikurangi terverifikasi dan menunggu, minimal 0.",
    path: ["sisaRp"],
  })
  .refine((r) => r.kelebihanRp === Math.max(0, r.terverifikasiRp + r.menungguRp - r.totalRp), {
    error: "Kelebihan = terverifikasi ditambah menunggu dikurangi total, minimal 0.",
    path: ["kelebihanRp"],
  });

export const skemaPembayaranPelunasan = z
  .object({
    id: z.string().min(1),
    metode: skemaMetodeBayar,
    nominalRp: skemaRupiah,
    status: z.enum(["MENUNGGU_VERIFIKASI", "TERVERIFIKASI"]),
    /** Diterima di kasir (punya sesi kasir), bukan dicatat dari mutasi oleh Admin. */
    diKasir: z.boolean(),
    dicatatPada: skemaWaktu,
  })
  .strict();

/** Boleh tidaknya serah terima; terkunci selama sisa tagihan belum nol (BYR, `CLAUDE.md` bagian 6). */
export const skemaSerahTerimaPelunasan = z
  .object({ boleh: z.boolean(), alasan: skemaAlasan.nullable() })
  .strict()
  .refine((s) => s.boleh === (s.alasan === null), { error: "Serah terima yang terkunci wajib punya alasan.", path: ["alasan"] });

export const skemaTagihanPelunasan = z
  .object({
    pesanan: skemaPesananPelunasan,
    invoice: z.array(skemaInvoicePelunasan),
    ringkasan: skemaRingkasanPelunasan,
    /** Pembayaran yang tercatat dan tidak ditolak atau dibalik, terbaru di atas. */
    pembayaran: z.array(skemaPembayaranPelunasan),
    /** Pelanggan terdaftar: kelebihan bayar bisa menjadi saldo pelanggan. */
    bolehKelebihan: z.boolean(),
    bolehBayar: z.boolean(),
    alasanTidakBolehBayar: skemaAlasan.nullable(),
    serahTerima: skemaSerahTerimaPelunasan,
  })
  .strict()
  .refine((t) => t.bolehBayar === (t.alasanTidakBolehBayar === null), {
    error: "Pesanan yang tidak bisa dibayar wajib punya alasan.",
    path: ["alasanTidakBolehBayar"],
  })
  .refine((t) => t.pesanan.sisaRp === t.ringkasan.sisaRp && t.pesanan.totalRp === t.ringkasan.totalRp, {
    error: "Ringkasan pesanan sama dengan ringkasan tagihan.",
    path: ["pesanan"],
  })
  .refine((t) => !t.serahTerima.boleh || t.ringkasan.sisaRp === 0, {
    error: "Serah terima terkunci sampai sisa tagihan nol.",
    path: ["serahTerima"],
  })
  .refine((t) => !t.bolehBayar || (t.ringkasan.sisaRp > 0 && t.invoice.length > 0), {
    error: "Pembayaran hanya untuk pesanan dengan sisa tagihan dan invoice terbuka.",
    path: ["bolehBayar"],
  });

export const skemaKueriCariPelunasan = z
  .object({
    q: z
      .string()
      .trim()
      .min(PANJANG_MIN_CARI_PELUNASAN, `Ketik minimal ${String(PANJANG_MIN_CARI_PELUNASAN)} huruf nomor pesanan atau nama pelanggan.`)
      .max(60, "Kata cari maksimal 60 huruf."),
  })
  .strict();

export const skemaPermintaanBayarPelunasan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    sesiId: z.string().min(1),
    metode: skemaMetodeBayar,
    nominalRp: z.int().min(1, "Nominal pembayaran minimal Rp 1."),
    /** Uang tunai yang diserahkan pelanggan; wajib untuk tunai, `null` untuk QRIS dan transfer. */
    diterimaRp: skemaRupiah.nullable(),
  })
  .strict()
  .refine((b) => (b.metode === "TUNAI") === (b.diterimaRp !== null), {
    error: "Uang diterima wajib diisi untuk tunai dan dikosongkan untuk QRIS atau transfer.",
    path: ["diterimaRp"],
  })
  .refine((b) => b.diterimaRp === null || b.diterimaRp >= b.nominalRp, {
    error: "Uang diterima kurang dari nominal yang dibayar.",
    path: ["diterimaRp"],
  });

export const skemaHasilBayarPelunasan = z
  .object({
    id: z.string().min(1),
    metode: skemaMetodeBayar,
    nominalRp: skemaRupiah,
    diterimaRp: skemaRupiah.nullable(),
    kembalianRp: skemaRupiah.nullable(),
    status: z.literal("MENUNGGU_VERIFIKASI"),
    /** Bagian nominal yang melebihi sisa tagihan dan akan menjadi saldo pelanggan setelah terverifikasi. */
    kelebihanRp: skemaRupiah,
  })
  .strict()
  .refine((h) => (h.diterimaRp === null) === (h.kembalianRp === null), {
    error: "Kembalian hanya untuk tunai.",
    path: ["kembalianRp"],
  })
  .refine((h) => h.diterimaRp === null || h.kembalianRp === h.diterimaRp - h.nominalRp, {
    error: "Kembalian = uang diterima dikurangi nominal.",
    path: ["kembalianRp"],
  })
  .refine((h) => h.kelebihanRp <= h.nominalRp, { error: "Kelebihan tidak melebihi nominal.", path: ["kelebihanRp"] });

export const skemaResponsCariPelunasan = z.object({ pesanan: z.array(skemaPesananPelunasan).max(BATAS_HASIL_CARI_PELUNASAN) }).strict();
export const skemaResponsTagihanPelunasan = z.object({ tagihan: skemaTagihanPelunasan }).strict();
export const skemaResponsBayarPelunasan = z.object({ tagihan: skemaTagihanPelunasan, pembayaran: skemaHasilBayarPelunasan }).strict();

export type PesananPelunasan = z.infer<typeof skemaPesananPelunasan>;
export type TagihanPelunasan = z.infer<typeof skemaTagihanPelunasan>;
export type HasilBayarPelunasan = z.infer<typeof skemaHasilBayarPelunasan>;

const contohAkses = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;

/** GET /api/v1/kasir/pelunasan?q= — cari pesanan proyek yang masih punya tagihan. */
export const endpointCariPelunasan = {
  id: "cariPelunasanKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/pelunasan",
  ringkasan: "Cari pesanan untuk pelunasan di kasir",
  kueri: skemaKueriCariPelunasan,
  respons: { status: 200, deskripsi: "Pesanan yang cocok, paling baru di atas", skema: skemaResponsCariPelunasan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "cari-permintaan.json", data: contohCariPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "cari-berhasil.json", data: contohCariBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "cari-kosong.json", data: contohCariKosong },
    contohAkses,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsCariPelunasan>;

/** GET /api/v1/kasir/pelunasan/{id} — invoice terbuka, sisa tagihan, dan status serah terima satu pesanan. */
export const endpointTagihanPelunasan = {
  id: "tagihanPelunasanKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/pelunasan/{id}",
  ringkasan: "Tagihan pesanan untuk pelunasan di kasir",
  respons: { status: 200, deskripsi: "Tagihan pesanan", skema: skemaResponsTagihanPelunasan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "tagihan-berhasil.json", data: contohTagihanBerhasil },
    { nama: "lunas", jenis: "berhasil", berkas: "tagihan-lunas.json", data: contohTagihanLunas },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "tagihan-tidak-ditemukan.json", data: contohTagihanTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTagihanPelunasan>;

/** POST /api/v1/kasir/pelunasan/{id}/bayar — catat pembayaran pesanan di sesi kasir yang dibuka. */
export const endpointBayarPelunasan = {
  id: "bayarPelunasanKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/pelunasan/{id}/bayar",
  ringkasan: "Terima pembayaran pesanan proyek di kasir",
  permintaan: skemaPermintaanBayarPelunasan,
  respons: { status: 201, deskripsi: "Pembayaran tercatat menunggu verifikasi", skema: skemaResponsBayarPelunasan },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "KASIR_BELUM_DIBUKA",
    "SESI_KASIR_SUDAH_DITUTUP",
    "PESANAN_TIDAK_MENERIMA_PEMBAYARAN",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "bayar-permintaan.json", data: contohBayarPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "bayar-berhasil.json", data: contohBayarBerhasil },
    { nama: "permintaan-qris", jenis: "permintaan", berkas: "bayar-permintaan-qris.json", data: contohBayarPermintaanQris },
    { nama: "qris", jenis: "berhasil", berkas: "bayar-qris.json", data: contohBayarQris },
    { nama: "kelebihan", jenis: "berhasil", berkas: "bayar-kelebihan.json", data: contohBayarKelebihan },
    { nama: "kasir-belum-dibuka", jenis: "galat", berkas: "bayar-kasir-belum-dibuka.json", data: contohBayarKasirBelumDibuka },
    { nama: "tidak-menerima", jenis: "galat", berkas: "bayar-tidak-menerima.json", data: contohBayarTidakMenerima },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsBayarPelunasan>;

export const kontrakKasirPelunasan: KontrakModul = {
  modul: "kasir-pelunasan",
  endpoint: [endpointCariPelunasan, endpointTagihanPelunasan, endpointBayarPelunasan],
};
