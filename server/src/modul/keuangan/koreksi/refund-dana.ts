import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import type { DetailRefund, KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";
import { waktuWib } from "@/umum/waktu";

/**
 * Dana refund pesanan (TASK-038; BYR-10; keputusan N62). Status refund tidak disimpan sendiri, melainkan dibaca dari
 * permintaan persetujuan `PEMBATALAN_REFUND` dan data transfernya, sehingga keputusan Owner di antrean persetujuan
 * langsung berlaku tanpa langkah sinkron. Nominal yang disetujui adalah nominal usulan; Owner yang ingin nominal lain
 * menolak dengan alasan, lalu staf mengajukan ulang. Berkas ini tidak bergantung pada modul baca pembayaran agar bisa
 * dipakai ringkasan keuangan pesanan tanpa impor melingkar.
 */

type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;
const STATUS_SELESAI_ATAU_BATAL = new Set(["SELESAI", "DIBATALKAN"]);

export type StatusRefund = DetailRefund["refund"]["status"];

export interface BarisRefund {
  id: string;
  pesanan_id: string;
  persetujuan_id: string;
  nominal_usulan_rp: string;
  alasan: string;
  status: StatusRefund;
  diajukan_oleh: string;
  pengaju_nama: string;
  diajukan_pada: Date;
  ditransfer_oleh: string | null;
  pentransfer_nama: string | null;
  ditransfer_pada: Date | null;
  tanggal_transfer: string | null;
  catatan_transfer: string | null;
  nomor_nota_kredit: string | null;
  versi: number;
  alasan_ditolak: string | null;
}

/** Status refund dari persetujuan dan transfer; dipakai semua kueri refund agar tidak berbeda. */
export const STATUS_REFUND_SQL = sql<StatusRefund>`CASE
  WHEN f.ditransfer_oleh IS NOT NULL THEN 'DITRANSFER'
  WHEN a.status = 'DISETUJUI' THEN 'DISETUJUI'
  WHEN a.status = 'DITOLAK' THEN 'DITOLAK'
  ELSE 'MENUNGGU_PERSETUJUAN' END`;

export async function bacaBarisRefund(db: DbAtauTrx, where: { pesananId?: string; id?: string }): Promise<BarisRefund[]> {
  const { rows } = await sql<BarisRefund>`
    SELECT f.id, f.pesanan_id, f.persetujuan_id, f.nominal_usulan_rp, f.alasan, ${STATUS_REFUND_SQL} AS status,
      f.diajukan_oleh, u.nama AS pengaju_nama, f.diajukan_pada, f.ditransfer_oleh, t.nama AS pentransfer_nama, f.ditransfer_pada,
      to_char(f.tanggal_transfer, 'YYYY-MM-DD') AS tanggal_transfer, f.catatan_transfer, f.nomor_nota_kredit, f.versi,
      (SELECT l.alasan FROM langkah_persetujuan l WHERE l.persetujuan_id = a.id AND l.status = 'TOLAK' ORDER BY l.urutan LIMIT 1) AS alasan_ditolak
    FROM refund f
    JOIN persetujuan a ON a.id = f.persetujuan_id
    JOIN pengguna u ON u.id = f.diajukan_oleh
    LEFT JOIN pengguna t ON t.id = f.ditransfer_oleh
    WHERE TRUE
      ${where.pesananId === undefined ? sql`` : sql`AND f.pesanan_id = ${where.pesananId}`}
      ${where.id === undefined ? sql`` : sql`AND f.id = ${where.id}`}
    ORDER BY f.diajukan_pada, f.id`.execute(db);
  return rows;
}

export function ringkasRefund(r: BarisRefund): KeuanganPesanan["refund"][number] {
  const disetujui = r.status === "DISETUJUI" || r.status === "DITRANSFER";
  return {
    id: r.id,
    demo: false,
    nominalUsulanRp: Number(r.nominal_usulan_rp),
    nominalDisetujuiRp: disetujui ? Number(r.nominal_usulan_rp) : null,
    alasan: r.alasan,
    status: r.status,
    diajukanOleh: { id: r.diajukan_oleh, nama: r.pengaju_nama },
    diajukanPada: waktuWib(r.diajukan_pada),
  };
}

export interface DanaRefund {
  /** Refund yang sudah ditransfer. */
  direfundRp: number;
  /** Refund yang menunggu persetujuan atau sudah disetujui tetapi belum ditransfer. */
  berjalanRp: number;
}

/** Refund satu pesanan untuk ringkasan keuangan, beserta jumlah yang direfund dan yang masih berjalan. */
export async function bacaRefundPesanan(db: DbAtauTrx, pesananId: string): Promise<{ refund: KeuanganPesanan["refund"]; dana: DanaRefund }> {
  const baris = await bacaBarisRefund(db, { pesananId });
  const jumlah = (status: readonly StatusRefund[]) =>
    baris.filter((r) => status.includes(r.status)).reduce((t, r) => t + Number(r.nominal_usulan_rp), 0);
  return {
    refund: baris.map(ringkasRefund),
    dana: { direfundRp: jumlah(["DITRANSFER"]), berjalanRp: jumlah(["MENUNGGU_PERSETUJUAN", "DISETUJUI"]) },
  };
}

/** Alasan pelaku belum boleh mencatat transfer refund; `null` bila boleh. */
export function alasanTidakBolehTransfer(status: StatusRefund, setujui: boolean): string | null {
  if (!setujui) return "Transfer refund dicatat Owner atau Manager.";
  if (status === "MENUNGGU_PERSETUJUAN") return "Refund masih menunggu persetujuan Owner.";
  if (status === "DITOLAK") return "Refund ini ditolak Owner.";
  if (status === "DITRANSFER") return "Transfer refund ini sudah dicatat.";
  return null;
}


export interface BatasRefund {
  /** Dana bersih dikurangi refund berjalan, sesuai kontrak `batasRefundRp`. */
  batasRp: number;
  /** Batas yang benar-benar berlaku: sama dengan `batasRp`, atau kelebihan bayar untuk pesanan yang masih berjalan. */
  berlakuRp: number;
  /** Alasan refund belum bisa diajukan; `null` bila bisa. */
  alasan: string | null;
}

/** Batas refund pesanan dari dana terverifikasi bersih, refund berjalan, dan status pesanan. */
export function hitungBatasRefund(p: { status: string; totalRp: number }, terverifikasiRp: number, direfundRp: number, berjalanRp: number): BatasRefund {
  const batasRp = Math.max(0, terverifikasiRp - direfundRp - berjalanRp);
  const selesai = STATUS_SELESAI_ATAU_BATAL.has(p.status);
  const berlakuRp = selesai ? batasRp : Math.min(batasRp, Math.max(0, terverifikasiRp - direfundRp - berjalanRp - p.totalRp));
  let alasan: string | null = null;
  if (batasRp === 0) alasan = "Belum ada dana terverifikasi yang bisa dikembalikan.";
  else if (berlakuRp === 0) alasan = "Pesanan masih berjalan; refund hanya untuk kelebihan bayar, atau setelah pesanan selesai atau dibatalkan.";
  return { batasRp, berlakuRp, alasan };
}
