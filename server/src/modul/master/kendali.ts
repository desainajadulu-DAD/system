import { bacaRilis } from "./rilis";
import { sql, type Kysely, type Transaction } from "kysely";
import { z } from "zod";
import type { Basisdata } from "@/db/skema";
import { buatGalat } from "@/umum/galat";
import { catatAudit } from "@/modul/audit/layanan";
import { tanggalWib } from "@/umum/waktu";
import { bacaAlur } from "./alur";
import { nilaiStok } from "./inventori";

const po = z.uuid(),
  referensi = z.string().trim().min(1).max(120);
export const kendali = z.strictObject({
  aksi: z.literal("KENDALI"),
  isi: z.discriminatedUnion("jenis", [
    z.strictObject({
      jenis: z.literal("OPNAME"),
      kode: z.string().trim().min(1).max(30),
      awal: z.int().nonnegative(),
      fisik: z.int().nonnegative(),
      referensi,
    }),
    z.strictObject({ jenis: z.literal("TEMPO"), po, tempo: z.iso.date(), referensi }),
    z.strictObject({ jenis: z.literal("BAYAR"), po, nominal: z.int().positive(), referensi }),
    z.strictObject({ jenis: z.literal("KOREKSI"), po, id: z.uuid(), referensi }),
  ]),
});
function tolak(pesan: string): never {
  throw buatGalat("VALIDASI_GAGAL", pesan);
}
type Utang = {
  id: string;
  nomor: string;
  mitra: string;
  nama: string;
  diterima: number;
  dibayar: number;
  tempo: string | null;
};
const daftarUtang = sql`SELECT p.id,p.nomor,r.nama mitra,b.nama,
 round(coalesce(t.jumlah,0)*p.harga_rp/1000)::float8 diterima,
 coalesce(c.dibayar,0)::float8 dibayar,c.tempo
 FROM pesanan_pembelian p JOIN referensi_master r ON r.id=p.pemasok_id JOIN bahan b ON b.id=p.bahan_id
 LEFT JOIN (SELECT d.po_id,sum(m.jumlah_mili) jumlah FROM detail_mutasi d JOIN mutasi_bahan m ON d.mutasi_id=m.id
 WHERE NOT EXISTS(SELECT FROM mutasi_bahan x WHERE x.balik_id=m.id) GROUP BY d.po_id)t ON t.po_id=p.id
 LEFT JOIN (SELECT po_id,sum(nominal_rp) dibayar,(array_agg(tempo::text ORDER BY dibuat_pada DESC) FILTER(WHERE tempo IS NOT NULL))[1] tempo
 FROM catatan_pemasok GROUP BY po_id)c ON c.po_id=p.id`;

