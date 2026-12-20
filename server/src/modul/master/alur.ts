import { randomUUID } from "node:crypto";
import { sql, type Transaction, type Kysely } from "kysely";
import { z } from "zod";
import type { Basisdata } from "@/db/skema";
import type { PelakuMaster } from "@/kontrak/master/kontrak";
import { buatGalat } from "@/umum/galat";
import { catatAudit } from "@/modul/audit/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { catatOperasi, inventori, hargaSegmen } from "./inventori";
import { segmen } from "./simulasi";

const id = z.uuid(),
  kode = z.string().trim().min(1).max(120),
  jumlah = z.int().positive().max(1e12),
  harga = z.int().positive(),
  rp = z.int().nonnegative().max(1e14);
export const alur = z.strictObject({
  aksi: z.literal("ALUR"),
  isi: z.discriminatedUnion("jenis", [
    z.strictObject({ jenis: z.literal("PAKAI"), id, kode, jumlah, harga }),
    z.strictObject({ jenis: z.literal("PO"), pemasok: id, kode, jumlah, harga }),
    z.strictObject({ jenis: z.literal("TERIMA"), id, jumlah }),
    z.strictObject({ jenis: z.literal("BATAS"), kode, minimum: z.int().min(0).max(1e12), target: jumlah }),
    z.strictObject({ jenis: z.literal("BIAYA"), id, tenaga: rp, lain: rp }),
    z.strictObject({ jenis: z.literal("SEGMEN"), id, segmen: z.enum(segmen) }),
  ]),
});
function gagal(p: string): never {
  throw buatGalat("VALIDASI_GAGAL", p);
}
const aktif = sql`NOT EXISTS(SELECT FROM mutasi_bahan r WHERE r.balik_id=m.id)`;
const bacaPO = sql`SELECT p.id,p.nomor,b.kode,b.nama,s.kode satuan,p.pemasok_id pemasok,f.nama mitra,
 p.jumlah_mili::float8 jumlah,p.harga_rp::float8 harga,coalesce(a.status,'DISETUJUI') status,
 (p.jumlah_mili-coalesce((SELECT sum(m.jumlah_mili) FROM detail_mutasi d JOIN mutasi_bahan m ON d.mutasi_id=m.id WHERE d.po_id=p.id AND ${aktif}),0))::float8 sisa
 FROM pesanan_pembelian p JOIN bahan b ON b.id=p.bahan_id JOIN satuan s ON s.id=b.satuan_pakai_id
 JOIN referensi_master f ON f.id=p.pemasok_id LEFT JOIN persetujuan a ON a.id=p.persetujuan_id`;
