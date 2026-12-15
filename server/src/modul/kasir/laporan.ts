import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  BATAS_PRODUK_TERLARIS,
  skemaKueriLaporanHarian,
  skemaLaporanHarianKasir,
  type LaporanHarianKasir,
  type PenjualanMetode,
} from "@/kontrak/kasir-laporan/kontrak";
import { skemaMetodeBayar } from "@/kontrak/kasir/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { susunCsv } from "@/umum/csv";
import { validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";

/**
 * Laporan harian kasir untuk Owner (TASK-119; F-070; keputusan N44), memenuhi kontrak `kasir-laporan`.
 *
 * - Satu hari = sesi kasir yang dibuka pada tanggal itu (WIB); sesi yang melewati tengah malam tetap milik hari ia
 *   dibuka.
 * - Penjualan bersih per metode = pembayaran yang diterima di sesi kasir (transaksi kasir dan pelunasan pesanan proyek,
 *   TASK-118) yang tidak dibalik (void disetujui) dan tidak ditolak. Uang seharusnya di laci untuk sesi yang sudah ditutup diambil dari salinan tutup kasir; kontrak memeriksa bahwa salinan
 *   itu sama dengan saldo awal ditambah tunai bersih, sehingga laporan yang tidak cocok dengan tutup kasir tidak pernah
 *   terkirim diam-diam.
 * - Hanya membaca. Hak akses (KSR SETUJUI: Owner dan Manager) diperiksa pemanggil. Ekspor CSV dicatat di jejak audit
 *   karena berisi data uang yang dibawa keluar sistem.
 */

type Db = Kysely<Basisdata>;

const URUTAN_METODE = skemaMetodeBayar.options;
const SATU_HARI_MS = 24 * 60 * 60 * 1000;

const angka = (n: string | number | bigint | null): number => Number(n ?? 0);

function rentangHari(tanggal: string): { mulai: Date; akhir: Date } {
  const mulai = new Date(`${tanggal}T00:00:00+07:00`);
  return { mulai, akhir: new Date(mulai.getTime() + SATU_HARI_MS) };
}

function metodeKosong(): PenjualanMetode[] {
  return URUTAN_METODE.map((metode) => ({ metode, jumlahTransaksi: 0, totalRp: 0 }));
}

async function bacaSesiHari(db: Db, tanggal: string) {
  const { mulai, akhir } = rentangHari(tanggal);
  return db
    .selectFrom("sesi_kasir as s")
    .innerJoin("pengguna as k", "k.id", "s.kasir_id")
    .leftJoin("pengguna as v", "v.id", "s.diverifikasi_oleh")
    .select([
      "s.id",
      "s.nomor",
      "s.status",
      "s.kasir_id",
      "k.nama as nama_kasir",
      "s.dibuka_pada",
      "s.ditutup_pada",
      "s.diverifikasi_oleh",
      "v.nama as nama_pemverifikasi",
      "s.saldo_awal_rp",
      "s.uang_fisik_rp",
      "s.seharusnya_rp",
      "s.selisih_rp",
      "s.alasan_selisih",
    ])
    .where("s.dibuka_pada", ">=", mulai)
    .where("s.dibuka_pada", "<", akhir)
    .orderBy("s.dibuka_pada")
    .orderBy("s.nomor")
    .execute();
}

/** Penjualan bersih per sesi dan metode: pembayaran yang tidak dibalik dan tidak ditolak. */
async function bacaPenjualan(db: Db, sesiId: readonly string[]) {
  const { rows } = await sql<{ sesi_kasir_id: string; metode: string; jumlah: string; total_rp: string }>`
    SELECT b.sesi_kasir_id, b.metode, count(*) AS jumlah, sum(b.nominal_rp) AS total_rp
    FROM pembayaran b
    WHERE b.sesi_kasir_id = ANY(${sesiId}::uuid[]) AND b.jenis = 'PEMBAYARAN' AND b.status <> 'DITOLAK'
      AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    GROUP BY b.sesi_kasir_id, b.metode`.execute(db);
  return rows;
}

/**
 * Jumlah transaksi (pembayaran yang diterima di sesi, termasuk pelunasan pesanan proyek), void disetujui (dan nilai
 * pembaliknya), serta void yang masih menunggu per sesi.
 */
async function bacaHitunganSesi(db: Db, sesiId: readonly string[]) {
  const { rows } = await sql<{ id: string; transaksi: string; void_disetujui: string; void_menunggu: string; void_rp: string }>`
    SELECT s.id,
      (SELECT count(*) FROM pembayaran b WHERE b.sesi_kasir_id = s.id AND b.jenis = 'PEMBAYARAN') AS transaksi,
      (SELECT count(*) FROM pengajuan_void_kasir v WHERE v.sesi_kasir_id = s.id AND v.status = 'DISETUJUI') AS void_disetujui,
      (SELECT count(*) FROM pengajuan_void_kasir v WHERE v.sesi_kasir_id = s.id AND v.status = 'MENUNGGU') AS void_menunggu,
      (SELECT COALESCE(sum(r.nominal_rp), 0) FROM pembayaran r JOIN pesanan p ON p.id = r.pesanan_id
        WHERE p.sesi_kasir_id = s.id AND r.jenis = 'DIBALIK') AS void_rp
    FROM sesi_kasir s WHERE s.id = ANY(${sesiId}::uuid[])`.execute(db);
  return new Map(rows.map((r) => [r.id, r]));
}

async function bacaProdukTerlaris(db: Db, sesiId: readonly string[]) {
  const { rows } = await sql<{
    kode_varian: string;
    nama_produk: string;
    nama_varian: string;
    satuan: string;
    jumlah: string;
    total_rp: string;
  }>`
    SELECT i.kode_varian, i.nama_produk, i.nama_varian, i.satuan, sum(i.jumlah) AS jumlah, sum(i.subtotal_rp) AS total_rp
    FROM item_pesanan i JOIN pesanan p ON p.id = i.pesanan_id
    WHERE p.sesi_kasir_id = ANY(${sesiId}::uuid[]) AND p.status <> 'DIBATALKAN'
    GROUP BY i.kode_varian, i.nama_produk, i.nama_varian, i.satuan
    ORDER BY total_rp DESC, jumlah DESC, i.kode_varian
    LIMIT ${BATAS_PRODUK_TERLARIS}`.execute(db);
  return rows.map((r) => ({
    kodeVarian: r.kode_varian,
    namaProduk: r.nama_produk,
    namaVarian: r.nama_varian,
    satuan: r.satuan,
    jumlah: angka(r.jumlah),
    totalRp: angka(r.total_rp),
  }));
}

async function bacaNonTunaiMenunggu(db: Db, sesiId: readonly string[]) {
  const { rows } = await sql<{
    id: string;
    nomor_pesanan: string;
    nomor_sesi: string;
    metode: "QRIS" | "TRANSFER";
    nominal_rp: string;
    dicatat_pada: Date;
    dicatat_oleh: string;
    nama_pencatat: string;
  }>`
    SELECT b.id, p.nomor AS nomor_pesanan, s.nomor AS nomor_sesi, b.metode, b.nominal_rp, b.dicatat_pada, b.dicatat_oleh,
      u.nama AS nama_pencatat
    FROM pembayaran b
    JOIN pesanan p ON p.id = b.pesanan_id
    JOIN sesi_kasir s ON s.id = b.sesi_kasir_id
    JOIN pengguna u ON u.id = b.dicatat_oleh
    WHERE b.sesi_kasir_id = ANY(${sesiId}::uuid[]) AND b.metode <> 'TUNAI' AND b.jenis = 'PEMBAYARAN'
      AND b.status = 'MENUNGGU_VERIFIKASI'
      AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    ORDER BY b.dicatat_pada, p.nomor`.execute(db);
  return rows.map((r) => ({
    pembayaranId: r.id,
    nomorPesanan: r.nomor_pesanan,
    nomorSesi: r.nomor_sesi,
    metode: r.metode,
    nominalRp: angka(r.nominal_rp),
    dicatatPada: waktuWib(r.dicatat_pada),
    dicatatOleh: { id: r.dicatat_oleh, nama: r.nama_pencatat },
  }));
}

function jumlahkanMetode(daftar: readonly PenjualanMetode[][]): PenjualanMetode[] {
  return URUTAN_METODE.map((metode, i) => ({
    metode,
    jumlahTransaksi: daftar.reduce((t, d) => t + d[i].jumlahTransaksi, 0),
    totalRp: daftar.reduce((t, d) => t + d[i].totalRp, 0),
  }));
}

/** Susun laporan satu hari. `kueri` mentah dari URL diperiksa skema kontrak. */
export async function laporanHarianKasir(
  db: Db,
  kueri: unknown,
  sekarang = new Date(),
): Promise<{ laporan: LaporanHarianKasir }> {
  const { tanggal } = validasi(skemaKueriLaporanHarian, kueri);
  const daftarSesi = await bacaSesiHari(db, tanggal);
  const id = daftarSesi.map((s) => s.id);
  const [penjualan, hitungan, produkTerlaris, nonTunaiMenunggu] =
    id.length === 0
      ? [[], new Map<string, never>(), [], []]
      : await Promise.all([bacaPenjualan(db, id), bacaHitunganSesi(db, id), bacaProdukTerlaris(db, id), bacaNonTunaiMenunggu(db, id)]);

  const sesi = daftarSesi.map((s) => {
    const perMetode = metodeKosong();
    for (const p of penjualan.filter((p) => p.sesi_kasir_id === s.id)) {
      const m = perMetode[URUTAN_METODE.indexOf(p.metode as PenjualanMetode["metode"])];
      m.jumlahTransaksi = angka(p.jumlah);
      m.totalRp = angka(p.total_rp);
    }
    const h = hitungan.get(s.id);
    const saldoAwalRp = angka(s.saldo_awal_rp);
    return {
      id: s.id,
      nomor: s.nomor,
      status: s.status,
      kasir: { id: s.kasir_id, nama: s.nama_kasir },
      dibukaPada: waktuWib(s.dibuka_pada),
      ditutupPada: s.ditutup_pada === null ? null : waktuWib(s.ditutup_pada),
      diverifikasiOleh:
        s.diverifikasi_oleh === null ? null : { id: s.diverifikasi_oleh, nama: s.nama_pemverifikasi ?? "" },
      saldoAwalRp,
      jumlahTransaksi: angka(h?.transaksi ?? 0),
      jumlahVoid: angka(h?.void_disetujui ?? 0),
      voidRp: angka(h?.void_rp ?? 0),
      voidMenunggu: angka(h?.void_menunggu ?? 0),
      perMetode,
      penjualanBersihRp: perMetode.reduce((t, m) => t + m.totalRp, 0),
      // Sesi tertutup: salinan saat tutup kasir (kontrak memeriksa kecocokannya dengan tunai bersih).
      seharusnyaDiLaciRp: s.seharusnya_rp === null ? saldoAwalRp + perMetode[0].totalRp : angka(s.seharusnya_rp),
      uangFisikRp: s.uang_fisik_rp === null ? null : angka(s.uang_fisik_rp),
      selisihRp: s.selisih_rp === null ? null : angka(s.selisih_rp),
      alasanSelisih: s.alasan_selisih,
    };
  });

  const jumlah = (f: (s: (typeof sesi)[number]) => number): number => sesi.reduce((t, s) => t + f(s), 0);
  const perMetode = jumlahkanMetode(sesi.map((s) => s.perMetode));
  return {
    laporan: skemaLaporanHarianKasir.parse({
      tanggal,
      dibuatPada: waktuWib(sekarang),
      ringkasan: {
        jumlahSesi: sesi.length,
        sesiBelumDitutup: sesi.filter((s) => s.status === "DIBUKA").length,
        sesiBelumDiverifikasi: sesi.filter((s) => s.status === "DITUTUP").length,
        jumlahTransaksi: jumlah((s) => s.jumlahTransaksi),
        jumlahVoid: jumlah((s) => s.jumlahVoid),
        voidRp: jumlah((s) => s.voidRp),
        voidMenunggu: jumlah((s) => s.voidMenunggu),
        perMetode,
        penjualanBersihRp: perMetode.reduce((t, m) => t + m.totalRp, 0),
        selisihRp: jumlah((s) => s.selisihRp ?? 0),
        nonTunaiMenungguRp: nonTunaiMenunggu.reduce((t, p) => t + p.nominalRp, 0),
      },
      sesi,
      produkTerlaris,
      nonTunaiMenunggu,
    }),
  };
}

const LABEL_STATUS_SESI: Record<LaporanHarianKasir["sesi"][number]["status"], string> = {
  DIBUKA: "Masih dibuka",
  DITUTUP: "Ditutup, belum diverifikasi",
  TERVERIFIKASI: "Terverifikasi",
};

/** Laporan dalam bentuk CSV untuk spreadsheet. Angka rupiah bulat tanpa pemisah ribuan agar bisa dijumlah. */
export function csvLaporanHarian(l: LaporanHarianKasir): string {
  const r = l.ringkasan;
  const kosong: string[] = [];
  return susunCsv([
    ["Laporan harian kasir", l.tanggal],
    ["Dibuat pada", l.dibuatPada],
    kosong,
    ["RINGKASAN"],
    ["Jumlah sesi", r.jumlahSesi],
    ["Sesi masih dibuka", r.sesiBelumDitutup],
    ["Sesi belum diverifikasi", r.sesiBelumDiverifikasi],
    ["Jumlah transaksi", r.jumlahTransaksi],
    ["Void disetujui", r.jumlahVoid],
    ["Nilai void (Rp)", r.voidRp],
    ["Void menunggu keputusan", r.voidMenunggu],
    ...r.perMetode.map((m) => [`Penjualan ${m.metode} (Rp)`, m.totalRp]),
    ["Penjualan bersih (Rp)", r.penjualanBersihRp],
    ["Selisih tutup kasir (Rp)", r.selisihRp],
    ["Non-tunai belum terverifikasi (Rp)", r.nonTunaiMenungguRp],
    kosong,
    ["PER SESI"],
    [
      "Nomor sesi",
      "Kasir",
      "Status",
      "Dibuka",
      "Ditutup",
      "Saldo awal (Rp)",
      "Transaksi",
      "Void",
      "Nilai void (Rp)",
      ...URUTAN_METODE.map((m) => `${m} (Rp)`),
      "Penjualan bersih (Rp)",
      "Seharusnya di laci (Rp)",
      "Uang fisik (Rp)",
      "Selisih (Rp)",
      "Alasan selisih",
      "Diverifikasi oleh",
    ],
    ...l.sesi.map((s) => [
      s.nomor,
      s.kasir.nama,
      LABEL_STATUS_SESI[s.status],
      s.dibukaPada,
      s.ditutupPada,
      s.saldoAwalRp,
      s.jumlahTransaksi,
      s.jumlahVoid,
      s.voidRp,
      ...s.perMetode.map((m) => m.totalRp),
      s.penjualanBersihRp,
      s.seharusnyaDiLaciRp,
      s.uangFisikRp,
      s.selisihRp,
      s.alasanSelisih,
      s.diverifikasiOleh?.nama ?? null,
    ]),
    kosong,
    ["PRODUK TERLARIS (menurut nilai penjualan)"],
    ["Kode", "Produk", "Varian", "Jumlah", "Satuan", "Total (Rp)"],
    ...l.produkTerlaris.map((p) => [p.kodeVarian, p.namaProduk, p.namaVarian, p.jumlah, p.satuan, p.totalRp]),
    kosong,
    ["NON-TUNAI BELUM TERVERIFIKASI"],
    ["Nomor pesanan", "Sesi", "Metode", "Nominal (Rp)", "Dicatat pada", "Dicatat oleh"],
    ...l.nonTunaiMenunggu.map((p) => [p.nomorPesanan, p.nomorSesi, p.metode, p.nominalRp, p.dicatatPada, p.dicatatOleh.nama]),
  ]);
}

/** Ekspor CSV laporan harian; dicatat di jejak audit karena data uang dibawa keluar sistem. */
export async function eksporLaporanHarianKasir(
  db: Db,
  pelaku: { id: string },
  kueri: unknown,
  opsi: { perangkat?: string | null; sekarang?: Date } = {},
): Promise<{ tanggal: string; csv: string }> {
  const { laporan } = await laporanHarianKasir(db, kueri, opsi.sekarang);
  await denganTransaksi(db, (trx) =>
    catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "LAPORAN_KASIR_DIEKSPOR",
      jenisObjek: "LAPORAN_KASIR",
      dataSesudah: { tanggal: laporan.tanggal, jumlahSesi: laporan.ringkasan.jumlahSesi },
      perangkat: opsi.perangkat ?? null,
    }),
  );
  return { tanggal: laporan.tanggal, csv: csvLaporanHarian(laporan) };
}
