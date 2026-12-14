import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaMetodeBayar, skemaRupiah } from "@/kontrak/kasir/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBerhasil from "./contoh/harian-berhasil.json";
import contohKosong from "./contoh/harian-kosong.json";
import contohPermintaan from "./contoh/harian-permintaan.json";
import contohTanggalSalah from "./contoh/harian-tanggal-salah.json";

/**
 * Kontrak laporan harian kasir untuk Owner (TASK-119; F-070; PRD LAP-03, LAP-05, LAP-06).
 *
 * Aturan yang dikunci kontrak ini:
 * - Satu laporan = semua sesi kasir yang dibuka pada tanggal WIB yang diminta.
 * - Penjualan dihitung dari pembayaran: pembayaran yang dibalik (void disetujui) dan pembayaran non-tunai yang
 *   ditolak saat verifikasi tidak dihitung. Tunai bersih sama dengan tunai di ringkasan tutup kasir, sehingga
 *   `saldo awal + tunai bersih = seharusnya di laci` (LAP-05).
 * - Total hari adalah jumlah semua sesi; skema menolak total yang tidak cocok.
 * - Produk terlaris diurutkan menurut nilai penjualan karena satuan tiap produk berbeda (lembar, pcs, meter).
 * - Hanya Owner dan Manager (hak LAP LIHAT dan KSR SETUJUI, yaitu pemverifikasi tutup kasir). Nilai uang bilangan bulat rupiah.
 */

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaTanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berbentuk TTTT-BB-HH.");
const skemaJumlah = z.int().min(0);

export const skemaStatusSesiLaporan = z.enum(["DIBUKA", "DITUTUP", "TERVERIFIKASI"]);

/** Penjualan bersih satu metode bayar: transaksi yang tidak dibatalkan dan tidak ditolak. */
export const skemaPenjualanMetode = z
  .object({ metode: skemaMetodeBayar, jumlahTransaksi: skemaJumlah, totalRp: skemaRupiah })
  .strict()
  .refine((m) => (m.jumlahTransaksi === 0) === (m.totalRp === 0), "Total metode tanpa transaksi harus nol.");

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

const skemaRingkasanVoid = z
  .object({
    disetujui: skemaJumlah,
    ditolak: skemaJumlah,
    menunggu: skemaJumlah,
    kedaluwarsa: skemaJumlah,
    /** Tunai yang dikembalikan dari laci karena void disetujui. */
    tunaiDikembalikanRp: skemaRupiah,
  })
  .strict();

const skemaPenutupan = z
  .object({
    seharusnyaRp: skemaRupiah,
    uangFisikRp: skemaRupiah,
    /** Uang fisik dikurangi seharusnya: negatif berarti kurang. */
    selisihRp: z.int(),
    alasanSelisih: z.string().min(1).nullable(),
    ditutupOleh: skemaOrang,
    ditutupPada: skemaWaktu,
  })
  .strict()
  .refine((p) => p.selisihRp === p.uangFisikRp - p.seharusnyaRp, "Selisih harus uang fisik dikurangi seharusnya.")
  .refine((p) => p.selisihRp === 0 || p.alasanSelisih !== null, "Selisih wajib beralasan.");

const DAFTAR_METODE = skemaMetodeBayar.options;

function metodeLengkap(perMetode: readonly { metode: string }[]): boolean {
  return perMetode.length === DAFTAR_METODE.length && DAFTAR_METODE.every((m, i) => perMetode[i]?.metode === m);
}

function jumlahkan<T>(daftar: readonly T[], ambil: (x: T) => number): number {
  return daftar.reduce((s, x) => s + ambil(x), 0);
}

export const skemaSesiLaporan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    kasir: skemaOrang,
    status: skemaStatusSesiLaporan,
    dibukaPada: skemaWaktu,
    saldoAwalRp: skemaRupiah,
    /** Semua pesanan sesi, termasuk yang dibatalkan. */
    jumlahTransaksi: skemaJumlah,
    jumlahDibatalkan: skemaJumlah,
    /** Urut TUNAI, QRIS, TRANSFER; selalu tiga baris. */
    perMetode: z.array(skemaPenjualanMetode),
    penjualanBersihRp: skemaRupiah,
    void: skemaRingkasanVoid,
    /** Non-tunai yang masih menunggu verifikasi mutasi rekening. */
    nonTunaiMenungguRp: skemaRupiah,
    penutupan: skemaPenutupan.nullable(),
    diverifikasiOleh: skemaOrang.nullable(),
    produkTerlaris: z.array(skemaProdukTerlaris).max(5),
  })
  .strict()
  .refine((s) => metodeLengkap(s.perMetode), "perMetode harus berurutan TUNAI, QRIS, TRANSFER.")
  .refine((s) => s.penjualanBersihRp === jumlahkan(s.perMetode, (m) => m.totalRp), "Penjualan bersih harus jumlah per metode.")
  .refine((s) => s.jumlahDibatalkan === s.void.disetujui, "Jumlah dibatalkan harus sama dengan void disetujui.")
  .refine((s) => s.jumlahDibatalkan <= s.jumlahTransaksi, "Transaksi dibatalkan tidak boleh melebihi jumlah transaksi.")
  .refine((s) => (s.status === "DIBUKA") === (s.penutupan === null), "Penutupan ada hanya untuk sesi yang sudah ditutup.")
  .refine((s) => (s.status === "TERVERIFIKASI") === (s.diverifikasiOleh !== null), "Pemverifikasi ada hanya bila terverifikasi.")
  .refine(
    (s) =>
      s.penutupan === null || s.penutupan.seharusnyaRp === s.saldoAwalRp + (s.perMetode[0]?.totalRp ?? 0),
    "Seharusnya di laci harus saldo awal ditambah tunai bersih.",
  );

