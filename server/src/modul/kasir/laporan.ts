import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import {
  skemaKueriLaporanKasirHarian,
  skemaLaporanKasirHarian,
  type LaporanKasirHarian,
  type NonTunaiMenunggu,
  type PenjualanMetode,
  type ProdukTerlaris,
  type SesiLaporan,
} from "@/kontrak/laporan-kasir/kontrak";
import { punyaHak } from "@/modul/akses/izin";
import { selCsv } from "@/umum/csv";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";

/**
 * Laporan harian kasir untuk Owner (TASK-119; LAP-03, LAP-05, LAP-06).
 *
 * Semua angka dihitung dari tabel transaksi (`pesanan`, `pembayaran`, `pengajuan_void_kasir`, `item_pesanan`) dan
 * salinan tutup kasir di `sesi_kasir`; tidak ada tabel ringkasan terpisah yang bisa berbeda dari sumbernya.
 * Pembayaran yang dibalik (void disetujui) dan non-tunai yang ditolak saat verifikasi tidak dihitung sebagai penjualan.
 */

type Db = Kysely<Basisdata>;
export interface PelakuLaporan {
  id: string;
  peran: string;
}

const METODE = ["TUNAI", "QRIS", "TRANSFER"] as const;
const BATAS_TERLARIS = 5;
const SATU_HARI_MS = 24 * 60 * 60 * 1000;
const angka = (nilai: string | number | null | undefined): number => Number(nilai ?? 0);

interface BarisProduk {
  sesi_kasir_id: string;
  kode_varian: string;
  nama_produk: string;
  nama_varian: string;
  satuan: string;
  jumlah: string;
  total_rp: string;
}

/** Urutkan menurut nilai penjualan (satuan tiap produk berbeda), lalu jumlah, lalu kode agar hasil tetap. */
function urutkanTerlaris(daftar: ProdukTerlaris[]): ProdukTerlaris[] {
  return [...daftar]
    .sort((a, b) => b.totalRp - a.totalRp || b.jumlah - a.jumlah || a.kodeVarian.localeCompare(b.kodeVarian))
    .slice(0, BATAS_TERLARIS);
}

/** Gabungkan produk beberapa sesi menjadi produk terlaris hari itu. */
export function gabungTerlaris(daftar: readonly ProdukTerlaris[]): ProdukTerlaris[] {
  const peta = new Map<string, ProdukTerlaris>();
  for (const p of daftar) {
    const kunci = [p.kodeVarian, p.namaProduk, p.namaVarian, p.satuan].join("\u0000");
    const lama = peta.get(kunci);
    peta.set(kunci, lama === undefined ? { ...p } : { ...lama, jumlah: lama.jumlah + p.jumlah, totalRp: lama.totalRp + p.totalRp });
  }
  return urutkanTerlaris([...peta.values()]);
}

function jumlahkanMetode(daftar: readonly PenjualanMetode[][]): PenjualanMetode[] {
  return METODE.map((metode, i) => ({
    metode,
    jumlahTransaksi: daftar.reduce((s, m) => s + (m[i]?.jumlahTransaksi ?? 0), 0),
    totalRp: daftar.reduce((s, m) => s + (m[i]?.totalRp ?? 0), 0),
  }));
}

async function bacaSesiHari(db: Db, mulai: Date, akhir: Date) {
  return db
    .selectFrom("sesi_kasir as s")
    .innerJoin("pengguna as k", "k.id", "s.kasir_id")
    .leftJoin("pengguna as t", "t.id", "s.ditutup_oleh")
    .leftJoin("pengguna as v", "v.id", "s.diverifikasi_oleh")
    .selectAll("s")
    .select(["k.nama as nama_kasir", "t.nama as nama_penutup", "v.nama as nama_pemverifikasi"])
    .where("s.dibuka_pada", ">=", mulai)
    .where("s.dibuka_pada", "<", akhir)
    .orderBy("s.dibuka_pada")
    .orderBy("s.nomor")
    .execute();
}

