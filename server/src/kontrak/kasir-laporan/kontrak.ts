import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaMetodeBayar, skemaRupiah } from "@/kontrak/kasir/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohLaporanBerhasil from "./contoh/laporan-berhasil.json";
import contohLaporanKosong from "./contoh/laporan-kosong.json";
import contohTanggalSalah from "./contoh/tanggal-salah.json";

/**
 * Kontrak laporan harian kasir untuk Owner (TASK-119; F-070; keputusan N44).
 *
 * Aturan yang dikunci kontrak ini:
 * - Satu hari = sesi kasir yang **dibuka** pada tanggal itu (WIB). Sesi yang melewati tengah malam tetap milik hari
 *   ia dibuka, sehingga satu sesi tidak pernah terbelah di dua laporan.
 * - Penjualan bersih = pembayaran yang tidak dibalik (void disetujui) dan tidak ditolak. Transaksi yang dibatalkan tetap
 *   dihitung di `jumlahTransaksi` (transaksi asal tidak pernah dihapus) dan dijumlahkan terpisah di `voidRp`.
 * - Angka laporan wajib sama dengan transaksi dan tutup kasir: untuk sesi yang sudah ditutup,
 *   `seharusnyaDiLaciRp = saldoAwalRp + penjualan TUNAI bersih` dan `selisihRp = uangFisikRp - seharusnyaDiLaciRp`.
 *   Ringkasan hari adalah jumlah dari rincian per sesi.
 * - Uang selalu rupiah bulat. Selisih boleh negatif (uang kurang).
 */

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaSelisih = z.int();
const URUTAN_METODE = skemaMetodeBayar.options;

export const skemaKueriLaporanHarian = z.object({ tanggal: z.iso.date("Tanggal wajib berbentuk TTTT-BB-HH.") }).strict();

/** Penjualan bersih satu metode. Daftar selalu berisi tiga metode dengan urutan TUNAI, QRIS, TRANSFER. */
export const skemaPenjualanMetode = z
  .object({ metode: skemaMetodeBayar, jumlahTransaksi: z.int().min(0), totalRp: skemaRupiah })
  .strict()
  .refine((m) => m.jumlahTransaksi > 0 || m.totalRp === 0, {
    error: "Total tanpa transaksi tidak masuk akal.",
    path: ["totalRp"],
  });

const skemaDaftarMetode = z
  .array(skemaPenjualanMetode)
  .length(URUTAN_METODE.length)
  .refine((d) => d.every((m, i) => m.metode === URUTAN_METODE[i]), { error: "Urutan metode wajib TUNAI, QRIS, TRANSFER." });

const totalMetode = (d: readonly { totalRp: number }[]): number => d.reduce((t, m) => t + m.totalRp, 0);
const transaksiMetode = (d: readonly { jumlahTransaksi: number }[]): number => d.reduce((t, m) => t + m.jumlahTransaksi, 0);

export const skemaStatusSesiLaporan = z.enum(["DIBUKA", "DITUTUP", "TERVERIFIKASI"]);

export const skemaSesiLaporan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    status: skemaStatusSesiLaporan,
    kasir: skemaOrang,
    dibukaPada: skemaWaktu,
    ditutupPada: skemaWaktu.nullable(),
    diverifikasiOleh: skemaOrang.nullable(),
    saldoAwalRp: skemaRupiah,
    /** Semua transaksi di sesi, termasuk yang dibatalkan. */
    jumlahTransaksi: z.int().min(0),
    jumlahVoid: z.int().min(0),
    voidRp: skemaRupiah,
    /** Pengajuan void yang belum diputuskan (hanya mungkin saat sesi masih dibuka). */
    voidMenunggu: z.int().min(0),
    perMetode: skemaDaftarMetode,
    penjualanBersihRp: skemaRupiah,
    seharusnyaDiLaciRp: skemaRupiah,
    uangFisikRp: skemaRupiah.nullable(),
    selisihRp: skemaSelisih.nullable(),
    alasanSelisih: z.string().min(1).nullable(),
  })
  .strict()
  .refine((s) => s.penjualanBersihRp === totalMetode(s.perMetode), {
    error: "Penjualan bersih wajib sama dengan jumlah per metode.",
    path: ["penjualanBersihRp"],
  })
  .refine((s) => s.jumlahTransaksi === s.jumlahVoid + transaksiMetode(s.perMetode), {
    error: "Jumlah transaksi wajib sama dengan transaksi bersih ditambah void.",
    path: ["jumlahTransaksi"],
  })
  .refine((s) => s.seharusnyaDiLaciRp === s.saldoAwalRp + s.perMetode[0].totalRp, {
    error: "Uang seharusnya di laci wajib sama dengan saldo awal ditambah tunai bersih.",
    path: ["seharusnyaDiLaciRp"],
  })
  .refine((s) => (s.status === "DIBUKA") === (s.ditutupPada === null && s.uangFisikRp === null && s.selisihRp === null), {
    error: "Hasil tutup kasir hanya ada pada sesi yang sudah ditutup.",
    path: ["status"],
  })
  .refine((s) => s.uangFisikRp === null || s.selisihRp === s.uangFisikRp - s.seharusnyaDiLaciRp, {
    error: "Selisih wajib sama dengan uang fisik dikurangi uang seharusnya.",
    path: ["selisihRp"],
  })
  .refine((s) => (s.status === "TERVERIFIKASI") === (s.diverifikasiOleh !== null), {
    error: "Pemverifikasi hanya ada pada sesi terverifikasi.",
    path: ["diverifikasiOleh"],
  })
  .refine((s) => s.status === "DIBUKA" || s.voidMenunggu === 0, {
    error: "Pengajuan void kedaluwarsa saat kasir ditutup.",
    path: ["voidMenunggu"],
  });

