import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaDetailRefund, type DetailRefund } from "@/kontrak/pembayaran/kontrak";
import { bacaHakBayar, bacaPesananBayar, POLA_UUID, ringkasPesanan, type PelakuBayar } from "@/modul/keuangan/pembayaran/baca";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { alasanTidakBolehTransfer, bacaBarisRefund, ringkasRefund } from "./refund-dana";

/** Rincian satu refund (TASK-038; BYR-10; keputusan N62). Status dan dana refund dibaca di `refund-dana.ts`. */

type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;
export const refundTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Refund tidak ditemukan.");

/** GET /api/v1/refund/{id}. */
export async function bacaDetailRefund(db: DbAtauTrx, pelaku: PelakuBayar, id: string): Promise<{ refund: DetailRefund }> {
  if (!POLA_UUID.test(id)) throw refundTidakDitemukan();
  const r = (await bacaBarisRefund(db, { id })).at(0);
  if (r === undefined) throw refundTidakDitemukan();
  const [p, hak] = await Promise.all([bacaPesananBayar(db, r.pesanan_id), bacaHakBayar(db, pelaku.peran)]);
  const alasan = alasanTidakBolehTransfer(r.status, hak.setujui);
  const transfer =
    r.status === "DITRANSFER" && r.ditransfer_oleh !== null && r.ditransfer_pada !== null
      ? {
          oleh: { id: r.ditransfer_oleh, nama: r.pentransfer_nama ?? "-" },
          pada: waktuWib(r.ditransfer_pada),
          tanggalTransfer: r.tanggal_transfer ?? tanggalWib(r.ditransfer_pada),
          catatan: r.catatan_transfer,
        }
      : null;
  return {
    refund: skemaDetailRefund.parse({
      refund: ringkasRefund(r),
      versiData: r.versi,
      pesanan: ringkasPesanan(p),
      persetujuanId: r.persetujuan_id,
      alasanDitolak: r.status === "DITOLAK" ? (r.alasan_ditolak ?? "Ditolak tanpa alasan tertulis.") : null,
      transfer,
      // Foto bukti tersimpan setelah penyimpanan berkas tersedia (TASK-050).
      bukti: [],
      tindakan:
        r.status === "DISETUJUI"
          ? [{ kode: "CATAT_TRANSFER", label: "Catat transfer refund", butuhAlasan: false, boleh: alasan === null, alasanTidakBoleh: alasan }]
          : [],
    }),
  };
}
