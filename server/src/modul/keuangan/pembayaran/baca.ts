import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import {
  DAFTAR_METODE_BAYAR,
  skemaDetailPembayaran,
  skemaKeuanganPesanan,
  type DetailPembayaran,
  type KeuanganPesanan,
  type KodeTindakanPembayaran,
  type RingkasPembayaran,
} from "@/kontrak/pembayaran/kontrak";
import { jenisBayar } from "@/modul/pesanan/baca";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { bacaRefundPesanan, hitungBatasRefund } from "@/modul/keuangan/koreksi/refund-dana";
import { hitungSaldoPesanan } from "./aturan";
import { bacaRekeningTujuan, pesanBelumDiatur, type RekeningTujuan } from "./rekening";

/**
 * Baca pembayaran dan keuangan pesanan (TASK-036; BYR-04, BYR-11; kontrak `pembayaran` TASK-041; keputusan N59).
 *
 * - Ringkasan dana dihitung server dengan `hitungSaldoPesanan` (BYR-11). Pembayaran kasir yang di-void sebelum
 *   diverifikasi tidak ditampilkan; pembayaran terverifikasi yang dibalik tetap tampil dengan tanda `dibalik`.
 * - Tindakan verifikasi dan tolak hanya boleh untuk peran ber-hak `BYR SETUJUI` yang bukan pencatatnya; pembayaran
 *   yang dicatat Manager hanya diverifikasi Owner (BYR-05). Endpoint-nya di `verifikasi.ts` (TASK-037); pembalik di
 *   `koreksi/pembalik.ts` (TASK-038). Tunai kasir diverifikasi lewat tutup kasir, bukan satu per satu.
 * - Bukti foto belum tersimpan di server (TASK-050) sehingga daftarnya kosong. Refund dibaca dari `koreksi/refund-baca.ts`.
 */

type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;

export const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const pesananTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
export const pembayaranTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Pembayaran tidak ditemukan.");

const PELANGGAN_UMUM = "Pelanggan umum";
export const PESAN_TUNAI_LEWAT_TUTUP_KASIR = "Tunai diverifikasi bersama tutup kasir, bukan satu per satu.";
/** Penerima dana untuk pembayaran non-tunai yang diterima di kasir (tidak membawa salinan rekening). */
const REKENING_KASIR = { id: "KASIR", label: "Diterima di kasir" } as const;

export interface PelakuBayar {
  id: string;
  peran: string;
}

export interface HakBayar {
  lihat: boolean;
  kelola: boolean;
  setujui: boolean;
}

/** Hak modul `BYR` untuk peran pelaku (matriks hak migrasi 0005). */
export async function bacaHakBayar(db: DbAtauTrx, peran: string): Promise<HakBayar> {
  const baris = await db
    .selectFrom("hak_akses as h")
    .innerJoin("peran as r", "r.id", "h.peran_id")
    .select("h.tindakan")
    .where("r.kode", "=", peran)
    .where("r.aktif", "=", true)
    .where("h.modul", "=", "BYR")
    .execute();
  const ada = (t: string) => baris.some((b) => b.tindakan === t);
  return {
    lihat: ada("LIHAT"),
    kelola: ada("KELOLA"),
    setujui: ada("SETUJUI"),
  };
}

// ---------------------------------------------------------------------------------------------
// Pesanan
// ---------------------------------------------------------------------------------------------

export interface PesananBayar {
  id: string;
  nomor: string;
  judul: string | null;
  status: string;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  total_rp: string;
  dp_syarat_rp: string | null;
}

export async function bacaPesananBayar(db: DbAtauTrx, pesananId: string): Promise<PesananBayar> {
  if (!POLA_UUID.test(pesananId)) throw pesananTidakDitemukan();
  const p = await db
    .selectFrom("pesanan")
    .select(["id", "nomor", "judul", "status", "pelanggan_id", "nama_pelanggan", "total_rp", "dp_syarat_rp"])
    .where("id", "=", pesananId)
    .executeTakeFirst();
  if (p === undefined) throw pesananTidakDitemukan();
  return p;
}