/** Produk paling laku menurut nilai penjualan bersih; satuan antarproduk berbeda sehingga jumlah tidak dibandingkan. */
export const skemaProdukTerlaris = z
  .object({
    kodeVarian: z.string().min(1),
    namaProduk: z.string().min(1),
    namaVarian: z.string().min(1),
    satuan: z.string().min(1),
    jumlah: z.int().min(1),
    totalRp: skemaRupiah,
  })
  .strict();

/** Pembayaran QRIS atau transfer yang belum dicocokkan dengan mutasi rekening. */
export const skemaNonTunaiMenunggu = z
  .object({
    pembayaranId: z.string().min(1),
    nomorPesanan: z.string().min(1),
    nomorSesi: z.string().min(1),
    metode: z.enum(["QRIS", "TRANSFER"]),
    nominalRp: skemaRupiah,
    dicatatPada: skemaWaktu,
    dicatatOleh: skemaOrang,
  })
  .strict();

export const BATAS_PRODUK_TERLARIS = 10;

export const skemaRingkasanHarian = z
  .object({
    jumlahSesi: z.int().min(0),
    sesiBelumDitutup: z.int().min(0),
    sesiBelumDiverifikasi: z.int().min(0),
    jumlahTransaksi: z.int().min(0),
    jumlahVoid: z.int().min(0),
    voidRp: skemaRupiah,
    voidMenunggu: z.int().min(0),
    perMetode: skemaDaftarMetode,
    penjualanBersihRp: skemaRupiah,
    /** Jumlah selisih sesi yang sudah ditutup; negatif berarti uang kurang. */
    selisihRp: skemaSelisih,
    nonTunaiMenungguRp: skemaRupiah,
  })
  .strict()
  .refine((r) => r.penjualanBersihRp === totalMetode(r.perMetode), {
    error: "Penjualan bersih wajib sama dengan jumlah per metode.",
    path: ["penjualanBersihRp"],
  });

export const skemaLaporanHarianKasir = z
  .object({
    tanggal: z.iso.date(),
    dibuatPada: skemaWaktu,
    ringkasan: skemaRingkasanHarian,
    sesi: z.array(skemaSesiLaporan),
    produkTerlaris: z.array(skemaProdukTerlaris).max(BATAS_PRODUK_TERLARIS),
    nonTunaiMenunggu: z.array(skemaNonTunaiMenunggu),
  })
  .strict()
  .refine(
    (l) => {
      const r = l.ringkasan;
      const jumlah = (f: (s: (typeof l.sesi)[number]) => number): number => l.sesi.reduce((t, s) => t + f(s), 0);
      return (
        r.jumlahSesi === l.sesi.length &&
        r.sesiBelumDitutup === l.sesi.filter((s) => s.status === "DIBUKA").length &&
        r.sesiBelumDiverifikasi === l.sesi.filter((s) => s.status === "DITUTUP").length &&
        r.jumlahTransaksi === jumlah((s) => s.jumlahTransaksi) &&
        r.jumlahVoid === jumlah((s) => s.jumlahVoid) &&
        r.voidRp === jumlah((s) => s.voidRp) &&
        r.voidMenunggu === jumlah((s) => s.voidMenunggu) &&
        r.selisihRp === jumlah((s) => s.selisihRp ?? 0) &&
        r.perMetode.every(
          (m, i) =>
            m.totalRp === jumlah((s) => s.perMetode[i].totalRp) &&
            m.jumlahTransaksi === jumlah((s) => s.perMetode[i].jumlahTransaksi),
        )
      );
    },
    { error: "Ringkasan hari wajib sama dengan jumlah rincian per sesi.", path: ["ringkasan"] },
  )
  .refine((l) => l.ringkasan.nonTunaiMenungguRp === l.nonTunaiMenunggu.reduce((t, p) => t + p.nominalRp, 0), {
    error: "Total non-tunai menunggu wajib sama dengan daftarnya.",
    path: ["ringkasan", "nonTunaiMenungguRp"],
  });

export const skemaResponsLaporanHarian = z.object({ laporan: skemaLaporanHarianKasir }).strict();

export type LaporanHarianKasir = z.infer<typeof skemaLaporanHarianKasir>;
export type SesiLaporan = z.infer<typeof skemaSesiLaporan>;
export type PenjualanMetode = z.infer<typeof skemaPenjualanMetode>;

/**
 * GET /api/v1/kasir/laporan-harian?tanggal=TTTT-BB-HH — laporan harian kasir (Owner dan Manager, KSR SETUJUI).
 * Versi spreadsheet (CSV) ada di `/api/v1/kasir/laporan-harian/ekspor` dengan kueri yang sama; isinya dibuat dari
 * respons ini sehingga angkanya tidak mungkin berbeda.
 */
export const endpointLaporanHarian = {
  id: "laporanHarianKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/laporan-harian",
  ringkasan: "Laporan harian kasir untuk Owner",
  kueri: skemaKueriLaporanHarian,
  respons: { status: 200, deskripsi: "Laporan satu hari", skema: skemaResponsLaporanHarian },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "laporan-berhasil.json", data: contohLaporanBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "laporan-kosong.json", data: contohLaporanKosong },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
    { nama: "tanggal-salah", jenis: "galat", berkas: "tanggal-salah.json", data: contohTanggalSalah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsLaporanHarian>;

export const kontrakKasirLaporan: KontrakModul = {
  modul: "kasir-laporan",
  endpoint: [endpointLaporanHarian],
};
