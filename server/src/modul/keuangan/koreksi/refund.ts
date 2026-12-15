import { randomUUID } from "node:crypto";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { skemaPermintaanAjukanRefund, skemaPermintaanCatatTransferRefund, type DetailRefund } from "@/kontrak/pembayaran/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { perbaruiSaldoPelanggan } from "@/modul/keuangan/pembayaran/alokasi";
import { bacaHakBayar, pesananTidakDitemukan, POLA_UUID, type PelakuBayar } from "@/modul/keuangan/pembayaran/baca";
import { periksaTanggalLampau, type OpsiPembayaran } from "@/modul/keuangan/pembayaran/catat";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { buatGalat, validasi } from "@/umum/galat";
import { ribuan } from "@/komponen/format-rupiah";
import { bacaDetailRefund, refundTidakDitemukan } from "./refund-baca";
import { alasanTidakBolehTransfer, hitungBatasRefund, STATUS_REFUND_SQL, type StatusRefund } from "./refund-dana";

/**
 * Refund pesanan (TASK-038; F-037; BYR-10; `docs/alur-pembayaran.md` bagian 7; keputusan N62).
 *
 * 1. Admin atau Manager mengajukan refund beralasan; permintaan masuk antrean persetujuan `PEMBATALAN_REFUND` dan
 *    Owner memutuskan nominalnya. Owner tidak mengajukan refund sendiri agar keputusan tetap dua orang.
 * 2. Batas nominal: dana terverifikasi bersih dikurangi refund yang masih berjalan. Selama pesanan masih berjalan
 *    (belum selesai dan belum dibatalkan) hanya **kelebihan bayar** yang bisa direfund, sehingga sisa tagihan pesanan
 *    yang sedang dikerjakan tidak pernah terbuka lagi karena refund.
 * 3. Owner atau Manager mencatat transfer ke rekening atas nama pelanggan dengan minimal satu foto bukti. Tidak ada
 *    refund tunai dari laci kasir. Nota kredit `NKR` terbit di transaksi yang sama dan merujuk invoice asal.
 */

type Trx = Transaction<Basisdata>;
const rupiah = (nilai: number): string => `Rp ${ribuan(nilai)}`;

interface PesananRefund {
  id: string;
  nomor: string;
  status: string;
  total_rp: string;
  dp_syarat_rp: string | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
}


async function bacaDanaBersih(trx: Kysely<Basisdata>, pesananId: string): Promise<{ terverifikasiRp: number; direfundRp: number; berjalanRp: number }> {
  const { rows } = await sql<{ terverifikasi_rp: string; direfund_rp: string; berjalan_rp: string }>`
    SELECT
      (SELECT COALESCE(sum(b.nominal_rp), 0) FROM pembayaran b
        WHERE b.pesanan_id = ${pesananId} AND b.jenis = 'PEMBAYARAN' AND b.status = 'TERVERIFIKASI'
          AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')) AS terverifikasi_rp,
      (SELECT COALESCE(sum(f.nominal_usulan_rp) FILTER (WHERE ${STATUS_REFUND_SQL} = 'DITRANSFER'), 0)
        FROM refund f JOIN persetujuan a ON a.id = f.persetujuan_id WHERE f.pesanan_id = ${pesananId}) AS direfund_rp,
      (SELECT COALESCE(sum(f.nominal_usulan_rp) FILTER (WHERE ${STATUS_REFUND_SQL} IN ('MENUNGGU_PERSETUJUAN', 'DISETUJUI')), 0)
        FROM refund f JOIN persetujuan a ON a.id = f.persetujuan_id WHERE f.pesanan_id = ${pesananId}) AS berjalan_rp`.execute(trx);
  const r = rows.at(0);
  return { terverifikasiRp: Number(r?.terverifikasi_rp ?? 0), direfundRp: Number(r?.direfund_rp ?? 0), berjalanRp: Number(r?.berjalan_rp ?? 0) };
}

/** Dana bersih pesanan untuk pemeriksaan pembalik (TASK-038): pembalik tidak boleh membuat refund melebihi dana. */
export { bacaDanaBersih };