export function ringkasPesanan(p: PesananBayar): DetailPembayaran["pesanan"] {
  return {
    id: p.id,
    nomor: p.nomor,
    judul: p.judul ?? p.nomor,
    pelanggan: {
      id: p.pelanggan_id ?? p.id,
      nama: p.nama_pelanggan ?? PELANGGAN_UMUM,
    },
    status: p.status as DetailPembayaran["pesanan"]["status"],
  };
}

// ---------------------------------------------------------------------------------------------
// Baris pembayaran
// ---------------------------------------------------------------------------------------------

export interface BarisPembayaran {
  id: string;
  pesanan_id: string;
  sesi_kasir_id: string | null;
  metode: "TUNAI" | "QRIS" | "TRANSFER";
  nominal_rp: string;
  status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";
  tanggal_bayar: string | null;
  rekening_tujuan_kode: string | null;
  rekening_tujuan_label: string | null;
  nama_pengirim: string | null;
  catatan: string | null;
  dicatat_oleh: string;
  pencatat_nama: string;
  pencatat_peran: string | null;
  dicatat_pada: Date;
  diverifikasi_oleh: string | null;
  pemverifikasi_nama: string | null;
  diverifikasi_pada: Date | null;
  versi: number;
  sumber_verifikasi: "MUTASI_REKENING" | "TUTUP_KASIR" | null;
  alasan_tolak: string | null;
  nomor_kuitansi: string | null;
  pembalik_id: string | null;
  pembalik_oleh: string | null;
  pembalik_nama: string | null;
  pembalik_pada: Date | null;
  pembalik_alasan: string | null;
}

/**
 * Pembayaran pesanan (bukan baris pembalik), urut waktu catat. Yang dibalik sebelum diverifikasi (void kasir)
 * dibuang karena dananya tidak pernah diakui.
 */
export async function bacaBarisPembayaran(
  db: DbAtauTrx,
  where: { pesananId?: string; id?: string; pesananIds?: readonly string[] },
): Promise<BarisPembayaran[]> {
  const { rows } = await sql<BarisPembayaran>`
    SELECT b.id, b.pesanan_id, b.sesi_kasir_id, b.metode, b.nominal_rp, b.status,
      to_char(b.tanggal_bayar, 'YYYY-MM-DD') AS tanggal_bayar, b.rekening_tujuan_kode, b.rekening_tujuan_label,
      b.nama_pengirim, b.catatan, b.dicatat_oleh, c.nama AS pencatat_nama,
      (SELECT r.kode FROM peran_pengguna pp JOIN peran r ON r.id = pp.peran_id WHERE pp.pengguna_id = b.dicatat_oleh LIMIT 1) AS pencatat_peran,
      b.dicatat_pada, b.diverifikasi_oleh, v.nama AS pemverifikasi_nama, b.diverifikasi_pada, b.versi,
      b.sumber_verifikasi, b.alasan_tolak, b.nomor_kuitansi,
      k.id AS pembalik_id, k.dicatat_oleh AS pembalik_oleh, kp.nama AS pembalik_nama, k.dicatat_pada AS pembalik_pada, k.alasan_pembalik AS pembalik_alasan
    FROM pembayaran b
    JOIN pengguna c ON c.id = b.dicatat_oleh
    LEFT JOIN pengguna v ON v.id = b.diverifikasi_oleh
    LEFT JOIN pembayaran k ON k.merujuk_id = b.id AND k.jenis = 'DIBALIK'
    LEFT JOIN pengguna kp ON kp.id = k.dicatat_oleh
    WHERE b.jenis = 'PEMBAYARAN'
      AND (k.id IS NULL OR b.status = 'TERVERIFIKASI')
      ${where.pesananId === undefined ? sql`` : sql`AND b.pesanan_id = ${where.pesananId}`}
      ${where.id === undefined ? sql`` : sql`AND b.id = ${where.id}`}
      ${where.pesananIds === undefined ? sql`` : sql`AND b.pesanan_id = ANY(${[...where.pesananIds]}::uuid[])`}
    ORDER BY b.dicatat_pada, b.id`.execute(db);
  return rows;
}

