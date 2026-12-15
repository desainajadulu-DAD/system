import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import type { DetailPesanan, KueriDaftarPesanan, ResponsDaftarPesanan, RingkasPesanan } from "@/kontrak/pesanan/kontrak";
import type { KodeModul } from "@/modul/akses/izin";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { susunTindakan, terlambat, type JalurPekerjaan, type JalurPesanan } from "./mesin-status";

/**
 * Baca pesanan untuk staf (TASK-034; kontrak `pesanan`; PSN-03, PSN-05, PSN-09).
 *
 * - Hanya pesanan dari penawaran. Pesanan cepat kasir tetap dikelola di antrean kasir (TASK-116, keputusan N53).
 * - Angka uang (`pembayaran`, harga baris) hanya untuk peran dengan hak `BYR LIHAT` (PRD bagian 2).
 * - Dana dihitung dari pembayaran `TERVERIFIKASI` yang tidak dibalik; bukti yang belum dicocokkan tidak dihitung.
 */

export type Db = Kysely<Basisdata> | Transaction<Basisdata>;

export interface PelakuPesanan {
  id: string;
  peran: string;
}

export const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const pesananTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");

const UKURAN_HALAMAN = 30;

// ---------------------------------------------------------------------------------------------
// Hak pelaku
// ---------------------------------------------------------------------------------------------

export interface HakPelaku {
  lihatUang: boolean;
  modulKelola: Set<KodeModul>;
}

export async function bacaHak(db: Db, peran: string): Promise<HakPelaku> {
  const baris = await db
    .selectFrom("hak_akses as h")
    .innerJoin("peran as r", "r.id", "h.peran_id")
    .select(["h.modul", "h.tindakan"])
    .where("r.kode", "=", peran)
    .where("r.aktif", "=", true)
    .execute();
  return {
    lihatUang: baris.some((b) => b.modul === "BYR" && b.tindakan === "LIHAT"),
    modulKelola: new Set(baris.filter((b) => b.tindakan === "KELOLA").map((b) => b.modul as KodeModul)),
  };
}

// ---------------------------------------------------------------------------------------------
// Pembayaran
// ---------------------------------------------------------------------------------------------

export interface BarisBayar {
  id: string;
  pesanan_id: string;
  metode: "TUNAI" | "QRIS" | "TRANSFER";
  nominal_rp: string;
  status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";
  dicatat_pada: Date;
}

/** Pembayaran yang berlaku: bukan baris pembalik dan belum dibalik. */
async function bacaPembayaran(db: Db, pesananId: readonly string[]): Promise<BarisBayar[]> {
  if (pesananId.length === 0) return [];
  const { rows } = await sql<BarisBayar>`
    SELECT b.id, b.pesanan_id, b.metode, b.nominal_rp, b.status, b.dicatat_pada
    FROM pembayaran b
    WHERE b.pesanan_id = ANY(${[...pesananId]}::uuid[]) AND b.jenis = 'PEMBAYARAN'
      AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    ORDER BY b.dicatat_pada, b.id`.execute(db);
  return rows;
}

export interface RingkasDana {
  terverifikasiRp: number;
  menungguVerifikasiRp: number;
  sisaRp: number;
  dpTerverifikasi: boolean;
}

/**
 * Ringkasan dana pesanan. Sisa dan syarat DP memakai dana bersih: terverifikasi dikurangi refund yang sudah ditransfer
 * (TASK-038), sama dengan ringkasan keuangan pembayaran.
 */
export function hitungDana(bayar: readonly BarisBayar[], totalRp: number, dpSyaratRp: number, direfundRp = 0): RingkasDana {
  const jumlah = (status: BarisBayar["status"]) => bayar.filter((b) => b.status === status).reduce((t, b) => t + Number(b.nominal_rp), 0);
  const terverifikasiRp = jumlah("TERVERIFIKASI");
  const bersih = terverifikasiRp - direfundRp;
  return {
    terverifikasiRp,
    menungguVerifikasiRp: jumlah("MENUNGGU_VERIFIKASI"),
    sisaRp: Math.max(0, totalRp - bersih),
    dpTerverifikasi: bersih >= dpSyaratRp,
  };
}

/** Refund yang sudah ditransfer per pesanan (TASK-038). */
async function bacaDirefund(db: Db, pesananId: readonly string[]): Promise<Map<string, number>> {
  if (pesananId.length === 0) return new Map();
  const { rows } = await sql<{ pesanan_id: string; direfund_rp: string }>`
    SELECT pesanan_id, sum(nominal_usulan_rp) AS direfund_rp FROM refund
    WHERE pesanan_id = ANY(${[...pesananId]}::uuid[]) AND ditransfer_oleh IS NOT NULL
    GROUP BY pesanan_id`.execute(db);
  return new Map(rows.map((r) => [r.pesanan_id, Number(r.direfund_rp)]));
}