export async function catatKendali(
  trx: Transaction<Basisdata>,
  d: z.infer<typeof kendali>["isi"],
  user: string,
): Promise<void> {
  let objek: string;
  if (d.jenis === "OPNAME") {
    const b = await trx
      .selectFrom("bahan")
      .select("id")
      .where("kode", "=", d.kode)
      .where("status", "=", "AKTIF")
      .forUpdate()
      .executeTakeFirst();
    if (!b) tolak("Bahan tidak aktif.");
    const saldo = (await sql<{ stok: string }>`SELECT ${nilaiStok(sql`${b.id}::uuid`)} stok`.execute(trx)).rows[0].stok;
    if (Number(saldo) !== d.awal) tolak("Stok berubah. Muat ulang lalu hitung ulang fisik.");
    objek = b.id;
    await sql`INSERT INTO opname_bahan(bahan_id,awal_mili,fisik_mili,alasan,dibuat_oleh) VALUES(${b.id},${d.awal},${d.fisik},${d.referensi},${user})`.execute(
      trx,
    );
  } else {
    objek = d.po;
    await sql`SELECT id FROM pesanan_pembelian WHERE id=${d.po} FOR UPDATE`.execute(trx);
    const p = (await sql<Utang>`${daftarUtang} WHERE p.id=${d.po}`.execute(trx)).rows.at(0);
    if (!p || !p.diterima) tolak("Pilih PO yang sudah diterima.");
    let nominal: number | null = null;
    if (d.jenis === "BAYAR") {
      if (d.nominal > p.diterima - p.dibayar) tolak("Pembayaran melebihi sisa tagihan.");
      nominal = d.nominal;
    } else if (d.jenis === "KOREKSI") {
      const asli = (
        await sql<{
          nilai: string;
        }>`SELECT nominal_rp nilai FROM catatan_pemasok x WHERE x.po_id=${p.id} AND x.id=${d.id} AND x.nominal_rp>0 AND NOT EXISTS(SELECT FROM catatan_pemasok y WHERE y.balik_id=x.id)`.execute(
          trx,
        )
      ).rows.at(0);
      if (!asli) tolak("Pembayaran tidak ditemukan atau sudah dibalik.");
      nominal = -Number(asli.nilai);
    }
    await sql`INSERT INTO catatan_pemasok(po_id,nominal_rp,tempo,referensi,balik_id,dibuat_oleh)
 VALUES(${p.id},${nominal},${d.jenis === "TEMPO" ? d.tempo : null},${d.referensi},${d.jenis === "KOREKSI" ? d.id : null},${user})`.execute(
      trx,
    );
  }
  await catatAudit(trx, {
    pelakuId: user,
    tindakan: "KENDALI_" + d.jenis,
    jenisObjek: d.jenis === "OPNAME" ? "BAHAN" : "PO",
    objekId: objek,
    dataSesudah: d,
  });
}
async function muat(db: Kysely<Basisdata>) {
  const alur = await bacaAlur(db, true);
  const { stok, laba } = alur;
  const hari = tanggalWib(new Date());
  const utang = (
    await sql<Utang>`${daftarUtang} WHERE t.jumlah>0 ORDER BY c.tempo NULLS LAST,p.nomor DESC`.execute(db)
  ).rows.map((p) => ({
    ...p,
    sisa: p.diterima - p.dibayar,
    terlambat: !!p.tempo && p.tempo < hari && p.diterima > p.dibayar,
  }));
  const riwayat = (
    await sql<{
      id: string;
      nomor: string;
      po: string;
      nominal: number | null;
      tempo: string | null;
      referensi: string;
      dibalik: boolean;
    }>`SELECT c.id,p.nomor,c.po_id po,c.nominal_rp::float8 nominal,c.tempo::text,c.referensi,EXISTS(SELECT FROM catatan_pemasok y WHERE y.balik_id=c.id) dibalik FROM catatan_pemasok c JOIN pesanan_pembelian p ON p.id=c.po_id ORDER BY c.dibuat_pada DESC`.execute(
      db,
    )
  ).rows;
  const opname = (
    await sql<{
      nama: string;
      satuan: string;
      awal: number;
      fisik: number;
      alasan: string;
      tanggal: string;
    }>`SELECT b.nama,s.kode satuan,o.awal_mili::float8 awal,o.fisik_mili::float8 fisik,o.alasan,to_char(o.dibuat_pada AT TIME ZONE 'Asia/Jakarta','DD Mon YYYY HH24:MI') tanggal FROM opname_bahan o JOIN bahan b ON b.id=o.bahan_id JOIN satuan s ON s.id=b.satuan_pakai_id ORDER BY o.dibuat_pada DESC LIMIT 100`.execute(
      db,
    )
  ).rows;
  const produk = (
    await sql<{
      kode: string;
      nama: string;
    }>`SELECT v.kode,p.nama||' · '||v.nama nama FROM varian_produk v JOIN produk p ON p.id=v.produk_id WHERE v.aktif AND p.status='AKTIF' ORDER BY p.nama,v.kode`.execute(
      db,
    )
  ).rows;
  const hpp = laba.map((x) => ({
    ...x,
    total: x.tenaga === null || x.lain === null ? null : x.bahan + x.tenaga + x.lain,
  }));
  return { stok, utang, riwayat, opname, produk, hpp, rilis: await bacaRilis(db, alur) };
}
export type KendaliData = Awaited<ReturnType<typeof muat>>;
export function dataKendali(db: Kysely<Basisdata>): Promise<KendaliData> {
  return muat(db);
}