export function jenisPerPembayaran(baris: readonly BarisPembayaran[], p: PesananBayar): Map<string, "DP" | "TERMIN" | "PELUNASAN"> {
  const berlaku = baris.filter((b) => b.pembalik_id === null);
  const jenis = jenisBayar(
    berlaku.map((b) => ({
      id: b.id,
      pesanan_id: b.pesanan_id,
      metode: b.metode,
      nominal_rp: b.nominal_rp,
      status: b.status,
      dicatat_pada: b.dicatat_pada,
    })),
    Number(p.total_rp),
    Number(p.dp_syarat_rp ?? 0),
  );
  const peta = new Map(jenis.map((j) => [j.id, j.jenis]));
  // Pembayaran yang dibalik tidak ikut urutan; tampil sebagai termin.
  for (const b of baris) if (!peta.has(b.id)) peta.set(b.id, "TERMIN");
  return peta;
}

/** Alasan pelaku belum boleh memverifikasi pembayaran yang menunggu; `null` bila boleh (BYR-05, R07). */
function alasanTidakBolehVerifikasi(b: BarisPembayaran, pelaku: PelakuBayar, hak: HakBayar): string | null {
  if (!hak.setujui) return "Verifikasi pembayaran hanya untuk Owner atau Manager.";
  if (b.metode === "TUNAI") return PESAN_TUNAI_LEWAT_TUTUP_KASIR;
  if (b.dicatat_oleh === pelaku.id) return "Anda yang mencatat pembayaran ini. Verifikasi harus dilakukan orang lain.";
  if (b.pencatat_peran === "MANAGER" && pelaku.peran !== "OWNER") return "Pembayaran yang dicatat Manager hanya bisa diverifikasi Owner.";
  return null;
}

function tindakan(b: BarisPembayaran, pelaku: PelakuBayar, hak: HakBayar): DetailPembayaran["tindakan"] {
  const item = (kode: KodeTindakanPembayaran, label: string, alasan: string | null) => ({
    kode,
    label,
    butuhAlasan: kode !== "VERIFIKASI",
    boleh: alasan === null,
    alasanTidakBoleh: alasan,
  });
  if (b.status === "MENUNGGU_VERIFIKASI") {
    const alasan = alasanTidakBolehVerifikasi(b, pelaku, hak);
    return [item("VERIFIKASI", "Verifikasi", alasan), item("TOLAK", "Tolak", alasan)];
  }
  if (b.status === "TERVERIFIKASI" && b.pembalik_id === null) {
    return [item("BALIK", "Balik pembayaran", hak.setujui ? null : "Pembalik pembayaran hanya untuk Owner atau Manager.")];
  }
  return [];
}

const tanggalBayar = (b: BarisPembayaran) => b.tanggal_bayar ?? tanggalWib(b.dicatat_pada);

function rekeningTujuan(b: BarisPembayaran): DetailPembayaran["rekeningTujuan"] {
  if (b.metode === "TUNAI") return null;
  if (b.rekening_tujuan_kode === null || b.rekening_tujuan_label === null) return REKENING_KASIR;
  return { id: b.rekening_tujuan_kode, label: b.rekening_tujuan_label };
}

