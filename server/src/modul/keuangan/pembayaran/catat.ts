import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { skemaPermintaanCatatPembayaran, type DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { alokasikanPesanan } from "./alokasi";
import { bacaDetailPembayaran, bacaPesananBayar, type PelakuBayar } from "./baca";
import { bacaRekeningTujuan, pesanBelumDiatur, type KodeRekeningTujuan } from "./rekening";

/**
 * Catat pembayaran pesanan (TASK-036; BYR-04, BYR-06, BYR-08; kontrak `catatPembayaran`; keputusan N59).
 *
 * - Hanya transfer dan QRIS ke rekening atau akun QRIS resmi dari pengaturan toko. Tunai selalu diterima di kasir
 *   (N55b) sehingga ditolak dengan `METODE_TIDAK_TERSEDIA`.
 * - Status selalu `MENUNGGU_VERIFIKASI`; bukti foto tidak pernah mengubah status. Dana baru diakui setelah diverifikasi
 *   orang lain dari mutasi rekening (TASK-037).
 * - Pembayaran langsung dialokasikan ke invoice terbit pesanan yang belum tertutup (R16). Sisa yang tidak tertampung
 *   menunggu invoice berikutnya atau menjadi kelebihan bayar setelah diverifikasi (kasus 4 dan 5).
 * - Kunci idempotensi yang sama hanya mencatat sekali. Tindakan dicatat di jejak audit di transaksi yang sama.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface OpsiPembayaran {
  sekarang?: Date;
  perangkat?: string | null;
}

/** Rekening tujuan resmi untuk metode non-tunai; galat bila belum diatur atau tidak cocok dengan metode. */
export async function pastikanRekeningTujuan(
  trx: Trx,
  metode: KodeRekeningTujuan,
  rekeningId: string,
): Promise<{ kode: KodeRekeningTujuan; label: string }> {
  const rekening = (await bacaRekeningTujuan(trx)).find((r) => r.metode === metode);
  if (rekening === undefined) throw buatGalat("METODE_TIDAK_TERSEDIA", pesanBelumDiatur(metode));
  if (rekening.id !== rekeningId)
    throw buatGalat("VALIDASI_GAGAL", "Rekening tujuan tidak cocok dengan metode pembayaran. Muat ulang formulir.");
  return { kode: rekening.metode, label: rekening.label };
}

export function periksaTanggalLampau(tanggal: string, sekarang: Date, label: string): void {
  if (tanggal > tanggalWib(sekarang)) throw buatGalat("VALIDASI_GAGAL", `${label} tidak boleh di masa depan.`);
}

export interface IsiPembayaranBaru {
  pesananId: string;
  metode: KodeRekeningTujuan;
  nominalRp: number;
  tanggalBayar: string;
  rekening: { kode: KodeRekeningTujuan; label: string };
  namaPengirim: string | null;
  catatan: string | null;
  jumlahBuktiDirencanakan: number;
  danaId: string | null;
}

/** Tulis satu pembayaran menunggu verifikasi, alokasikan ke invoice, dan catat audit. Dipakai catat dan cocokkan dana. */
export async function tulisPembayaran(
  trx: Trx,
  pelakuId: string,
  isi: IsiPembayaranBaru,
  opsi: { sekarang: Date; perangkat: string | null },
): Promise<string> {
  const p = await bacaPesananBayar(trx, isi.pesananId);
  if (p.status === "DIBATALKAN")
    throw buatGalat("PESANAN_TIDAK_MENERIMA_PEMBAYARAN", `Pesanan ${p.nomor} sudah dibatalkan, jadi tidak bisa menerima pembayaran.`);
  const { id } = await trx
    .insertInto("pembayaran")
    .values({
      pesanan_id: isi.pesananId,
      metode: isi.metode,
      nominal_rp: isi.nominalRp,
      status: "MENUNGGU_VERIFIKASI",
      dicatat_oleh: pelakuId,
      dicatat_pada: opsi.sekarang,
      dibuat_pada: opsi.sekarang,
      diubah_pada: opsi.sekarang,
      tanggal_bayar: isi.tanggalBayar,
      rekening_tujuan_kode: isi.rekening.kode,
      rekening_tujuan_label: isi.rekening.label,
      nama_pengirim: isi.namaPengirim,
      catatan: isi.catatan,
      jumlah_bukti_direncanakan: isi.jumlahBuktiDirencanakan,
      dana_id: isi.danaId,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const alokasi = await alokasikanPesanan(trx, isi.pesananId, pelakuId, opsi.sekarang);
  await catatAudit(trx, {
    pelakuId,
    tindakan: "PEMBAYARAN_DICATAT",
    jenisObjek: "PEMBAYARAN",
    objekId: id,
    dataSebelum: null,
    dataSesudah: {
      pesanan: p.nomor,
      metode: isi.metode,
      nominalRp: isi.nominalRp,
      tanggalBayar: isi.tanggalBayar,
      rekeningTujuan: isi.rekening.label,
      danaId: isi.danaId,
      jumlahAlokasi: alokasi,
    },
    perangkat: opsi.perangkat,
  });
  return id;
}

/** POST /api/v1/pesanan/{id}/pembayaran. */
export async function catatPembayaran(
  db: Db,
  pelaku: PelakuBayar,
  pesananId: string,
  isiMentah: unknown,
  opsi: OpsiPembayaran = {},
): Promise<{ pembayaran: DetailPembayaran }> {
  const isi = validasi(skemaPermintaanCatatPembayaran, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  if (isi.metode === "TUNAI") throw buatGalat("METODE_TIDAK_TERSEDIA", "Pembayaran tunai diterima dan dicatat di kasir.");
  periksaTanggalLampau(isi.tanggalBayar, sekarang, "Tanggal bayar");
  const metode = isi.metode;
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      {
        kunci: isi.kunciIdempotensi,
        penggunaId: pelaku.id,
        endpoint: `catatPembayaran ${pesananId}`,
        isi,
      },
      async () => {
        await bacaPesananBayar(trx, pesananId);
        const rekening = await pastikanRekeningTujuan(trx, metode, isi.rekeningTujuanId ?? "");
        const id = await tulisPembayaran(
          trx,
          pelaku.id,
          {
            pesananId,
            metode,
            nominalRp: isi.nominalRp,
            tanggalBayar: isi.tanggalBayar,
            rekening,
            namaPengirim: isi.namaPengirim,
            catatan: isi.catatan,
            jumlahBuktiDirencanakan: isi.jumlahBuktiDirencanakan,
            danaId: null,
          },
          { sekarang, perangkat: opsi.perangkat ?? null },
        );
        return bacaDetailPembayaran(trx, pelaku, id);
      },
    ),
  );
}