type PO = {
  id: string;
  nomor: string;
  kode: string;
  nama: string;
  satuan: string;
  pemasok: string;
  mitra: string;
  jumlah: number;
  harga: number;
  status: string;
  sisa: number;
};
export async function catatAlur(
  trx: Transaction<Basisdata>,
  d: z.infer<typeof alur>["isi"],
  u: PelakuMaster,
): Promise<void> {
  let objek: string;
  if ((d.jenis === "BIAYA" || d.jenis === "SEGMEN") && u.peran !== "OWNER") throw buatGalat("AKSES_DITOLAK");
  if (d.jenis === "BIAYA") {
    const p = await trx.selectFrom("pesanan").select("id").where("id", "=", d.id).forUpdate().executeTakeFirst();
    if (!p) gagal("Pesanan tidak ditemukan.");
    objek = d.id;
    await sql`INSERT INTO biaya_pesanan(pesanan_id,tenaga_rp,lainnya_rp,dibuat_oleh) VALUES(${d.id},${d.tenaga},${d.lain},${u.id})`.execute(
      trx,
    );
  } else if (d.jenis === "SEGMEN") {
    const p =
      await sql`UPDATE pelanggan SET segmen_pos=${d.segmen},diubah_oleh=${u.id},diubah_pada=now(),versi=versi+1 WHERE id=${d.id} AND dianonimkan_pada IS NULL`.execute(
        trx,
      );
    if (!p.numAffectedRows) gagal("Pelanggan tidak aktif.");
    objek = d.id;
  } else if (d.jenis === "BATAS") {
    if (d.target <= d.minimum) gagal("Target harus lebih tinggi dari minimum.");
    const b = await sql<{
      id: string;
    }>`UPDATE bahan SET minimum_mili=${d.minimum},target_mili=${d.target},diubah_oleh=${u.id},diubah_pada=now(),versi=versi+1 WHERE kode=${d.kode} AND status='AKTIF' RETURNING id`.execute(
      trx,
    );
    objek = b.rows.at(0)?.id ?? gagal("Bahan tidak aktif.");
  } else if (d.jenis === "TERIMA") {
    // Kunci sebelum membaca ulang sisa agar dua penerimaan tidak melampaui PO.
    await sql`SELECT id FROM pesanan_pembelian WHERE id=${d.id} FOR UPDATE`.execute(trx);
    const p = (await sql<PO>`${bacaPO} WHERE p.id=${d.id}`.execute(trx)).rows.at(0);
    if (p?.status !== "DISETUJUI" || d.jumlah > p.sisa) gagal("PO belum disetujui atau jumlah melebihi sisa.");
    objek = p.id;
    const m = await catatOperasi(
      trx,
      { aksi: "MUTASI", jumlah: d.jumlah, kode: p.kode, harga: p.harga, pemasok: p.pemasok, referensi: p.nomor },
      u.id,
    );
    await sql`INSERT INTO detail_mutasi(mutasi_id,po_id,harga_rp) VALUES(${m},${p.id},${p.harga})`.execute(trx);
  } else {
    const total = Number((BigInt(d.jumlah) * BigInt(d.harga) + BigInt(500)) / BigInt(1000));
    if (!Number.isSafeInteger(total) || total < 1) gagal("Nilai transaksi di luar batas rupiah.");
    if (d.jenis === "PAKAI") {
      const spk = await trx
        .selectFrom("spk")
        .select("nomor")
        .where("id", "=", d.id)
        .where("status", "=", "DIKERJAKAN")
        .forUpdate()
        .executeTakeFirst();
      if (!spk) gagal("Pilih SPK yang sedang dikerjakan.");
      objek = d.id;
      const m = await catatOperasi(
        trx,
        { aksi: "MUTASI", jumlah: -d.jumlah, kode: d.kode, harga: null, pemasok: null, referensi: spk.nomor },
        u.id,
      );
      await sql`INSERT INTO detail_mutasi(mutasi_id,spk_id,harga_rp) VALUES(${m},${d.id},${d.harga})`.execute(trx);
    } else {
      const b = (
        await sql<{
          id: string;
          nama: string;
          mitra: string;
          satuan: string;
        }>`SELECT b.id,b.nama,f.nama mitra,s.kode satuan FROM bahan b JOIN satuan s ON s.id=b.satuan_pakai_id JOIN referensi_master f ON f.id=${d.pemasok} WHERE b.kode=${d.kode} AND b.status='AKTIF' AND s.status='AKTIF' AND f.aktif AND f.jenis='PEMASOK' FOR SHARE`.execute(
          trx,
        )
      ).rows.at(0);
      if (!b) gagal("Pilih bahan dan pemasok aktif.");
      objek = randomUUID();
      const nomor = await ambilNomorDokumen(trx, "PBL", new Date());
      const a = await ajukanPersetujuan(trx, u, {
        jenis: "PO",
        nominalRp: total,
        ringkasan: "Pembelian " + nomor,
        rujukan: { jenis: "PO", id: objek, nomor },
        rincian: [
          { label: "Pemasok", nilai: b.mitra },
          { label: "Bahan", nilai: b.nama },
          { label: "Jumlah", nilai: String(d.jumlah / 1000) + " " + b.satuan },
          { label: "Harga satuan", nilai: "Rp " + String(d.harga) },
        ],
        lampiran: [],
      });
      await sql`INSERT INTO pesanan_pembelian(id,nomor,bahan_id,pemasok_id,jumlah_mili,harga_rp,persetujuan_id,dibuat_oleh) VALUES(${objek},${nomor},${b.id},${d.pemasok},${d.jumlah},${d.harga},${a.perluPersetujuan ? a.id : null},${u.id})`.execute(
        trx,
      );
    }
  }
  await catatAudit(trx, {
    tindakan: "MASTER_" + d.jenis,
    jenisObjek: d.jenis,
    objekId: objek,
    pelakuId: u.id,
    dataSesudah: d,
  });
}