function detail(
  b: BarisPembayaran,
  p: PesananBayar,
  jenis: "DP" | "TERMIN" | "PELUNASAN",
  pelaku: PelakuBayar,
  hak: HakBayar,
): DetailPembayaran {
  const pemverifikasi =
    b.status !== "MENUNGGU_VERIFIKASI" && b.diverifikasi_oleh !== null && b.diverifikasi_pada !== null
      ? { id: b.diverifikasi_oleh, pada: b.diverifikasi_pada }
      : null;
  const pembalik =
    b.status === "TERVERIFIKASI" && b.pembalik_id !== null && b.pembalik_pada !== null
      ? { id: b.pembalik_id, pada: b.pembalik_pada }
      : null;
  return skemaDetailPembayaran.parse({
    id: b.id,
    demo: false,
    versiData: b.versi,
    pesanan: ringkasPesanan(p),
    jenis,
    metode: b.metode,
    nominalRp: Number(b.nominal_rp),
    tanggalBayar: tanggalBayar(b),
    rekeningTujuan: rekeningTujuan(b),
    namaPengirim: b.nama_pengirim,
    catatan: b.catatan,
    bukti: [],
    status: b.status,
    dicatatOleh: { id: b.dicatat_oleh, nama: b.pencatat_nama },
    dicatatPada: waktuWib(b.dicatat_pada),
    verifikasi: pemverifikasi
      ? {
          oleh: { id: pemverifikasi.id, nama: b.pemverifikasi_nama ?? "-" },
          pada: waktuWib(pemverifikasi.pada),
          // Sumber dan alasan disimpan sejak TASK-037 (migrasi 0034 mengisi data lama); cadangan hanya untuk baris
          // yang diubah langsung di basis data tanpa lewat server.
          sumber: b.status === "TERVERIFIKASI" ? (b.sumber_verifikasi ?? (b.sesi_kasir_id === null ? "MUTASI_REKENING" : "TUTUP_KASIR")) : null,
          alasanTolak: b.status === "DITOLAK" ? (b.alasan_tolak ?? "Alasan penolakan tidak tercatat.") : null,
        }
      : null,
    // Alasan pembalik tersimpan sejak TASK-038; pembalik void kasir menyimpan alasannya di pengajuan void.
    pembalik: pembalik
      ? {
          id: pembalik.id,
          alasan: b.pembalik_alasan ?? "Dibalik lewat koreksi kasir.",
          oleh: { id: b.pembalik_oleh ?? "-", nama: b.pembalik_nama ?? "-" },
          pada: waktuWib(pembalik.pada),
        }
      : null,
    tindakan: tindakan(b, pelaku, hak),
  });
}