/** Dana satu pesanan, dipakai juga oleh tindakan (syarat DP dan tujuan lulus QC). */
export async function danaPesanan(db: Db, pesananId: string, totalRp: number, dpSyaratRp: number): Promise<RingkasDana> {
  const [bayar, direfund] = await Promise.all([bacaPembayaran(db, [pesananId]), bacaDirefund(db, [pesananId])]);
  return hitungDana(bayar, totalRp, dpSyaratRp, direfund.get(pesananId) ?? 0);
}

/** Jenis tampilan pembayaran menurut urutan dana yang tercatat: menutup DP, melunasi, atau termin di antaranya. */
export interface JenisBayarPesanan {
  id: string;
  jenis: "DP" | "TERMIN" | "PELUNASAN";
  nominalRp: number;
  metode: BarisBayar["metode"];
  status: BarisBayar["status"];
  dicatatPada: string;
}

export function jenisBayar(bayar: readonly BarisBayar[], totalRp: number, dpSyaratRp: number): JenisBayarPesanan[] {
  let sebelum = 0;
  return bayar.map((b) => {
    const nominal = Number(b.nominal_rp);
    const sesudah = b.status === "DITOLAK" ? sebelum : sebelum + nominal;
    const jenis = sebelum < dpSyaratRp ? "DP" : sesudah >= totalRp ? "PELUNASAN" : "TERMIN";
    sebelum = sesudah;
    return { id: b.id, jenis, nominalRp: nominal, metode: b.metode, status: b.status, dicatatPada: waktuWib(b.dicatat_pada) } as const;
  });
}

// ---------------------------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------------------------

const NAMA_JALUR: Record<JalurPekerjaan, string> = { CETAK: "Cetak", PROYEK: "Proyek" };
const angka = new Intl.NumberFormat("id-ID");

/** Penanggung jawab dengan kode perannya; `null` bila belum ditunjuk. */
function orangPj(id: string | null, nama: string | null, peran: string | null) {
  return id === null || nama === null ? null : { id, nama, peran: peran ?? "-" };
}

const subPeran = (kolom: string) =>
  sql<string | null>`(SELECT r.kode FROM peran_pengguna pp JOIN peran r ON r.id = pp.peran_id WHERE pp.pengguna_id = ${sql.ref(kolom)} ORDER BY r.kode LIMIT 1)`;

async function bacaKepala(db: Db, id: string) {
  return db
    .selectFrom("pesanan as p")
    .innerJoin("penawaran as pw", "pw.id", "p.penawaran_id")
    .innerJoin("versi_penawaran as v", "v.id", "p.versi_penawaran_id")
    .leftJoin("pengguna as pj", "pj.id", "p.penanggung_jawab_id")
    .select([
      "p.id",
      "p.nomor",
      "p.versi",
      "p.jalur",
      "p.judul",
      "p.status",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      "p.total_rp",
      "p.biaya_tambahan_rp",
      "p.diskon_rp",
      "p.dp_syarat_rp",
      "p.catatan",
      "p.penanggung_jawab_id",
      "p.dibuat_pada",
      "p.diubah_pada",
      "pw.id as penawaran_id",
      "pw.nomor as penawaran_nomor",
      "v.nomor_versi",
      "pj.nama as pj_nama",
    ])
    .select([sql<string | null>`to_char(p.tenggat, 'YYYY-MM-DD')`.as("tenggat_teks"), subPeran("p.penanggung_jawab_id").as("pj_peran")])
    .where("p.id", "=", id)
    .where("p.sumber", "=", "PENAWARAN")
    .executeTakeFirst();
}

async function bacaPekerjaan(db: Db, pesananId: readonly string[]) {
  if (pesananId.length === 0) return [];
  return db
    .selectFrom("pekerjaan as k")
    .leftJoin("pengguna as pj", "pj.id", "k.penanggung_jawab_id")
    .leftJoin("pekerjaan_desain as d", "d.pekerjaan_id", "k.id")
    .select(["k.id", "k.pesanan_id", "k.jalur", "k.status", "k.penanggung_jawab_id", "pj.nama as pj_nama", "d.status as status_desain"])
    .select(subPeran("k.penanggung_jawab_id").as("pj_peran"))
    .where("k.pesanan_id", "in", [...pesananId])
    .orderBy("k.pesanan_id")
    .orderBy("k.jalur")
    .execute();
}

