import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { POLA_UUID } from "@/modul/keuangan/pembayaran/baca";
import { buatGalat } from "@/umum/galat";

/**
 * Data nota kredit refund (TASK-038; BYR-10; keputusan N62). Nomor `NKR` terbit sekali saat transfer refund dicatat
 * dan merujuk invoice terbit terakhir pesanan (atau tanpa rujukan bila pesanan belum punya invoice terbit). PDF dibuat
 * ulang dari data tersimpan setiap kali diunduh, jadi isinya selalu sama. Refund yang belum ditransfer tidak punya
 * nota kredit.
 */

export interface DataNotaKredit {
  nomor: string;
  /** Tanggal transfer `YYYY-MM-DD`. */
  tanggalTransfer: string;
  pelanggan: string;
  pesanan: { nomor: string; judul: string | null };
  invoiceRujukan: string | null;
  nomorPersetujuan: string;
  disetujuiOleh: string;
  alasan: string;
  nominalRp: number;
  ditransferOleh: string;
  catatan: string | null;
}

const notaBelumTerbit = (): Error =>
  buatGalat("TIDAK_DITEMUKAN", "Nota kredit belum terbit. Nota kredit terbit setelah transfer refund dicatat.");

export async function bacaNotaKredit(db: Kysely<Basisdata>, id: string): Promise<DataNotaKredit> {
  if (!POLA_UUID.test(id)) throw notaBelumTerbit();
  const { rows } = await sql<{
    nomor_nota_kredit: string | null;
    tanggal_transfer: string | null;
    nama_pelanggan: string | null;
    nomor_pesanan: string;
    judul: string | null;
    invoice_rujukan: string | null;
    nomor_persetujuan: string;
    penyetuju: string | null;
    alasan: string;
    nominal_usulan_rp: string;
    pentransfer: string | null;
    catatan_transfer: string | null;
  }>`
    SELECT f.nomor_nota_kredit, to_char(f.tanggal_transfer, 'YYYY-MM-DD') AS tanggal_transfer, p.nama_pelanggan,
      p.nomor AS nomor_pesanan, p.judul, i.nomor AS invoice_rujukan, a.nomor AS nomor_persetujuan,
      (SELECT u.nama FROM langkah_persetujuan l JOIN pengguna u ON u.id = l.diputuskan_oleh
        WHERE l.persetujuan_id = a.id AND l.status = 'SETUJU' ORDER BY l.urutan DESC LIMIT 1) AS penyetuju,
      f.alasan, f.nominal_usulan_rp, t.nama AS pentransfer, f.catatan_transfer
    FROM refund f
    JOIN pesanan p ON p.id = f.pesanan_id
    JOIN persetujuan a ON a.id = f.persetujuan_id
    LEFT JOIN invoice i ON i.id = f.invoice_rujukan_id
    LEFT JOIN pengguna t ON t.id = f.ditransfer_oleh
    WHERE f.id = ${id}`.execute(db);
  const n = rows.at(0);
  if (n === undefined || n.nomor_nota_kredit === null || n.tanggal_transfer === null) throw notaBelumTerbit();
  return {
    nomor: n.nomor_nota_kredit,
    tanggalTransfer: n.tanggal_transfer,
    pelanggan: n.nama_pelanggan ?? "Pelanggan umum",
    pesanan: { nomor: n.nomor_pesanan, judul: n.judul },
    invoiceRujukan: n.invoice_rujukan,
    nomorPersetujuan: n.nomor_persetujuan,
    disetujuiOleh: n.penyetuju ?? "-",
    alasan: n.alasan,
    nominalRp: Number(n.nominal_usulan_rp),
    ditransferOleh: n.pentransfer ?? "-",
    catatan: n.catatan_transfer,
  };
}