export function ringkas(
  b: BarisPembayaran,
  p: PesananBayar,
  jenis: "DP" | "TERMIN" | "PELUNASAN",
  pelaku: PelakuBayar,
  hak: HakBayar,
): RingkasPembayaran {
  const alasan = b.status === "MENUNGGU_VERIFIKASI" ? alasanTidakBolehVerifikasi(b, pelaku, hak) : null;
  const boleh = b.status === "MENUNGGU_VERIFIKASI" && alasan === null;
  return {
    id: b.id,
    demo: false,
    pesanan: ringkasPesanan(p),
    jenis,
    metode: b.metode,
    nominalRp: Number(b.nominal_rp),
    tanggalBayar: tanggalBayar(b),
    status: b.status,
    dibalik: b.status === "TERVERIFIKASI" && b.pembalik_id !== null,
    jumlahBukti: 0,
    dicatatOleh: { id: b.dicatat_oleh, nama: b.pencatat_nama },
    dicatatPada: waktuWib(b.dicatat_pada),
    bolehVerifikasi: boleh,
    alasanTidakBolehVerifikasi: b.status === "MENUNGGU_VERIFIKASI" ? alasan : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Endpoint baca
// ---------------------------------------------------------------------------------------------

/** GET /api/v1/pembayaran/{id}. */
export async function bacaDetailPembayaran(db: DbAtauTrx, pelaku: PelakuBayar, id: string): Promise<{ pembayaran: DetailPembayaran }> {
  if (!POLA_UUID.test(id)) throw pembayaranTidakDitemukan();
  const b = (await bacaBarisPembayaran(db, { id })).at(0);
  if (b === undefined) throw pembayaranTidakDitemukan();
  const [p, semua, hak] = await Promise.all([
    bacaPesananBayar(db, b.pesanan_id),
    bacaBarisPembayaran(db, { pesananId: b.pesanan_id }),
    bacaHakBayar(db, pelaku.peran),
  ]);
  const jenis = jenisPerPembayaran(semua, p).get(b.id) ?? "TERMIN";
  return { pembayaran: detail(b, p, jenis, pelaku, hak) };
}

function metodeTersedia(rekening: readonly RekeningTujuan[]): KeuanganPesanan["metode"] {
  return DAFTAR_METODE_BAYAR.map((kode) => {
    if (kode === "TUNAI")
      return {
        kode,
        tersedia: false,
        alasanTidakTersedia: "Pembayaran tunai diterima di kasir.",
      };
    const ada = rekening.some((r) => r.metode === kode);
    return {
      kode,
      tersedia: ada,
      alasanTidakTersedia: ada ? null : pesanBelumDiatur(kode),
    };
  });
}

/** Alasan pesanan tidak bisa dicatat pembayarannya oleh pelaku; `null` bila boleh. */
export function alasanTidakBolehCatat(p: { status: string }, hak: HakBayar, rekening: readonly RekeningTujuan[]): string | null {
  if (!hak.kelola) return "Peran Anda tidak boleh mencatat pembayaran.";
  if (p.status === "DIBATALKAN") return "Pesanan ini sudah dibatalkan, jadi tidak bisa menerima pembayaran.";
  if (rekening.length === 0) return "Rekening dan QRIS resmi belum diatur Owner. Pembayaran transfer dan QRIS belum bisa dicatat.";
  return null;
}

/** Alasan pelaku belum boleh mengajukan refund; `null` bila boleh (BYR-10, N62). */
function alasanTidakBolehRefund(hak: HakBayar, pelaku: PelakuBayar, alasanDana: string | null): string | null {
  if (!hak.kelola) return "Peran Anda tidak boleh mengajukan refund.";
  if (pelaku.peran === "OWNER") return "Refund diajukan Admin atau Manager, lalu Owner memutuskan nominalnya.";
  return alasanDana;
}

/** GET /api/v1/pesanan/{id}/pembayaran. */
export async function bacaKeuanganPesanan(db: DbAtauTrx, pelaku: PelakuBayar, pesananId: string): Promise<{ keuangan: KeuanganPesanan }> {
  const p = await bacaPesananBayar(db, pesananId);
  const [baris, hak, rekening, refund] = await Promise.all([
    bacaBarisPembayaran(db, { pesananId }),
    bacaHakBayar(db, pelaku.peran),
    bacaRekeningTujuan(db),
    bacaRefundPesanan(db, pesananId),
  ]);
  const jenis = jenisPerPembayaran(baris, p);
  const saldo = hitungSaldoPesanan(
    Number(p.total_rp),
    Number(p.dp_syarat_rp ?? 0),
    baris.map((b) => ({
      status: b.status,
      nominalRp: Number(b.nominal_rp),
      dibalik: b.pembalik_id !== null,
    })),
    refund.dana.direfundRp,
  );
  const batas = hitungBatasRefund({ status: p.status, totalRp: saldo.totalRp }, saldo.terverifikasiRp, saldo.direfundRp, refund.dana.berjalanRp);
  const alasanRefund = alasanTidakBolehRefund(hak, pelaku, batas.alasan);
  const alasanCatat = alasanTidakBolehCatat(p, hak, rekening);
  return {
    keuangan: skemaKeuanganPesanan.parse({
      demo: false,
      pesanan: ringkasPesanan(p),
      totalRp: saldo.totalRp,
      terverifikasiRp: saldo.terverifikasiRp,
      menungguVerifikasiRp: saldo.menungguVerifikasiRp,
      direfundRp: saldo.direfundRp,
      sisaRp: saldo.sisaRp,
      kelebihanRp: saldo.kelebihanRp,
      dpSyaratRp: saldo.dpSyaratRp,
      dpTerverifikasi: saldo.dpTerverifikasi,
      pembayaran: baris.map((b) => ringkas(b, p, jenis.get(b.id) ?? "TERMIN", pelaku, hak)),
      refund: refund.refund,
      metode: metodeTersedia(rekening),
      rekeningTujuan: rekening.map((r) => ({ id: r.id, label: r.label })),
      bolehCatat: alasanCatat === null,
      alasanTidakBolehCatat: alasanCatat,
      bolehAjukanRefund: alasanRefund === null,
      alasanTidakBolehRefund: alasanRefund,
      batasRefundRp: batas.batasRp,
    }),
  };
}