function rincianItem(i: { spesifikasi: string | null; lebar_cm: number | null; tinggi_cm: number | null }): string | null {
  const bagian = [
    i.lebar_cm !== null && i.tinggi_cm !== null ? `${angka.format(i.lebar_cm)} × ${angka.format(i.tinggi_cm)} cm` : null,
    i.spesifikasi,
  ].filter((x): x is string => x !== null);
  return bagian.length === 0 ? null : bagian.join(", ");
}

/**
 * Baris `item_pesanan as i` yang berlaku: baris pesanan kasir, atau baris dari versi penawaran yang sedang dipakai
 * pesanan. Baris versi lama tetap tersimpan (tidak bisa diubah atau dihapus) setelah perubahan order (TASK-043b).
 */
export const SYARAT_ITEM_BERLAKU = sql<boolean>`(
  i.item_penawaran_id IS NULL
  OR (SELECT ip.versi_penawaran_id FROM item_penawaran ip WHERE ip.id = i.item_penawaran_id)
     = (SELECT ps.versi_penawaran_id FROM pesanan ps WHERE ps.id = i.pesanan_id)
)`;

/** Rincian pesanan untuk pelaku; galat `TIDAK_DITEMUKAN` bila tidak ada atau bukan pesanan dari penawaran. */
export async function bacaDetailPesanan(db: Db, pelaku: PelakuPesanan, id: string, sekarang = new Date()): Promise<{ pesanan: DetailPesanan }> {
  if (!POLA_UUID.test(id)) throw pesananTidakDitemukan();
  const p = await bacaKepala(db, id);
  if (p === undefined || p.pelanggan_id === null) throw pesananTidakDitemukan();
  const hak = await bacaHak(db, pelaku.peran);
  const [pekerjaan, item, riwayat, bayar, direfund] = await Promise.all([
    bacaPekerjaan(db, [p.id]),
    db
      .selectFrom("item_pesanan as i")
      .select(["i.id", "i.pekerjaan_id", "i.nama_produk", "i.spesifikasi", "i.lebar_cm", "i.tinggi_cm", "i.jumlah", "i.satuan", "i.subtotal_rp"])
      .where("i.pesanan_id", "=", p.id)
      .where(SYARAT_ITEM_BERLAKU)
      .orderBy("i.urutan")
      .execute(),
    db
      .selectFrom("riwayat_status_pesanan as r")
      .leftJoin("pekerjaan as k", "k.id", "r.pekerjaan_id")
      .leftJoin("pengguna as o", "o.id", "r.oleh")
      .select(["r.ke_status", "r.pada", "r.catatan", "r.oleh", "o.nama as oleh_nama", "k.jalur"])
      .where("r.pesanan_id", "=", p.id)
      .orderBy("r.pada")
      .orderBy(sql`r.pekerjaan_id IS NULL`)
      .orderBy("r.id")
      .execute(),
    hak.lihatUang ? bacaPembayaran(db, [p.id]) : Promise.resolve([]),
    hak.lihatUang ? bacaDirefund(db, [p.id]) : Promise.resolve(new Map<string, number>()),
  ]);
  const totalRp = Number(p.total_rp);
  const dpSyaratRp = Number(p.dp_syarat_rp ?? 0);
  const dana = hitungDana(bayar, totalRp, dpSyaratRp, direfund.get(p.id) ?? 0);
  const jalur = p.jalur;
  const status = p.status as StatusPesanan;
  const ringkasKerja = pekerjaan.map((k) => ({ id: k.id, jalur: k.jalur, status: k.status as StatusPesanan, statusDesain: k.status_desain }));
  // Syarat DP dan sisa selalu dihitung dari dana terverifikasi, juga untuk peran yang tidak melihat angka uang.
  const danaTindakan = hak.lihatUang ? dana : await danaPesanan(db, p.id, totalRp, dpSyaratRp);
  return {
    pesanan: {
      id: p.id,
      nomor: p.nomor,
      demo: false,
      versiData: p.versi,
      jalur,
      judul: p.judul ?? p.nomor,
      asal: "PENAWARAN",
      penawaran: { id: p.penawaran_id, nomor: p.penawaran_nomor, versi: p.nomor_versi },
      pelanggan: { id: p.pelanggan_id, nama: p.nama_pelanggan ?? "Pelanggan" },
      status,
      tenggat: p.tenggat_teks,
      terlambat: terlambat(p.tenggat_teks, status, tanggalWib(sekarang)),
      penanggungJawab: orangPj(p.penanggung_jawab_id, p.pj_nama, p.pj_peran),
      pekerjaan: pekerjaan.map((k) => ({
        id: k.id,
        jalur: k.jalur,
        status: k.status as StatusPesanan,
        penanggungJawab: orangPj(k.penanggung_jawab_id, k.pj_nama, k.pj_peran),
        item: item
          .filter((i) => i.pekerjaan_id === k.id)
          .map((i) => ({
            id: i.id,
            nama: i.nama_produk,
            spesifikasi: rincianItem(i),
            jumlah: `${angka.format(i.jumlah)} ${i.satuan}`,
            subtotalRp: hak.lihatUang ? Number(i.subtotal_rp) : null,
          })),
      })),
      riwayat: riwayat.map((r) => ({
        status: r.ke_status as StatusPesanan,
        jalur: jalur === "GABUNGAN" && r.jalur !== null ? r.jalur : null,
        pada: waktuWib(r.pada),
        oleh: r.oleh === null || r.oleh_nama === null ? null : { id: r.oleh, nama: r.oleh_nama },
        catatan: r.catatan,
      })),
      pembayaran: hak.lihatUang
        ? {
            totalRp,
            biayaTambahanRp: Number(p.biaya_tambahan_rp),
            diskonRp: Number(p.diskon_rp),
            ...dana,
            dpSyaratRp,
            riwayat: jenisBayar(bayar, totalRp, dpSyaratRp),
          }
        : null,
      tindakan: susunTindakan({ status, pekerjaan: ringkasKerja, modulKelola: hak.modulKelola, ...danaTindakan }),
      catatan: p.catatan,
      bolehUbahCatatan: hak.modulKelola.has("PSN"),
      dibuatPada: waktuWib(p.dibuat_pada),
      diubahPada: waktuWib(p.diubah_pada),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Daftar (PSN-09)
// ---------------------------------------------------------------------------------------------

interface Kursor {
  w: string;
  i: string;
}

function bacaKursor(teks: string | undefined): Kursor | null {
  if (teks === undefined) return null;
  try {
    const k = JSON.parse(Buffer.from(teks, "base64url").toString("utf8")) as Partial<Kursor>;
    if (typeof k.w === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}$/.test(k.w) && typeof k.i === "string" && POLA_UUID.test(k.i)) {
      return { w: k.w, i: k.i };
    }
  } catch {
    // Kursor rusak ditolak di bawah.
  }
  throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak valid. Muat ulang daftar pesanan.");
}

const tulisKursor = (k: Kursor): string => Buffer.from(JSON.stringify(k), "utf8").toString("base64url");

/** `%` dan `_` di kata cari diperlakukan sebagai huruf biasa. */
const polaCari = (kata: string): string => `%${kata.replace(/[\\%_]/g, (h) => `\\${h}`)}%`;

export async function daftarPesanan(
  db: Db,
  pelaku: PelakuPesanan,
  kueri: KueriDaftarPesanan,
  sekarang = new Date(),
): Promise<ResponsDaftarPesanan> {
  const hariIni = tanggalWib(sekarang);
  const kursor = bacaKursor(kueri.kursor);
  const pj = kueri.penanggungJawab === "SAYA" ? pelaku.id : kueri.penanggungJawab;
  if (pj !== undefined && !POLA_UUID.test(pj)) throw buatGalat("VALIDASI_GAGAL", "Penanggung jawab tidak dikenal.");
  const jalurSaring = kueri.jalur === undefined ? null : kueri.jalur === "GABUNGAN" ? ["GABUNGAN"] : [kueri.jalur, "GABUNGAN"];

  let q = db
    .selectFrom("pesanan as p")
    .leftJoin("pengguna as pj", "pj.id", "p.penanggung_jawab_id")
    .select([
      "p.id",
      "p.nomor",
      "p.jalur",
      "p.judul",
      "p.status",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      "p.total_rp",
      "p.dp_syarat_rp",
      "p.penanggung_jawab_id",
      "p.diubah_pada",
      "pj.nama as pj_nama",
    ])
    .select([
      sql<string | null>`to_char(p.tenggat, 'YYYY-MM-DD')`.as("tenggat_teks"),
      sql<string>`to_char(p.diubah_pada AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')`.as("kursor_waktu"),
      subPeran("p.penanggung_jawab_id").as("pj_peran"),
    ])
    .where("p.sumber", "=", "PENAWARAN");
  q = kueri.status === undefined ? q.where("p.status", "not in", ["SELESAI", "DIBATALKAN"]) : q.where("p.status", "=", kueri.status);
  if (jalurSaring !== null) q = q.where("p.jalur", "in", jalurSaring as JalurPesanan[]);
  if (pj !== undefined) {
    q = q.where((eb) =>
      eb.or([
        eb("p.penanggung_jawab_id", "=", pj),
        eb.exists(eb.selectFrom("pekerjaan as k").select("k.id").whereRef("k.pesanan_id", "=", "p.id").where("k.penanggung_jawab_id", "=", pj)),
      ]),
    );
  }
  if (kueri.tenggat === "HARI_INI") q = q.where(sql<boolean>`p.tenggat = ${hariIni}::date`);
  if (kueri.tenggat === "TUJUH_HARI") q = q.where(sql<boolean>`p.tenggat BETWEEN ${hariIni}::date AND ${hariIni}::date + 7`);
  if (kueri.terlambat === "ya") {
    q = q.where(sql<boolean>`p.tenggat < ${hariIni}::date`).where("p.status", "not in", ["SELESAI", "DIBATALKAN"]);
  }
  if (kueri.cari !== undefined) {
    const pola = polaCari(kueri.cari);
    q = q.where((eb) => eb.or([eb("p.nomor", "ilike", pola), eb("p.judul", "ilike", pola), eb("p.nama_pelanggan", "ilike", pola)]));
  }
  if (kursor !== null) {
    q = q.where(sql<boolean>`(p.diubah_pada, p.id) < (${kursor.w}::timestamp AT TIME ZONE 'UTC', ${kursor.i}::uuid)`);
  }
  const baris = await q.orderBy("p.diubah_pada", "desc").orderBy("p.id", "desc").limit(UKURAN_HALAMAN + 1).execute();
  const halaman = baris.slice(0, UKURAN_HALAMAN);
  const ids = halaman.map((p) => p.id);
  const hak = await bacaHak(db, pelaku.peran);
  const [pekerjaan, bayar, pilihan, direfund] = await Promise.all([
    bacaPekerjaan(db, ids),
    hak.lihatUang ? bacaPembayaran(db, ids) : Promise.resolve([]),
    pilihanPenanggungJawab(db),
    hak.lihatUang ? bacaDirefund(db, ids) : Promise.resolve(new Map<string, number>()),
  ]);
  const terakhir = halaman.at(-1);
  return {
    pesanan: halaman.map((p): RingkasPesanan => {
      const status = p.status as StatusPesanan;
      const totalRp = Number(p.total_rp);
      const dana = hitungDana(
        bayar.filter((b) => b.pesanan_id === p.id),
        totalRp,
        Number(p.dp_syarat_rp ?? 0),
        direfund.get(p.id) ?? 0,
      );
      return {
        id: p.id,
        nomor: p.nomor,
        demo: false,
        jalur: p.jalur,
        judul: p.judul ?? p.nomor,
        pelanggan: { id: p.pelanggan_id ?? p.id, nama: p.nama_pelanggan ?? "Pelanggan" },
        status,
        pekerjaan: pekerjaan.filter((k) => k.pesanan_id === p.id).map((k) => ({ jalur: k.jalur, status: k.status as StatusPesanan })),
        tenggat: p.tenggat_teks,
        terlambat: terlambat(p.tenggat_teks, status, hariIni),
        penanggungJawab: orangPj(p.penanggung_jawab_id, p.pj_nama, p.pj_peran),
        pembayaran: hak.lihatUang ? { totalRp, sisaRp: dana.sisaRp, dpTerverifikasi: dana.dpTerverifikasi } : null,
        diubahPada: waktuWib(p.diubah_pada),
      };
    }),
    kursorBerikutnya: baris.length > UKURAN_HALAMAN && terakhir !== undefined ? tulisKursor({ w: terakhir.kursor_waktu, i: terakhir.id }) : null,
    pilihanPenanggungJawab: pilihan,
  };
}

/** Staf aktif yang bisa menjadi penanggung jawab pesanan: peran internal yang ikut mengerjakan pesanan. */
const PERAN_PENANGGUNG_JAWAB = ["OWNER", "MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"];

async function pilihanPenanggungJawab(db: Db) {
  const baris = await db
    .selectFrom("pengguna as g")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "g.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select(["g.id", "g.nama", "r.kode"])
    .where("g.status", "=", "AKTIF")
    .where("r.kode", "in", PERAN_PENANGGUNG_JAWAB)
    .orderBy("g.nama")
    .orderBy("g.id")
    .execute();
  return baris.map((b) => ({ id: b.id, nama: b.nama, peran: b.kode }));
}

/** Nama jalur untuk teks riwayat dan audit. */
export const namaJalur = (jalur: JalurPekerjaan): string => NAMA_JALUR[jalur];
