import { sql, type RawBuilder, type Transaction, type Kysely } from "kysely";
import { z } from "zod";
import type { Basisdata } from "@/db/skema";
import { buatGalat } from "@/umum/galat";
import { catatAudit } from "@/modul/audit/layanan";
import { normalisasiNomorWhatsApp } from "@/komponen/tautan-whatsapp";
import { skemaBiaya, hitungBiaya } from "./biaya";
import { bacaRiwayatHarga } from "./baca-harga";
import { hargaBerlaku } from "./katalog";
import { tanggalWib } from "@/umum/waktu";
import type { Tarif } from "./simulasi";

const teks = z.string().trim().min(1).max(120);
const rp = z.int().positive();
export const pemasokBaru = z.strictObject({ aksi: z.literal("PEMASOK"), nama: teks, nomor: teks.nullable() });
export const mutasi = z.strictObject({
  aksi: z.literal("MUTASI"),
  kode: teks,
  jumlah: z
    .int()
    .min(-1e12)
    .max(1e12)
    .refine((n) => n !== 0),
  pemasok: z.uuid().nullable(),
  harga: rp.nullable(),
  referensi: teks,
});
export const pembalik = z.strictObject({ aksi: z.literal("BALIK"), id: z.uuid(), referensi: teks });
export const tarifBaru = z.strictObject({
  aksi: z.literal("TARIF"),
  varian: teks,
  segmen: z.enum(["Reseller", "Grosir"]),
  minimum: z.int().positive().max(2147483647),
  harga: rp.nullable(),
});
type Perintah = z.infer<typeof pemasokBaru | typeof mutasi | typeof pembalik | typeof tarifBaru>;
function tolak(pesan: string): never {
  throw buatGalat("VALIDASI_GAGAL", pesan);
}
export function nilaiStok(id: RawBuilder<unknown>): RawBuilder<unknown> {
  return sql`(coalesce((SELECT sum(jumlah_mili) FROM mutasi_bahan WHERE bahan_id=${id}),0)
     + coalesce((SELECT sum(fisik_mili-awal_mili) FROM opname_bahan WHERE bahan_id=${id}),0))`;
}
export async function catatOperasi(trx: Transaction<Basisdata>, d: Perintah, user: string): Promise<string> {
  let id: string;
  if (d.aksi === "PEMASOK") {
    const nomor = d.nomor ? normalisasiNomorWhatsApp(d.nomor) : null;
    if (d.nomor && !nomor) tolak("Nomor WhatsApp tidak valid.");
    const r = await sql<{
      id: string;
    }>`INSERT INTO referensi_master(jenis,jalur,nama,nomor_wa) VALUES('PEMASOK','BERSAMA',${d.nama},${nomor})
 ON CONFLICT(jenis,jalur,lower(induk),lower(nama)) DO UPDATE SET nomor_wa=excluded.nomor_wa,aktif=true RETURNING id`.execute(
      trx,
    );
    id = r.rows[0].id;
  } else if (d.aksi === "TARIF") {
    const v = await trx
      .selectFrom("varian_produk")
      .select("id")
      .where("kode", "=", d.varian)
      .where("aktif", "=", true)
      .forUpdate()
      .executeTakeFirst();
    if (!v) tolak("Pilih varian aktif.");
    id = (
      await trx
        .insertInto("tarif_segmen")
        .values({
          varian_id: v.id,
          segmen: d.segmen,
          minimum: d.minimum,
          harga_rp: d.harga?.toString() ?? null,
          dibuat_oleh: user,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
    ).id;
  } else {
    const asli =
      d.aksi === "BALIK"
        ? await trx
            .selectFrom("mutasi_bahan")
            .selectAll()
            .where("id", "=", d.id)
            .where("balik_id", "is", null)
            .executeTakeFirst()
        : undefined;
    if (d.aksi === "BALIK" && !asli) tolak("Mutasi asal tidak ditemukan.");
    if (asli) {
      // Urutan kunci sama dengan penerimaan PO agar pembayaran dan pembalikan tidak bersilangan.
      const po = (await sql<{id:string}>`SELECT p.id FROM pesanan_pembelian p JOIN detail_mutasi d ON d.po_id=p.id WHERE d.mutasi_id=${asli.id} FOR UPDATE OF p`.execute(trx)).rows.at(0);
      if (po && (await sql`SELECT 1 FROM catatan_pemasok WHERE po_id=${po.id} HAVING sum(nominal_rp)>0`.execute(trx)).rows.length)
        tolak("Balik pembayaran pemasok terlebih dahulu sebelum membalik penerimaan.");
    }
    const bahan = await trx
      .selectFrom("bahan")
      .select("id")
      .where(d.aksi === "MUTASI" ? "kode" : "id", "=", d.aksi === "MUTASI" ? d.kode : (asli?.bahan_id ?? ""))
      .where("status", "=", "AKTIF")
      .forUpdate()
      .executeTakeFirst();
    if (!bahan) tolak("Bahan tidak aktif.");
    if (asli && (await trx.selectFrom("mutasi_bahan").select("id").where("balik_id", "=", asli.id).executeTakeFirst()))
      tolak("Mutasi sudah dibalik.");
    const jumlah = d.aksi === "MUTASI" ? d.jumlah : -Number(asli?.jumlah_mili);
    if (d.aksi === "MUTASI") {
      if (jumlah > 0) {
        if (
          !d.harga ||
          !d.pemasok ||
          !(await trx
            .selectFrom("referensi_master")
            .select("id")
            .where("id", "=", d.pemasok)
            .where("jenis", "=", "PEMASOK")
            .where("aktif", "=", true)
            .executeTakeFirst())
        )
          tolak("Pilih pemasok aktif dan harga beli.");
      } else if (d.harga || d.pemasok) tolak("Pemakaian tidak memiliki harga beli atau pemasok.");
    }
    const saldo = await sql<{
      nilai: string;
    }>`SELECT ${nilaiStok(sql`${bahan.id}::uuid`)}::text nilai`.execute(trx);
    const akhir = Number(saldo.rows[0].nilai) + jumlah;
    if (!Number.isSafeInteger(akhir) || akhir < 0) tolak("Saldo stok tidak cukup atau melebihi batas.");
    id = (
      await trx
        .insertInto("mutasi_bahan")
        .values({
          bahan_id: bahan.id,
          referensi: d.referensi,
          jumlah_mili: String(jumlah),
          pemasok_id: d.aksi === "MUTASI" ? d.pemasok : null,
          harga_rp: d.aksi === "MUTASI" ? (d.harga?.toString() ?? null) : null,
          balik_id: asli?.id ?? null,
          dibuat_oleh: user,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
    ).id;
  }
  await catatAudit(trx, {
    pelakuId: user,
    tindakan: "MASTER_" + d.aksi,
    jenisObjek: d.aksi === "BALIK" ? "MUTASI" : d.aksi,
    objekId: id,
    dataSesudah: d,
  });
  return id;
}

export type Saldo = { tercatat: boolean; kode: string; nama: string; satuan: string; stok: number; harga: number | null };
export type Gerak = {
  id: string;
  kode: string;
  nama: string;
  pemasok: string | null;
  jumlah: number;
  harga: number | null;
  referensi: string;
  pada: Date;
  balik: boolean;
  dibalik: boolean;
};
export type Pemasok = { id: string; nama: string; nomor: string | null };
export type Inventori = { saldo: Saldo[]; riwayat: Gerak[]; pemasok: Pemasok[] };
export async function saldoBahan(db: Kysely<Basisdata>): Promise<Saldo[]> {
  return (
    await sql<Saldo>`SELECT b.kode,b.nama,s.kode satuan,
 (EXISTS (SELECT FROM opname_bahan WHERE bahan_id=b.id) OR EXISTS (
   SELECT FROM mutasi_bahan m WHERE m.bahan_id=b.id AND m.balik_id IS NULL
   AND NOT EXISTS (SELECT FROM mutasi_bahan r WHERE r.balik_id=m.id)
 )) AS tercatat,
 ${nilaiStok(sql`b.id`)}::float8 stok,
 (SELECT m.harga_rp::float8 FROM mutasi_bahan m WHERE m.bahan_id=b.id AND m.harga_rp IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM mutasi_bahan r WHERE r.balik_id=m.id) ORDER BY m.dibuat_pada DESC LIMIT 1) harga
 FROM bahan b JOIN satuan s ON s.id=b.satuan_pakai_id WHERE b.status='AKTIF' AND s.status='AKTIF' ORDER BY b.nama`.execute(
      db,
    )
  ).rows;
}
export async function inventori(db: Kysely<Basisdata>): Promise<Inventori> {
  const pemasok = await db
    .selectFrom("referensi_master")
    .select(["id", "nama", "nomor_wa as nomor"])
    .where("jenis", "=", "PEMASOK")
    .where("aktif", "=", true)
    .orderBy("nama")
    .execute();
  const riwayat = (
    await sql<Gerak>`SELECT m.id,b.kode,b.nama,p.nama pemasok,m.jumlah_mili::float8 jumlah,m.harga_rp::float8 harga,m.referensi,m.dibuat_pada pada,
 m.balik_id IS NOT NULL balik,r.id IS NOT NULL dibalik FROM mutasi_bahan m JOIN bahan b ON b.id=m.bahan_id
 LEFT JOIN referensi_master p ON p.id=m.pemasok_id LEFT JOIN mutasi_bahan r ON r.balik_id=m.id ORDER BY m.dibuat_pada DESC`.execute(
      db,
    )
  ).rows;
  return { pemasok, riwayat, saldo: await saldoBahan(db) };
}

export type ItemSimulasi = {
  varian: string;
  nama: string;
  hpp: number | null;
  moq: number | null;
  kelipatan: number | null;
  tarif: Tarif[];
};
export async function hargaSegmen(db: Kysely<Basisdata>, kode?: string): Promise<Tarif[]> {
  return (
    await sql<Tarif>`SELECT * FROM (SELECT DISTINCT ON(t.varian_id,t.segmen,t.minimum) v.kode varian,t.segmen,t.minimum,t.harga_rp::float8 harga
 FROM tarif_segmen t JOIN varian_produk v ON v.id=t.varian_id JOIN produk p ON p.id=v.produk_id
 WHERE v.aktif ${kode ? sql`AND p.kode=${kode}` : sql``} ORDER BY t.varian_id,t.segmen,t.minimum,t.dibuat_pada DESC) a WHERE harga IS NOT NULL`.execute(
      db,
    )
  ).rows;
}
export async function daftarSimulasi(db: Kysely<Basisdata>): Promise<ItemSimulasi[]> {
  const harga = await bacaRiwayatHarga(db);
  const segmen = await hargaSegmen(db);
  const tanggal = tanggalWib(new Date());
  const data = await sql<{
    id: string;
    nama: string;
    varian: string;
    moq: number | null;
    kelipatan: number | null;
    isi: unknown;
  }>`SELECT p.id,p.nama||' · '||v.nama nama,v.kode varian,v.moq,v.kelipatan,
 (SELECT isi FROM versi_bom WHERE produk_id=p.id AND disetujui_pada IS NOT NULL AND isi->>'varian'=v.kode ORDER BY nomor_versi DESC LIMIT 1) isi
 FROM produk p JOIN varian_produk v ON v.produk_id=p.id WHERE v.aktif ORDER BY v.kode`.execute(db);
  return data.rows.map(({ id, nama, varian, moq, kelipatan, isi }) => {
    const retail = hargaBerlaku(harga.get(id) ?? [], tanggal)?.tingkat.filter((t) => t.idVarian === varian) ?? [];
    return {
      nama,
      varian,
      moq,
      kelipatan,
      hpp: isi ? hitungBiaya(skemaBiaya.parse(isi)).hppRp : null,
      tarif: [
        ...segmen.filter((t) => t.varian === varian),
        ...retail.map((t) => ({
          varian,
          segmen: "Retail" as const,
          minimum: t.jumlahMin,
          maksimum: t.jumlahMaks,
          harga: t.hargaRp,
        })),
      ],
    };
  });
}