/** Penjualan bersih per sesi dan metode, tunai yang dikembalikan, dan non-tunai yang masih menunggu verifikasi. */
async function bacaUang(db: Db, sesiIds: string[]) {
  const { rows } = await sql<{
    sesi_kasir_id: string;
    metode: string;
    jumlah: string;
    total_rp: string;
    menunggu_rp: string;
    dikembalikan_rp: string;
  }>`
    SELECT b.sesi_kasir_id, b.metode,
      count(*) FILTER (WHERE b.jenis = 'PEMBAYARAN' AND b.status <> 'DITOLAK' AND r.id IS NULL) AS jumlah,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.jenis = 'PEMBAYARAN' AND b.status <> 'DITOLAK' AND r.id IS NULL), 0) AS total_rp,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.jenis = 'PEMBAYARAN' AND b.metode <> 'TUNAI'
        AND b.status = 'MENUNGGU_VERIFIKASI' AND r.id IS NULL), 0) AS menunggu_rp,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.jenis = 'DIBALIK' AND b.metode = 'TUNAI'), 0) AS dikembalikan_rp
    FROM pembayaran b
    LEFT JOIN pembayaran r ON r.merujuk_id = b.id AND r.jenis = 'DIBALIK'
    WHERE b.sesi_kasir_id = ANY(${sesiIds}::uuid[])
    GROUP BY b.sesi_kasir_id, b.metode`.execute(db);
  return rows;
}

async function bacaHitungan(db: Db, sesiIds: string[]) {
  const { rows } = await sql<{ sesi_kasir_id: string; jenis: string; jumlah: string }>`
    SELECT sesi_kasir_id, 'TRANSAKSI' AS jenis, count(*) AS jumlah FROM pesanan
      WHERE sesi_kasir_id = ANY(${sesiIds}::uuid[]) GROUP BY sesi_kasir_id
    UNION ALL
    SELECT sesi_kasir_id, status AS jenis, count(*) AS jumlah FROM pengajuan_void_kasir
      WHERE sesi_kasir_id = ANY(${sesiIds}::uuid[]) GROUP BY sesi_kasir_id, status`.execute(db);
  return rows;
}

/** Barang dari pesanan yang tidak dibatalkan, memakai salinan nama dan harga saat transaksi. */
async function bacaProduk(db: Db, sesiIds: string[]) {
  const { rows } = await sql<BarisProduk>`
    SELECT p.sesi_kasir_id, i.kode_varian, i.nama_produk, i.nama_varian, i.satuan,
      sum(i.jumlah) AS jumlah, sum(i.subtotal_rp) AS total_rp
    FROM item_pesanan i
    JOIN pesanan p ON p.id = i.pesanan_id
    WHERE p.sesi_kasir_id = ANY(${sesiIds}::uuid[])
      AND NOT EXISTS (SELECT 1 FROM pengajuan_void_kasir v WHERE v.pesanan_id = p.id AND v.status = 'DISETUJUI')
    GROUP BY p.sesi_kasir_id, i.kode_varian, i.nama_produk, i.nama_varian, i.satuan`.execute(db);
  return rows;
}

async function bacaNonTunaiMenunggu(db: Db, sesiIds: string[]): Promise<NonTunaiMenunggu[]> {
  const { rows } = await sql<{
    id: string;
    nomor_pesanan: string;
    nomor_sesi: string;
    metode: "QRIS" | "TRANSFER";
    nominal_rp: string;
    pencatat_id: string;
    pencatat_nama: string;
    dicatat_pada: Date;
  }>`
    SELECT b.id, p.nomor AS nomor_pesanan, s.nomor AS nomor_sesi, b.metode, b.nominal_rp,
      u.id AS pencatat_id, u.nama AS pencatat_nama, b.dicatat_pada
    FROM pembayaran b
    JOIN pesanan p ON p.id = b.pesanan_id
    JOIN sesi_kasir s ON s.id = b.sesi_kasir_id
    JOIN pengguna u ON u.id = b.dicatat_oleh
    WHERE b.sesi_kasir_id = ANY(${sesiIds}::uuid[]) AND b.jenis = 'PEMBAYARAN' AND b.metode <> 'TUNAI'
      AND b.status = 'MENUNGGU_VERIFIKASI'
      AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    ORDER BY b.dicatat_pada, p.nomor`.execute(db);
  return rows.map((r) => ({
    pembayaranId: r.id,
    nomorPesanan: r.nomor_pesanan,
    nomorSesi: r.nomor_sesi,
    metode: r.metode,
    nominalRp: angka(r.nominal_rp),
    dicatatOleh: { id: r.pencatat_id, nama: r.pencatat_nama },
    dicatatPada: waktuWib(r.dicatat_pada),
  }));
}

type BarisSesi = Awaited<ReturnType<typeof bacaSesiHari>>[number];