type Laba = {
  id: string;
  nomor: string;
  nama: string | null;
  bersih: number;
  bahan: number;
  tenaga: number | null;
  lain: number | null;
};
async function muatAlur(db: Kysely<Basisdata>, owner: boolean) {
  const { saldo, pemasok } = await inventori(db);
  const po = (await sql<PO>`${bacaPO} ORDER BY p.dibuat_pada DESC`.execute(db)).rows;
  const batas = (
    await sql<{
      kode: string;
      minimum: number;
      target: number;
    }>`SELECT kode,minimum_mili::float8 minimum,target_mili::float8 target FROM bahan WHERE target_mili IS NOT NULL`.execute(
      db,
    )
  ).rows;
  const stok = saldo.map((b) => {
    const limit = batas.find((x) => x.kode === b.kode);
    const masuk = po.filter((p) => p.kode === b.kode && p.status === "DISETUJUI").reduce((n, p) => n + p.sisa, 0);
    const rendah = !!limit && b.stok <= limit.minimum;
    return { ...b, limit, masuk, rendah, beli: limit && rendah ? Math.max(0, limit.target - b.stok - masuk) : 0 };
  });
  const spk = await db
    .selectFrom("spk")
    .select(["id", "nomor", "jalur"])
    .where("status", "=", "DIKERJAKAN")
    .orderBy("nomor", "desc")
    .execute();
  const pakai = (
    await sql<{
      nomor: string;
      nama: string;
      satuan: string;
      jumlah: number;
      biaya: number;
    }>`SELECT s.nomor,b.nama,u.kode satuan,-m.jumlah_mili::float8 jumlah,round(-m.jumlah_mili::numeric*d.harga_rp/1000)::float8 biaya
 FROM detail_mutasi d JOIN mutasi_bahan m ON m.id=d.mutasi_id JOIN spk s ON s.id=d.spk_id JOIN bahan b ON b.id=m.bahan_id JOIN satuan u ON u.id=b.satuan_pakai_id WHERE ${aktif} ORDER BY m.dibuat_pada DESC LIMIT 50`.execute(
      db,
    )
  ).rows;
  const pelanggan = owner
    ? await db
        .selectFrom("pelanggan")
        .select(["id", "nama", "nama_usaha", "segmen_pos"])
        .where("dianonimkan_pada", "is", null)
        .orderBy("nama")
        .execute()
    : [];
  const tarif = owner ? await hargaSegmen(db) : [];
  const laba = owner
    ? (
        await sql<Laba>`SELECT p.id,p.nomor,p.nama_pelanggan nama,
 (least(p.total_rp,coalesce(t.bayar,0))-coalesce(r.refund,0))::float8 bersih,
 coalesce(k.biaya,0)::float8 bahan,c.tenaga_rp::float8 tenaga,c.lainnya_rp::float8 lain
 FROM pesanan p
 LEFT JOIN (SELECT b.pesanan_id,sum(b.nominal_rp) bayar FROM pembayaran b
 WHERE b.jenis='PEMBAYARAN' AND b.status='TERVERIFIKASI' AND NOT EXISTS(SELECT FROM pembayaran x WHERE x.jenis='DIBALIK' AND x.merujuk_id=b.id) GROUP BY b.pesanan_id)t ON t.pesanan_id=p.id
 LEFT JOIN (SELECT pesanan_id,sum(nominal_usulan_rp) refund FROM refund WHERE ditransfer_pada IS NOT NULL GROUP BY pesanan_id)r ON r.pesanan_id=p.id
 LEFT JOIN (SELECT s.pesanan_id,sum(round(-m.jumlah_mili::numeric*d.harga_rp/1000)) biaya FROM detail_mutasi d JOIN mutasi_bahan m ON m.id=d.mutasi_id JOIN spk s ON s.id=d.spk_id WHERE ${aktif} GROUP BY s.pesanan_id)k ON k.pesanan_id=p.id
 LEFT JOIN (SELECT DISTINCT ON(pesanan_id) * FROM biaya_pesanan ORDER BY pesanan_id,dibuat_pada DESC)c ON c.pesanan_id=p.id
 ORDER BY p.dibuat_pada DESC`.execute(db)
      ).rows
    : [];
  return { stok, pemasok, po, spk, pakai, pelanggan, tarif, laba, owner };
}
export type DataAlur = Awaited<ReturnType<typeof muatAlur>>;

export function bacaAlur(db: Kysely<Basisdata>, owner: boolean): Promise<DataAlur> {
  return muatAlur(db, owner);
}
