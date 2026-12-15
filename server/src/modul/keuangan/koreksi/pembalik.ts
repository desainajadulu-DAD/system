import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { ribuan } from "@/komponen/format-rupiah";
import { skemaPermintaanBalik, type DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { alokasikanPesanan, perbaruiSaldoPelanggan, perbaruiStatusInvoice } from "@/modul/keuangan/pembayaran/alokasi";
import { bacaDetailPembayaran, bacaHakBayar, pembayaranTidakDitemukan, POLA_UUID, type PelakuBayar } from "@/modul/keuangan/pembayaran/baca";
import type { OpsiPembayaran } from "@/modul/keuangan/pembayaran/catat";
import { kunciPembayaran } from "@/modul/keuangan/pembayaran/verifikasi";
import { buatGalat, validasi } from "@/umum/galat";
import { bacaDanaBersih } from "./refund";

/**
 * Pembalik pembayaran terverifikasi yang salah catat (TASK-038; F-037; BYR-09; R02; U10; keputusan N62).
 *
 * - Hanya Owner atau Manager (BYR SETUJUI), wajib beralasan, dengan `versiData` dan kunci idempotensi.
 * - Pembayaran asal tidak diubah nilainya: koreksi berupa baris baru `DIBALIK` yang merujuknya dan menyimpan alasan.
 *   Catatan asal tetap tampil dengan tanda dibalik, kuitansinya bertanda dibatalkan.
 * - Tunai dan penjualan kasir tidak dibalik di sini: uang laci dikoreksi lewat void kasir selama sesi dibuka, dan uang
 *   yang benar diterima dikembalikan lewat refund transfer (tidak ada refund tunai dari laci).
 * - Pembalik ditolak bila dana bersih sesudahnya lebih kecil dari refund yang sudah disetujui atau ditransfer.
 * - Sesudahnya: sisa pembayaran lain dialokasikan ulang, status invoice dan saldo pelanggan disamakan. Status pesanan
 *   tidak mundur otomatis; Owner atau Manager menindaklanjuti (tercatat di audit).
 */

const rupiah = (nilai: number): string => `Rp ${ribuan(nilai)}`;

/** POST /api/v1/pembayaran/{id}/pembalik. */
export async function balikPembayaran(
  db: Kysely<Basisdata>,
  pelaku: PelakuBayar,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPembayaran = {},
): Promise<{ pembayaran: DetailPembayaran }> {
  const isi = validasi(skemaPermintaanBalik, isiMentah);
  if (!POLA_UUID.test(id)) throw pembayaranTidakDitemukan();
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `balikPembayaran ${id}`, isi }, async () => {
      const hak = await bacaHakBayar(trx, pelaku.peran);
      if (!hak.setujui) throw buatGalat("AKSES_DITOLAK", "Pembalik pembayaran hanya untuk Owner atau Manager.");
      const { b, p } = await kunciPembayaran(trx, id);
      if (b.dibalik) throw buatGalat("TRANSISI_TIDAK_SAH", "Pembayaran ini sudah dibalik.");
      if (b.status !== "TERVERIFIKASI") {
        throw buatGalat("TRANSISI_TIDAK_SAH", "Hanya pembayaran terverifikasi yang bisa dibalik. Yang belum diverifikasi cukup ditolak.");
      }
      if (b.versi !== isi.versiData) throw buatGalat("PEMBAYARAN_SUDAH_DIUBAH");
      if (b.metode === "TUNAI" || p.sumber !== "PENAWARAN") {
        throw buatGalat(
          "TRANSISI_TIDAK_SAH",
          "Tunai dan penjualan kasir dikoreksi lewat void kasir selama sesi dibuka; uang yang sudah diterima dikembalikan lewat refund transfer.",
        );
      }
      const nominalRp = Number(b.nominal_rp);
      const dana = await bacaDanaBersih(trx, p.id);
      const terikatRefund = dana.direfundRp + dana.berjalanRp;
      if (dana.terverifikasiRp - nominalRp < terikatRefund) {
        throw buatGalat(
          "TRANSISI_TIDAK_SAH",
          `Dana pesanan ini sudah dipakai untuk refund ${rupiah(terikatRefund)}. Selesaikan atau tolak refund dulu sebelum membalik pembayaran.`,
        );
      }
      const pembalik = await trx
        .insertInto("pembayaran")
        .values({
          pesanan_id: p.id,
          jenis: "DIBALIK",
          merujuk_id: b.id,
          metode: b.metode,
          nominal_rp: nominalRp,
          status: "MENUNGGU_VERIFIKASI",
          alasan_pembalik: isi.alasan,
          dicatat_oleh: pelaku.id,
          dicatat_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await trx
        .updateTable("pembayaran")
        .set((eb) => ({ diubah_pada: sekarang, versi: eb("versi", "+", 1) }))
        .where("id", "=", b.id)
        .execute();
      await alokasikanPesanan(trx, p.id, pelaku.id, sekarang);
      const invoice = await trx
        .selectFrom("invoice as i")
        .innerJoin("pesanan as s", "s.penawaran_id", "i.penawaran_id")
        .select("i.id")
        .where("s.id", "=", p.id)
        .execute();
      const berubah = await perbaruiStatusInvoice(
        trx,
        invoice.map((i) => i.id),
        pelaku.id,
        sekarang,
      );
      const pelanggan = await trx.selectFrom("pesanan").select("pelanggan_id").where("id", "=", p.id).executeTakeFirstOrThrow();
      if (pelanggan.pelanggan_id !== null) await perbaruiSaldoPelanggan(trx, pelanggan.pelanggan_id, sekarang);
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PEMBAYARAN_DIBALIK",
        jenisObjek: "PEMBAYARAN",
        objekId: b.id,
        dataSebelum: { status: b.status, versi: b.versi, dibalik: false },
        dataSesudah: { dibalik: true, pembalikId: pembalik.id, nominalRp, statusPesanan: p.status, invoice: berubah },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return bacaDetailPembayaran(trx, pelaku, b.id);
    }),
  );
}