function petakanSesi(
  s: BarisSesi,
  uang: Awaited<ReturnType<typeof bacaUang>>,
  hitungan: Awaited<ReturnType<typeof bacaHitungan>>,
  produk: BarisProduk[],
): SesiLaporan {
  const milik = uang.filter((u) => u.sesi_kasir_id === s.id);
  const hitung = (jenis: string): number => angka(hitungan.find((h) => h.sesi_kasir_id === s.id && h.jenis === jenis)?.jumlah);
  const perMetode = METODE.map((metode) => {
    const u = milik.find((x) => x.metode === metode);
    return { metode, jumlahTransaksi: angka(u?.jumlah), totalRp: angka(u?.total_rp) };
  });
  const penjualanBersihRp = perMetode.reduce((t, m) => t + m.totalRp, 0);
  const terlaris = produk
    .filter((p) => p.sesi_kasir_id === s.id)
    .map((p) => ({
      kodeVarian: p.kode_varian,
      namaProduk: p.nama_produk,
      namaVarian: p.nama_varian,
      satuan: p.satuan,
      jumlah: angka(p.jumlah),
      totalRp: angka(p.total_rp),
    }));
  const disetujui = hitung("DISETUJUI");
  return {
    id: s.id,
    nomor: s.nomor,
    kasir: { id: s.kasir_id, nama: s.nama_kasir },
    status: s.status,
    dibukaPada: waktuWib(s.dibuka_pada),
    saldoAwalRp: angka(s.saldo_awal_rp),
    jumlahTransaksi: hitung("TRANSAKSI"),
    jumlahDibatalkan: disetujui,
    perMetode,
    penjualanBersihRp,
    void: {
      disetujui,
      ditolak: hitung("DITOLAK"),
      menunggu: hitung("MENUNGGU"),
      kedaluwarsa: hitung("KEDALUWARSA"),
      tunaiDikembalikanRp: milik.reduce((t, u) => t + angka(u.dikembalikan_rp), 0),
    },
    nonTunaiMenungguRp: milik.reduce((t, u) => t + angka(u.menunggu_rp), 0),
    penutupan:
      s.status === "DIBUKA" || s.ditutup_oleh === null || s.ditutup_pada === null
        ? null
        : {
            seharusnyaRp: angka(s.seharusnya_rp),
            uangFisikRp: angka(s.uang_fisik_rp),
            selisihRp: angka(s.selisih_rp),
            alasanSelisih: s.alasan_selisih,
            ditutupOleh: { id: s.ditutup_oleh, nama: s.nama_penutup ?? "" },
            ditutupPada: waktuWib(s.ditutup_pada),
          },
    diverifikasiOleh: s.diverifikasi_oleh === null ? null : { id: s.diverifikasi_oleh, nama: s.nama_pemverifikasi ?? "" },
    produkTerlaris: urutkanTerlaris(terlaris),
  };
}

function hitungTotal(sesi: SesiLaporan[]): LaporanKasirHarian["total"] {
  const jumlah = (ambil: (s: SesiLaporan) => number): number => sesi.reduce((t, s) => t + ambil(s), 0);
  return {
    jumlahSesi: sesi.length,
    sesiBelumDitutup: sesi.filter((s) => s.status === "DIBUKA").length,
    sesiBelumDiverifikasi: sesi.filter((s) => s.status !== "TERVERIFIKASI").length,
    jumlahTransaksi: jumlah((s) => s.jumlahTransaksi),
    jumlahDibatalkan: jumlah((s) => s.jumlahDibatalkan),
    perMetode: jumlahkanMetode(sesi.map((s) => s.perMetode)),
    penjualanBersihRp: jumlah((s) => s.penjualanBersihRp),
    tunaiDikembalikanRp: jumlah((s) => s.void.tunaiDikembalikanRp),
    selisihRp: jumlah((s) => s.penutupan?.selisihRp ?? 0),
    nonTunaiMenungguRp: jumlah((s) => s.nonTunaiMenungguRp),
  };
}

/**
 * GET /api/v1/laporan/kasir-harian: hanya Owner dan Manager (LAP LIHAT dan KSR SETUJUI, yaitu pemverifikasi tutup kasir). Tanggal WIB; bawaan hari ini.
 * Sesi masuk ke tanggal saat kasir dibuka.
 */