async function kunciPesanan(trx: Trx, pesananId: string): Promise<PesananRefund> {
  const { rows } = await sql<PesananRefund>`
    SELECT id, nomor, status, total_rp, dp_syarat_rp, pelanggan_id, nama_pelanggan FROM pesanan WHERE id = ${pesananId} FOR UPDATE`.execute(trx);
  const p = rows.at(0);
  if (p === undefined) throw pesananTidakDitemukan();
  return p;
}

/** POST /api/v1/pesanan/{id}/refund. */
export async function ajukanRefund(
  db: Kysely<Basisdata>,
  pelaku: PelakuBayar,
  pesananId: string,
  isiMentah: unknown,
  opsi: OpsiPembayaran = {},
): Promise<{ refund: DetailRefund }> {
  const isi = validasi(skemaPermintaanAjukanRefund, isiMentah);
  if (!POLA_UUID.test(pesananId)) throw pesananTidakDitemukan();
  const sekarang = opsi.sekarang ?? new Date();
  const hasil = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ajukanRefund ${pesananId}`, isi }, async () => {
      const hak = await bacaHakBayar(trx, pelaku.peran);
      if (!hak.kelola) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh mengajukan refund.");
      if (pelaku.peran === "OWNER") {
        throw buatGalat("AKSES_DITOLAK", "Refund diajukan Admin atau Manager, lalu Owner memutuskan nominalnya (BYR-10).");
      }
      const p = await kunciPesanan(trx, pesananId);
      const dana = await bacaDanaBersih(trx, p.id);
      const batas = hitungBatasRefund({ status: p.status, totalRp: Number(p.total_rp) }, dana.terverifikasiRp, dana.direfundRp, dana.berjalanRp);
      if (batas.alasan !== null) throw buatGalat("REFUND_MELEBIHI_DANA", batas.alasan);
      if (isi.nominalUsulanRp > batas.berlakuRp) {
        throw buatGalat("REFUND_MELEBIHI_DANA", `Nominal refund paling banyak ${rupiah(batas.berlakuRp)}.`);
      }
      const id = randomUUID();
      const pengajuan = await ajukanPersetujuan(
        trx,
        pelaku,
        {
          jenis: "PEMBATALAN_REFUND",
          ringkasan: `Refund ${rupiah(isi.nominalUsulanRp)} untuk pesanan ${p.nomor}`,
          nominalRp: isi.nominalUsulanRp,
          rujukan: { jenis: "REFUND", id, nomor: p.nomor },
          rincian: [
            { label: "Pelanggan", nilai: p.nama_pelanggan ?? "Pelanggan umum" },
            { label: "Status pesanan", nilai: p.status },
            { label: "Total pesanan", nilai: rupiah(Number(p.total_rp)) },
            { label: "Dana terverifikasi bersih", nilai: rupiah(dana.terverifikasiRp - dana.direfundRp) },
            { label: "Syarat DP", nilai: p.dp_syarat_rp === null ? "-" : `${rupiah(Number(p.dp_syarat_rp))} (DP tidak dikembalikan bila pelanggan membatalkan, G2)` },
            { label: "Alasan", nilai: isi.alasan },
          ],
          lampiran: [],
        },
        { sekarang },
      );
      if (!pengajuan.perluPersetujuan) throw new Error("Pengajuan refund wajib masuk antrean persetujuan.");
      await trx
        .insertInto("refund")
        .values({
          id,
          pesanan_id: p.id,
          persetujuan_id: pengajuan.id,
          nominal_usulan_rp: isi.nominalUsulanRp,
          alasan: isi.alasan,
          diajukan_oleh: pelaku.id,
          diajukan_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
        })
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "REFUND_DIAJUKAN",
        jenisObjek: "REFUND",
        objekId: id,
        dataSesudah: { pesananId: p.id, nomorPesanan: p.nomor, nominalUsulanRp: isi.nominalUsulanRp, persetujuan: pengajuan.nomor },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return { id };
    }),
  );
  return bacaDetailRefund(db, pelaku, hasil.id);
}

interface RefundKunci {
  id: string;
  pesanan_id: string;
  nominal_usulan_rp: string;
  status: StatusRefund;
  versi: number;
}

/** Invoice asal untuk nota kredit: invoice terbit terakhir pesanan (termin terbesar), bukan yang di-void. */
async function invoiceRujukan(trx: Trx, pesananId: string): Promise<string | null> {
  const { rows } = await sql<{ id: string }>`
    SELECT i.id FROM invoice i JOIN pesanan p ON p.penawaran_id = i.penawaran_id
    WHERE p.id = ${pesananId} AND i.nomor IS NOT NULL AND i.status <> 'VOID'
    ORDER BY i.termin_urutan DESC, i.terbit_pada DESC LIMIT 1`.execute(trx);
  return rows.at(0)?.id ?? null;
}

/** POST /api/v1/refund/{id}/transfer. */
export async function catatTransferRefund(
  db: Kysely<Basisdata>,
  pelaku: PelakuBayar,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPembayaran = {},
): Promise<{ refund: DetailRefund }> {
  const isi = validasi(skemaPermintaanCatatTransferRefund, isiMentah);
  if (!POLA_UUID.test(id)) throw refundTidakDitemukan();
  const sekarang = opsi.sekarang ?? new Date();
  periksaTanggalLampau(isi.tanggalTransfer, sekarang, "Tanggal transfer");
  await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `catatTransferRefund ${id}`, isi }, async () => {
      const hak = await bacaHakBayar(trx, pelaku.peran);
      if (!hak.setujui) throw buatGalat("AKSES_DITOLAK", "Transfer refund dicatat Owner atau Manager.");
      const awal = await trx.selectFrom("refund").select("pesanan_id").where("id", "=", id).executeTakeFirst();
      if (awal === undefined) throw refundTidakDitemukan();
      // Urutan kunci sama dengan pembayaran: pesanan dulu, lalu baris refund.
      const p = await kunciPesanan(trx, awal.pesanan_id);
      const { rows } = await sql<RefundKunci>`
        SELECT f.id, f.pesanan_id, f.nominal_usulan_rp, ${STATUS_REFUND_SQL} AS status, f.versi
        FROM refund f JOIN persetujuan a ON a.id = f.persetujuan_id WHERE f.id = ${id} FOR UPDATE OF f`.execute(trx);
      const r = rows.at(0);
      if (r === undefined) throw refundTidakDitemukan();
      if (r.status === "MENUNGGU_PERSETUJUAN" || r.status === "DITOLAK") {
        throw buatGalat("REFUND_BELUM_DISETUJUI", alasanTidakBolehTransfer(r.status, true) ?? undefined);
      }
      if (r.status === "DITRANSFER" || r.versi !== isi.versiData) throw buatGalat("PEMBAYARAN_SUDAH_DIUBAH");
      const nomorNotaKredit = await ambilNomorDokumen(trx, "NKR", sekarang);
      const invoiceId = await invoiceRujukan(trx, p.id);
      await trx
        .updateTable("refund")
        .set({
          ditransfer_oleh: pelaku.id,
          ditransfer_pada: sekarang,
          tanggal_transfer: isi.tanggalTransfer,
          catatan_transfer: isi.catatan,
          jumlah_bukti_direncanakan: isi.jumlahBuktiDirencanakan,
          nomor_nota_kredit: nomorNotaKredit,
          invoice_rujukan_id: invoiceId,
          diubah_pada: sekarang,
          versi: r.versi + 1,
        })
        .where("id", "=", r.id)
        .execute();
      if (p.pelanggan_id !== null) await perbaruiSaldoPelanggan(trx, p.pelanggan_id, sekarang);
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "REFUND_DITRANSFER",
        jenisObjek: "REFUND",
        objekId: r.id,
        dataSebelum: { status: r.status, versi: r.versi },
        dataSesudah: {
          status: "DITRANSFER",
          nominalRp: Number(r.nominal_usulan_rp),
          tanggalTransfer: isi.tanggalTransfer,
          nomorNotaKredit,
          invoiceRujukanId: invoiceId,
        },
        perangkat: opsi.perangkat ?? null,
      });
      return { id: r.id };
    }),
  );
  return bacaDetailRefund(db, pelaku, id);
}
