import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { buatGalat } from "@/umum/galat";
import { POLA_UUID } from "./baca";

/**
 * Data kuitansi pembayaran pesanan proyek (TASK-037; BYR-01; keputusan N61). Nomor `KWT` terbit sekali saat
 * pembayaran terverifikasi (`samakanSesudahVerifikasi`); PDF dibuat ulang dari data tersimpan setiap kali diunduh,
 * jadi isinya selalu sama. Pembayaran yang belum terverifikasi atau penjualan kasir tidak punya kuitansi.
 */

export interface DataKuitansi {
  nomor: string;
  /** ISO waktu verifikasi. */
  diverifikasiPada: string;
  tanggalBayar: string | null;
  pelanggan: string;
  pesanan: { nomor: string; judul: string | null };
  metode: "TUNAI" | "QRIS" | "TRANSFER";
  rekeningTujuan: string | null;
  nominalRp: number;
  dicatatOleh: string;
  diverifikasiOleh: string;
  sumber: "MUTASI_REKENING" | "TUTUP_KASIR";
  /** Invoice yang ditutup pembayaran ini beserta bagiannya. */
  invoice: { nomor: string; nominalRp: number }[];
  /** `true` bila pembayaran ini sudah dibalik (TASK-038); kuitansi tetap bisa dibuka dengan tanda dibatalkan. */
  dibalik: boolean;
}

const kuitansiBelumTerbit = (): Error =>
  buatGalat("TIDAK_DITEMUKAN", "Kuitansi belum terbit. Kuitansi terbit setelah pembayaran pesanan proyek diverifikasi.");

export async function bacaKuitansi(db: Kysely<Basisdata>, id: string): Promise<DataKuitansi> {
  if (!POLA_UUID.test(id)) throw kuitansiBelumTerbit();
  const { rows } = await sql<{
    nomor_kuitansi: string | null;
    diverifikasi_pada: Date | null;
    tanggal_bayar: string | null;
    nama_pelanggan: string | null;
    nomor_pesanan: string;
    judul: string | null;
    metode: "TUNAI" | "QRIS" | "TRANSFER";
    rekening_tujuan_label: string | null;
    nominal_rp: string;
    pencatat: string;
    pemverifikasi: string | null;
    sumber_verifikasi: "MUTASI_REKENING" | "TUTUP_KASIR" | null;
    dibalik: boolean;
  }>`
    SELECT b.nomor_kuitansi, b.diverifikasi_pada, to_char(b.tanggal_bayar, 'YYYY-MM-DD') AS tanggal_bayar, p.nama_pelanggan,
      p.nomor AS nomor_pesanan, p.judul, b.metode, b.rekening_tujuan_label, b.nominal_rp, c.nama AS pencatat, v.nama AS pemverifikasi,
      b.sumber_verifikasi, EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK') AS dibalik
    FROM pembayaran b
    JOIN pesanan p ON p.id = b.pesanan_id
    JOIN pengguna c ON c.id = b.dicatat_oleh
    LEFT JOIN pengguna v ON v.id = b.diverifikasi_oleh
    WHERE b.id = ${id}`.execute(db);
  const k = rows.at(0);
  if (k === undefined || k.nomor_kuitansi === null || k.diverifikasi_pada === null) throw kuitansiBelumTerbit();
  const invoice = await sql<{ nomor: string; nominal_rp: string }>`
    SELECT i.nomor, sum(a.nominal_rp) AS nominal_rp
    FROM alokasi_pembayaran a JOIN invoice i ON i.id = a.invoice_id
    WHERE a.pembayaran_id = ${id} AND i.nomor IS NOT NULL
    GROUP BY i.nomor, i.termin_urutan ORDER BY i.termin_urutan, i.nomor`.execute(db);
  return {
    nomor: k.nomor_kuitansi,
    diverifikasiPada: k.diverifikasi_pada.toISOString(),
    tanggalBayar: k.tanggal_bayar,
    pelanggan: k.nama_pelanggan ?? "Pelanggan umum",
    pesanan: { nomor: k.nomor_pesanan, judul: k.judul },
    metode: k.metode,
    rekeningTujuan: k.metode === "TUNAI" ? null : (k.rekening_tujuan_label ?? "Diterima di kasir"),
    nominalRp: Number(k.nominal_rp),
    dicatatOleh: k.pencatat,
    diverifikasiOleh: k.pemverifikasi ?? "-",
    sumber: k.sumber_verifikasi ?? (k.metode === "TUNAI" ? "TUTUP_KASIR" : "MUTASI_REKENING"),
    invoice: invoice.rows.map((i) => ({ nomor: i.nomor, nominalRp: Number(i.nominal_rp) })),
    dibalik: k.dibalik,
  };
}