export async function laporanKasirHarian(
  db: Db,
  pelaku: PelakuLaporan,
  kueriMentah: unknown,
  sekarang = new Date(),
): Promise<{ laporan: LaporanKasirHarian }> {
  const kueri = validasi(skemaKueriLaporanKasirHarian, kueriMentah);
  const [bolehLaporan, bolehKasir] = await Promise.all([
    punyaHak(db, pelaku.peran, "LAP", "LIHAT"),
    punyaHak(db, pelaku.peran, "KSR", "SETUJUI"),
  ]);
  if (!bolehLaporan || !bolehKasir) throw buatGalat("AKSES_DITOLAK", "Laporan kasir hanya untuk Owner dan Manager.");

  const tanggal = kueri.tanggal ?? tanggalWib(sekarang);
  const mulai = new Date(`${tanggal}T00:00:00+07:00`);
  if (Number.isNaN(mulai.getTime()) || tanggalWib(mulai) !== tanggal) {
    throw buatGalat("VALIDASI_GAGAL", "Tanggal tidak dikenal.");
  }
  const barisSesi = await bacaSesiHari(db, mulai, new Date(mulai.getTime() + SATU_HARI_MS));
  const ids = barisSesi.map((s) => s.id);
  const [uang, hitungan, produk, nonTunaiMenunggu] =
    ids.length === 0
      ? [[], [], [], []]
      : await Promise.all([bacaUang(db, ids), bacaHitungan(db, ids), bacaProduk(db, ids), bacaNonTunaiMenunggu(db, ids)]);
  const sesi = barisSesi.map((s) => petakanSesi(s, uang, hitungan, produk));
  const laporan = skemaLaporanKasirHarian.parse({
    tanggal,
    dibuatPada: waktuWib(sekarang),
    total: hitungTotal(sesi),
    sesi,
    produkTerlaris: gabungTerlaris(sesi.flatMap((s) => s.produkTerlaris)),
    nonTunaiMenunggu,
  });
  return { laporan };
}

const LABEL_STATUS_SESI: Record<SesiLaporan["status"], string> = {
  DIBUKA: "Masih dibuka",
  DITUTUP: "Ditutup, belum diverifikasi",
  TERVERIFIKASI: "Terverifikasi",
};

/**
 * Ekspor CSV laporan harian (LAP-06): satu baris per sesi, lalu total, produk terlaris, dan non-tunai yang menunggu.
 * Sel dijaga dari injeksi rumus spreadsheet; BOM agar Excel membaca huruf dengan benar.
 */
export function csvLaporanKasir(l: LaporanKasirHarian): string {
  const [tunai, qris, transfer] = [0, 1, 2];
  const metode = (m: PenjualanMetode[]): number[] => [m[tunai]?.totalRp ?? 0, m[qris]?.totalRp ?? 0, m[transfer]?.totalRp ?? 0];
  const baris: (string | number)[][] = [
    [`Laporan harian kasir ${l.tanggal}`],
    [],
    [
      "Nomor sesi", "Kasir", "Status", "Dibuka", "Transaksi", "Dibatalkan", "Tunai (Rp)", "QRIS (Rp)", "Transfer (Rp)",
      "Penjualan bersih (Rp)", "Tunai dikembalikan (Rp)", "Non-tunai menunggu (Rp)", "Saldo awal (Rp)",
      "Seharusnya di laci (Rp)", "Uang fisik (Rp)", "Selisih (Rp)", "Alasan selisih", "Diverifikasi oleh",
    ],
    ...l.sesi.map((s) => [
      s.nomor, s.kasir.nama, LABEL_STATUS_SESI[s.status], s.dibukaPada, s.jumlahTransaksi, s.jumlahDibatalkan,
      ...metode(s.perMetode), s.penjualanBersihRp, s.void.tunaiDikembalikanRp, s.nonTunaiMenungguRp, s.saldoAwalRp,
      s.penutupan?.seharusnyaRp ?? "", s.penutupan?.uangFisikRp ?? "", s.penutupan?.selisihRp ?? "",
      s.penutupan?.alasanSelisih ?? "", s.diverifikasiOleh?.nama ?? "",
    ]),
    [
      "Total", "", "", "", l.total.jumlahTransaksi, l.total.jumlahDibatalkan, ...metode(l.total.perMetode),
      l.total.penjualanBersihRp, l.total.tunaiDikembalikanRp, l.total.nonTunaiMenungguRp, "", "", "", l.total.selisihRp,
    ],
    [],
    ["Produk terlaris", "Varian", "Satuan", "Jumlah", "Nilai (Rp)"],
    ...l.produkTerlaris.map((p) => [p.namaProduk, p.namaVarian, p.satuan, p.jumlah, p.totalRp]),
    [],
    ["Non-tunai belum terverifikasi", "Nomor sesi", "Metode", "Nominal (Rp)", "Dicatat oleh", "Dicatat pada"],
    ...l.nonTunaiMenunggu.map((n) => [n.nomorPesanan, n.nomorSesi, n.metode, n.nominalRp, n.dicatatOleh.nama, n.dicatatPada]),
  ];
  return `﻿${baris.map((b) => b.map(selCsv).join(",")).join("\r\n")}\r\n`;
}