export const skemaNonTunaiMenunggu = z
  .object({
    pembayaranId: z.string().min(1),
    nomorPesanan: z.string().min(1),
    nomorSesi: z.string().min(1),
    metode: z.enum(["QRIS", "TRANSFER"]),
    nominalRp: z.int().min(1),
    dicatatOleh: skemaOrang,
    dicatatPada: skemaWaktu,
  })
  .strict();

export const skemaTotalLaporan = z
  .object({
    jumlahSesi: skemaJumlah,
    sesiBelumDitutup: skemaJumlah,
    sesiBelumDiverifikasi: skemaJumlah,
    jumlahTransaksi: skemaJumlah,
    jumlahDibatalkan: skemaJumlah,
    perMetode: z.array(skemaPenjualanMetode),
    penjualanBersihRp: skemaRupiah,
    tunaiDikembalikanRp: skemaRupiah,
    /** Jumlah selisih sesi yang sudah ditutup. */
    selisihRp: z.int(),
    nonTunaiMenungguRp: skemaRupiah,
  })
  .strict();

export const skemaLaporanKasirHarian = z
  .object({
    tanggal: skemaTanggal,
    dibuatPada: skemaWaktu,
    total: skemaTotalLaporan,
    sesi: z.array(skemaSesiLaporan),
    produkTerlaris: z.array(skemaProdukTerlaris).max(5),
    nonTunaiMenunggu: z.array(skemaNonTunaiMenunggu),
  })
  .strict()
  .refine((l) => metodeLengkap(l.total.perMetode), "Total per metode harus berurutan TUNAI, QRIS, TRANSFER.")
  .refine((l) => {
    const t = l.total;
    const s = l.sesi;
    return (
      t.jumlahSesi === s.length &&
      t.sesiBelumDitutup === s.filter((x) => x.status === "DIBUKA").length &&
      t.sesiBelumDiverifikasi === s.filter((x) => x.status !== "TERVERIFIKASI").length &&
      t.jumlahTransaksi === jumlahkan(s, (x) => x.jumlahTransaksi) &&
      t.jumlahDibatalkan === jumlahkan(s, (x) => x.jumlahDibatalkan) &&
      t.penjualanBersihRp === jumlahkan(s, (x) => x.penjualanBersihRp) &&
      t.tunaiDikembalikanRp === jumlahkan(s, (x) => x.void.tunaiDikembalikanRp) &&
      t.selisihRp === jumlahkan(s, (x) => x.penutupan?.selisihRp ?? 0) &&
      t.nonTunaiMenungguRp === jumlahkan(s, (x) => x.nonTunaiMenungguRp) &&
      t.perMetode.every(
        (m, i) =>
          m.totalRp === jumlahkan(s, (x) => x.perMetode[i]?.totalRp ?? 0) &&
          m.jumlahTransaksi === jumlahkan(s, (x) => x.perMetode[i]?.jumlahTransaksi ?? 0),
      )
    );
  }, "Total hari harus sama dengan jumlah semua sesi.")
  .refine(
    (l) => jumlahkan(l.nonTunaiMenunggu, (n) => n.nominalRp) === l.total.nonTunaiMenungguRp,
    "Daftar non-tunai menunggu harus sama dengan totalnya.",
  );

export const skemaKueriLaporanKasirHarian = z.object({ tanggal: skemaTanggal.optional() }).strict();
export const skemaResponsLaporanKasirHarian = z.object({ laporan: skemaLaporanKasirHarian }).strict();

export type PenjualanMetode = z.infer<typeof skemaPenjualanMetode>;
export type ProdukTerlaris = z.infer<typeof skemaProdukTerlaris>;
export type SesiLaporan = z.infer<typeof skemaSesiLaporan>;
export type NonTunaiMenunggu = z.infer<typeof skemaNonTunaiMenunggu>;
export type LaporanKasirHarian = z.infer<typeof skemaLaporanKasirHarian>;

/** GET /api/v1/laporan/kasir-harian — laporan sesi kasir satu tanggal WIB (bawaan: hari ini). */
export const endpointLaporanKasirHarian = {
  id: "laporanKasirHarian",
  metode: "GET",
  jalur: "/api/v1/laporan/kasir-harian",
  ringkasan: "Laporan harian kasir",
  kueri: skemaKueriLaporanKasirHarian,
  respons: { status: 200, deskripsi: "Ringkasan sesi kasir, metode bayar, void, selisih, dan non-tunai menunggu", skema: skemaResponsLaporanKasirHarian },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "harian-permintaan.json", data: contohPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "harian-berhasil.json", data: contohBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "harian-kosong.json", data: contohKosong },
    { nama: "tanggal-salah", jenis: "galat", berkas: "harian-tanggal-salah.json", data: contohTanggalSalah },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsLaporanKasirHarian>;

export const kontrakLaporanKasir: KontrakModul = {
  modul: "laporan-kasir",
  endpoint: [endpointLaporanKasirHarian],
};
