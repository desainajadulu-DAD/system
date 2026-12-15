import { sql, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { catatAudit } from "@/modul/audit/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { hitungSaldoPesanan, rencanakanAlokasi, statusBayarInvoice } from "./aturan";

/**
 * Alokasi pembayaran ke invoice dan ringkasan yang mengikutinya (TASK-036; BYR-06, BYR-07; R16; keputusan N59).
 *
 * Urutan kunci baris selalu: pesanan, pembayaran, lalu invoice. Pemicu `jaga_alokasi_pembayaran` memakai urutan
 * pembayaran lalu invoice yang sama, dan penerbitan invoice mengunci pesanannya lebih dulu, sehingga pencatatan dan
 * penerbitan bersamaan tidak saling mengunci.
 */

type Trx = Transaction<Basisdata>;

/** Kunci baris pesanan milik penawaran (bila ada) sebelum invoice-nya dikunci. */
export async function kunciPesananPenawaran(trx: Trx, penawaranId: string): Promise<string | null> {
  const { rows } = await sql<{
    id: string;
  }>`SELECT id FROM pesanan WHERE penawaran_id = ${penawaranId} FOR UPDATE`.execute(trx);
  return rows[0]?.id ?? null;
}

/**
 * Alokasikan sisa pembayaran pesanan yang berlaku (bukan ditolak, bukan dibalik) ke invoice terbit pesanan itu yang
 * belum tertutup. Dipanggil setelah pembayaran dicatat dan setelah invoice baru terbit. Mengembalikan jumlah baris
 * alokasi baru. Pesanan kasir (tanpa penawaran) tidak punya invoice sehingga tidak dialokasikan.
 */
export async function alokasikanPesanan(trx: Trx, pesananId: string, pelakuId: string | null, sekarang: Date): Promise<number> {
  const { rows: pesanan } = await sql<{ penawaran_id: string | null }>`
    SELECT penawaran_id FROM pesanan WHERE id = ${pesananId} FOR UPDATE`.execute(trx);
  const penawaranId = pesanan[0]?.penawaran_id ?? null;
  if (penawaranId === null) return 0;
  const { rows: bayar } = await sql<{ id: string; sisa_rp: string }>`
    SELECT b.id, b.nominal_rp - COALESCE((SELECT sum(a.nominal_rp) FROM alokasi_pembayaran a WHERE a.pembayaran_id = b.id), 0) AS sisa_rp
    FROM pembayaran b
    WHERE b.pesanan_id = ${pesananId} AND b.jenis = 'PEMBAYARAN' AND b.status <> 'DITOLAK'
      AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    ORDER BY b.dicatat_pada, b.id
    FOR UPDATE OF b`.execute(trx);
  const terbuka = bayar.filter((b) => Number(b.sisa_rp) > 0);
  if (terbuka.length === 0) return 0;
  const { rows: invoice } = await sql<{ id: string; sisa_rp: string }>`
    SELECT i.id, i.nominal_rp - COALESCE((
      SELECT sum(a.nominal_rp) FROM alokasi_pembayaran a JOIN pembayaran b ON b.id = a.pembayaran_id
      WHERE a.invoice_id = i.id AND b.status <> 'DITOLAK'
        AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    ), 0) AS sisa_rp
    FROM invoice i
    WHERE i.penawaran_id = ${penawaranId} AND i.status IN ('TERBIT', 'SEBAGIAN_DIBAYAR')
    ORDER BY i.termin_urutan, i.id
    FOR UPDATE OF i`.execute(trx);
  const rencana = rencanakanAlokasi(
    terbuka.map((b) => ({ id: b.id, sisaRp: Number(b.sisa_rp) })),
    invoice.map((i) => ({ id: i.id, sisaRp: Number(i.sisa_rp) })),
  );
  if (rencana.length === 0) return 0;
  await trx
    .insertInto("alokasi_pembayaran")
    .values(
      rencana.map((r) => ({
        pembayaran_id: r.pembayaranId,
        invoice_id: r.invoiceId,
        nominal_rp: r.nominalRp,
        dibuat_oleh: pelakuId,
        dibuat_pada: sekarang,
      })),
    )
    .execute();
  return rencana.length;
}

/**
 * Samakan status invoice dengan dana terverifikasi yang dialokasikan kepadanya (kasus 3): `TERBIT`,
 * `SEBAGIAN_DIBAYAR`, atau `LUNAS`. Dipanggil verifikasi pembayaran (TASK-037) dan pembalik (TASK-038) di transaksi
 * yang sama. Mengembalikan invoice yang statusnya berubah.
 */
export async function perbaruiStatusInvoice(
  trx: Trx,
  invoiceId: readonly string[],
  pelakuId: string | null,
  sekarang: Date,
): Promise<{ id: string; dari: string; ke: string }[]> {
  if (invoiceId.length === 0) return [];
  const { rows } = await sql<{
    id: string;
    status: string;
    nominal_rp: string;
    versi: number;
    terverifikasi_rp: string;
  }>`
    SELECT i.id, i.status, i.nominal_rp, i.versi, COALESCE((
      SELECT sum(a.nominal_rp) FROM alokasi_pembayaran a JOIN pembayaran b ON b.id = a.pembayaran_id
      WHERE a.invoice_id = i.id AND b.status = 'TERVERIFIKASI'
        AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')
    ), 0) AS terverifikasi_rp
    FROM invoice i
    WHERE i.id = ANY(${[...invoiceId]}::uuid[]) AND i.status IN ('TERBIT', 'SEBAGIAN_DIBAYAR', 'LUNAS')
    ORDER BY i.id
    FOR UPDATE OF i`.execute(trx);
  const berubah: { id: string; dari: string; ke: string }[] = [];
  for (const i of rows) {
    const ke = statusBayarInvoice(Number(i.nominal_rp), Number(i.terverifikasi_rp));
    if (ke === i.status) continue;
    await trx
      .updateTable("invoice")
      .set({
        status: ke,
        diubah_pada: sekarang,
        diubah_oleh: pelakuId,
        versi: i.versi + 1,
      })
      .where("id", "=", i.id)
      .execute();
    await catatAudit(trx, {
      pelakuId,
      tindakan: "INVOICE_STATUS_BAYAR",
      jenisObjek: "INVOICE",
      objekId: i.id,
      dataSebelum: { status: i.status },
      dataSesudah: { status: ke, terverifikasiRp: Number(i.terverifikasi_rp) },
    });
    berubah.push({ id: i.id, dari: i.status, ke });
  }
  return berubah;
}

/**
 * Ringkasan saldo pelanggan (BYR-07): jumlah kelebihan bayar dana bersih di semua pesanan pelanggan yang tidak
 * dibatalkan, dikurangi refund yang sudah ditransfer. Saldo dihitung ulang dari pembayaran dan refund, bukan ditambah atau dikurangi, sehingga selalu cocok dengan
 * transaksinya. Dipanggil di transaksi verifikasi atau pembalik (TASK-037, TASK-038). Pesanan tanpa pelanggan
 * (pelanggan umum kasir) tidak punya saldo.
 */
export async function perbaruiSaldoPelanggan(trx: Trx, pelangganId: string, sekarang: Date): Promise<number> {
  const { rows } = await sql<{
    id: string;
    total_rp: string;
    status: string;
    nominal_rp: string | null;
    dibalik: boolean | null;
    direfund_rp: string;
  }>`
    SELECT p.id, p.total_rp, b.status, b.nominal_rp,
      (SELECT COALESCE(sum(f.nominal_usulan_rp), 0) FROM refund f WHERE f.pesanan_id = p.id AND f.ditransfer_oleh IS NOT NULL) AS direfund_rp,
      EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK') AS dibalik
    FROM pesanan p
    LEFT JOIN pembayaran b ON b.pesanan_id = p.id AND b.jenis = 'PEMBAYARAN'
    WHERE p.pelanggan_id = ${pelangganId} AND p.status <> 'DIBATALKAN'`.execute(trx);
  const perPesanan = new Map<
    string,
    {
      totalRp: number;
      direfundRp: number;
      bayar: {
        status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";
        nominalRp: number;
        dibalik: boolean;
      }[];
    }
  >();
  for (const r of rows) {
    const p = perPesanan.get(r.id) ?? {
      totalRp: Number(r.total_rp),
      direfundRp: Number(r.direfund_rp),
      bayar: [],
    };
    if (r.nominal_rp !== null) {
      p.bayar.push({
        status: r.status as "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK",
        nominalRp: Number(r.nominal_rp),
        dibalik: r.dibalik === true,
      });
    }
    perPesanan.set(r.id, p);
  }
  const saldo = [...perPesanan.values()].reduce((t, p) => t + hitungSaldoPesanan(p.totalRp, 0, p.bayar, p.direfundRp).kelebihanRp, 0);
  await trx
    .insertInto("saldo_pelanggan")
    .values({
      pelanggan_id: pelangganId,
      saldo_rp: saldo,
      diubah_pada: sekarang,
    })
    .onConflict((oc) => oc.column("pelanggan_id").doUpdateSet({ saldo_rp: saldo, diubah_pada: sekarang }))
    .execute();
  return saldo;
}

/**
 * Samakan status invoice, kuitansi, dan saldo pelanggan setelah pembayaran terverifikasi, baik satu per satu (TASK-037)
 * maupun tunai pelunasan yang ikut terverifikasi saat tutup kasir diverifikasi (TASK-118, N60). Hanya pesanan dari
 * penawaran yang punya invoice, kuitansi, dan saldo; penjualan kasir memakai struk.
 */
export async function samakanSesudahVerifikasi(trx: Trx, pembayaranId: readonly string[], pelakuId: string | null, sekarang: Date): Promise<void> {
  if (pembayaranId.length === 0) return;
  await terbitkanKuitansi(trx, pembayaranId, sekarang);
  const invoice = await trx
    .selectFrom("alokasi_pembayaran")
    .select("invoice_id")
    .distinct()
    .where("pembayaran_id", "in", [...pembayaranId])
    .execute();
  await perbaruiStatusInvoice(
    trx,
    invoice.map((i) => i.invoice_id),
    pelakuId,
    sekarang,
  );
  const pelanggan = await trx
    .selectFrom("pembayaran as b")
    .innerJoin("pesanan as p", "p.id", "b.pesanan_id")
    .select("p.pelanggan_id")
    .distinct()
    .where("b.id", "in", [...pembayaranId])
    .where("p.sumber", "=", "PENAWARAN")
    .execute();
  for (const { pelanggan_id } of pelanggan) {
    if (pelanggan_id !== null) await perbaruiSaldoPelanggan(trx, pelanggan_id, sekarang);
  }
}

/**
 * Kuitansi (BYR-01, N61): satu nomor `KWT` berurutan untuk tiap pembayaran pesanan proyek yang terverifikasi dan belum
 * bernomor, diambil di transaksi yang sama. Nomor tidak pernah dipakai ulang; PDF dibuat saat diunduh.
 */
async function terbitkanKuitansi(trx: Trx, pembayaranId: readonly string[], sekarang: Date): Promise<void> {
  const tanpaNomor = await trx
    .selectFrom("pembayaran as b")
    .innerJoin("pesanan as p", "p.id", "b.pesanan_id")
    .select("b.id")
    .where("b.id", "in", [...pembayaranId])
    .where("p.sumber", "=", "PENAWARAN")
    .where("b.jenis", "=", "PEMBAYARAN")
    .where("b.status", "=", "TERVERIFIKASI")
    .where("b.nomor_kuitansi", "is", null)
    .orderBy("b.dicatat_pada")
    .orderBy("b.id")
    .execute();
  for (const { id } of tanpaNomor) {
    const nomor = await ambilNomorDokumen(trx, "KWT", sekarang);
    await trx.updateTable("pembayaran").set({ nomor_kuitansi: nomor }).where("id", "=", id).execute();
  }
}
