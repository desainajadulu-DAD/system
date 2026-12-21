import { rilis, catatRilis, jagaLokasi } from "./rilis";
import { kendali, catatKendali } from "./kendali";
import { alur, catatAlur } from "./alur";
import { pemasokBaru, mutasi, pembalik, tarifBaru, catatOperasi } from "./inventori";
import { sql, type Kysely, type Transaction } from "kysely";
import { z } from "zod";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { skemaJalurProduk, type PelakuMaster } from "@/kontrak/master/kontrak";
import { buatGalat } from "@/umum/galat";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { bolehKelolaKatalog } from "./katalog";
import { hitungBiaya, skemaBiaya } from "./biaya";

const nama = z.string().trim().min(1).max(120);
const kode = z.string().regex(/^[PW]\d{2}$/);
const jenis = z.enum(["KATEGORI", "MESIN", "FINISHING", "PEMASOK", "GUDANG", "RAK", "AREA"]);
const produkBaru = z.strictObject({
  nama,
  jalur: skemaJalurProduk,
  kategori: nama,
  subkategori: nama.nullable(),
  sumber: kode.nullable(),
});
export const skemaOperasi = z.strictObject({
  kunciIdempotensi: z.uuid(),
  data: z.discriminatedUnion("aksi", [
    alur,
    kendali,
    rilis,
    pemasokBaru,
    mutasi,
    pembalik,
    tarifBaru,
    z.strictObject({
      aksi: z.literal("BAHAN"),
      kode: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z][A-Z0-9-]{1,29}$/),
      nama,
      satuan: nama,
    }),
    z.strictObject({ aksi: z.literal("PRODUK"), produk: z.array(produkBaru).min(1).max(99) }),
    z.strictObject({
      aksi: z.literal("REFERENSI"),
      jenis,
      nama,
      jalur: skemaJalurProduk.or(z.literal("BERSAMA")),
      induk: nama.nullable(),
      aktif: z.boolean(),
    }),
    z.strictObject({ aksi: z.literal("BOM"), kode, biaya: skemaBiaya }),
    z.strictObject({ aksi: z.literal("SETUJUI"), kode, versi: z.int().positive() }),
  ]),
});
type Trx = Transaction<Basisdata>;
type Referensi = { jenis: string; nama: string; jalur: string; induk: string; aktif: boolean };

export type Bahan = { nama: string; kode: string; satuan: string };
export async function bahanAktif(db: Kysely<Basisdata>): Promise<Bahan[]> {
  return db
    .selectFrom("bahan as b")
    .innerJoin("satuan as s", "s.id", "b.satuan_pakai_id")
    .select(["b.nama", "b.kode", "s.kode as satuan"])
    .where("b.status", "=", "AKTIF")
    .where("s.status", "=", "AKTIF")
    .orderBy("b.nama")
    .execute();
}
export async function referensi(db: Kysely<Basisdata>): Promise<Referensi[]> {
  return (
    await sql<Referensi>`
    SELECT jenis,nama,jalur,induk,aktif FROM referensi_master
    UNION SELECT 'KATEGORI',kategori,jalur,'',true FROM produk
    UNION SELECT 'KATEGORI',subkategori,jalur,kategori,true FROM produk WHERE subkategori IS NOT NULL
    ORDER BY 3,1,4,2`.execute(db)
  ).rows;
}

export async function biayaProduk(
  db: Kysely<Basisdata>,
  kodeProduk: string,
): Promise<
  ({ versi: number; disetujui: boolean; isi: z.infer<typeof skemaBiaya> } & ReturnType<typeof hitungBiaya>)[]
> {
  return (
    await sql<{ versi: number; isi: unknown; disetujui: boolean }>`
    SELECT b.nomor_versi AS versi,b.isi,b.disetujui_pada IS NOT NULL AS disetujui
    FROM versi_bom b JOIN produk p ON p.id=b.produk_id WHERE p.kode=${kode.parse(kodeProduk)}
    ORDER BY b.nomor_versi DESC`.execute(db)
  ).rows.map((b) => {
    const isi = skemaBiaya.parse(b.isi);
    return { ...b, isi, ...hitungBiaya(isi) };
  });
}

function tolak(pesan: string): never {
  throw buatGalat("VALIDASI_GAGAL", pesan);
}

export async function cekKategori(
  trx: Trx,
  p: Pick<z.infer<typeof produkBaru>, "jalur" | "kategori" | "subkategori">,
): Promise<void> {
  await sql`SELECT pg_advisory_xact_lock(hashtext('dad-master-katalog'))`.execute(trx);
  const ditutup = await sql`SELECT 1 FROM referensi_master WHERE jenis='KATEGORI' AND jalur=${p.jalur} AND NOT aktif
    AND ((induk='' AND lower(nama)=lower(${p.kategori})) OR
    (lower(induk)=lower(${p.kategori}) AND lower(nama)=lower(${p.subkategori}::text)))`.execute(trx);
  if (ditutup.rows.length) tolak("Kategori sudah dinonaktifkan.");
}

async function buatDraf(trx: Trx, p: z.infer<typeof produkBaru>, pengguna: string) {
  const awalan = p.jalur === "CETAK" ? "P" : "W";
  const asal = p.sumber
    ? await trx.selectFrom("produk").selectAll().where("kode", "=", p.sumber).forUpdate().executeTakeFirst()
    : null;
  if (p.sumber && asal?.jalur !== p.jalur) tolak("Produk asal harus tersedia di divisi yang sama.");
  await cekKategori(trx, p);
  const sama = await sql`SELECT 1 FROM produk WHERE jalur=${p.jalur} AND lower(nama)=lower(${p.nama}) LIMIT 1`.execute(
    trx,
  );
  if (sama.rows.length) tolak("Nama produk sudah dipakai di divisi ini.");
  const baru = (
    await sql<{ kode: string }>`SELECT calon AS kode FROM (
    SELECT ${awalan}::text || lpad(i::text,2,'0') AS calon FROM generate_series(1,99) AS i
  ) s WHERE NOT EXISTS (SELECT 1 FROM produk WHERE kode=calon) ORDER BY calon LIMIT 1`.execute(trx)
  ).rows.at(0);
  if (!baru) tolak("Semua kode dua digit di divisi ini sudah terpakai.");
  const hasil = await trx
    .insertInto("produk")
    .values({
      kode: baru.kode,
      nama: p.nama,
      kategori: p.kategori,
      subkategori: p.subkategori,
      jalur: p.jalur,
      satuan_jual_id: asal?.satuan_jual_id ?? null,
      satuan_produksi_id: asal?.satuan_produksi_id ?? null,
      satuan_pembelian_id: asal?.satuan_pembelian_id ?? null,
      estimasi_min: asal?.estimasi_min ?? null,
      estimasi_maks: asal?.estimasi_maks ?? null,
      estimasi_satuan: asal?.estimasi_satuan ?? null,
      catatan_sumber: asal ? "Duplikat " + asal.kode : null,
      dibuat_oleh: pengguna,
      diubah_oleh: pengguna,
      status: "DRAF",
      boleh_kasir: false,
      wajib_catatan_kasir: asal?.wajib_catatan_kasir ?? false,
      perlu_dikerjakan_kasir: asal?.perlu_dikerjakan_kasir ?? false,
    })
    .returning(["id", "kode"])
    .executeTakeFirstOrThrow();
  const varian = asal
    ? await trx
        .selectFrom("varian_produk")
        .select(["nama", "spesifikasi", "moq", "kelipatan", "aktif", "urutan"])
        .where("produk_id", "=", asal.id)
        .execute()
    : [{ nama: "Varian utama", urutan: 1, aktif: true, spesifikasi: null, moq: null, kelipatan: null }];
  await trx
    .insertInto("varian_produk")
    .values(
      varian.map((v) => ({
        ...v,
        produk_id: hasil.id,
        kode: hasil.kode + "-V" + String(v.urutan),
        dibuat_oleh: pengguna,
        diubah_oleh: pengguna,
      })),
    )
    .execute();
  if (asal) {
    await sql`INSERT INTO versi_bom(produk_id,nomor_versi,isi,dibuat_oleh)
      SELECT ${hasil.id}, row_number() over(order by nomor_versi),
        jsonb_set(isi,'{varian}',to_jsonb(${hasil.kode}::text || substr(isi->>'varian',4))),${pengguna}
      FROM (SELECT DISTINCT ON (isi->>'varian') isi,nomor_versi FROM versi_bom
        WHERE produk_id=${asal.id} AND disetujui_pada IS NOT NULL ORDER BY isi->>'varian',nomor_versi DESC) t`.execute(
      trx,
    );
    await sql`INSERT INTO produk_toko(produk_id,ringkasan,deskripsi,kebutuhan_berkas,dibuat_oleh,diubah_oleh)
      SELECT ${hasil.id},ringkasan,deskripsi,kebutuhan_berkas,${pengguna},${pengguna} FROM produk_toko WHERE produk_id=${asal.id}`.execute(
      trx,
    );
  }
  return hasil;
}

export async function kelolaMaster(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  input: unknown,
): Promise<{ kodeBaru: string[] }> {
  const isi = skemaOperasi.parse(input);
  const data = isi.data;
  if (
    !bolehKelolaKatalog(pelaku.peran) ||
    (pelaku.peran !== "OWNER" &&
      (data.aksi === "RILIS" || data.aksi === "KENDALI" || data.aksi === "BOM" || data.aksi === "SETUJUI" || data.aksi === "TARIF" || data.aksi === "BALIK"))
  )
    throw buatGalat("AKSES_DITOLAK");
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      {
        kunci: isi.kunciIdempotensi,
        penggunaId: pelaku.id,
        endpoint: "kelolaMaster",
        isi,
      },
      async () => {
        const kodeBaru: string[] = [];
        if (data.aksi === "PRODUK" || data.aksi === "REFERENSI") {
          await sql`SELECT pg_advisory_xact_lock(hashtext('dad-master-katalog'))`.execute(trx);
        }
        if (data.aksi === "RILIS") {
          await catatRilis(trx, data.isi, pelaku.id);
        } else if (data.aksi === "KENDALI") {
          await catatKendali(trx, data.isi, pelaku.id);
        } else if (data.aksi === "ALUR") {
          await catatAlur(trx, data.isi, pelaku);
        } else if (data.aksi === "MUTASI" || data.aksi === "BALIK" || data.aksi === "TARIF" || data.aksi === "PEMASOK") {
          await catatOperasi(trx, data, pelaku.id);
        } else if (data.aksi === "PRODUK") {
          for (const p of data.produk) {
            const hasil = await buatDraf(trx, p, pelaku.id);
            kodeBaru.push(hasil.kode);
            await catatAudit(trx, {
              pelakuId: pelaku.id,
              tindakan: "PRODUK_DIBUAT",
              jenisObjek: "PRODUK",
              objekId: hasil.id,
              dataSesudah: { ...p, kode: hasil.kode },
            });
          }
        } else if (data.aksi === "BAHAN") {
          const satuan = await trx
            .selectFrom("satuan")
            .select("id")
            .where("kode", "=", data.satuan)
            .where("status", "=", "AKTIF")
            .executeTakeFirst();
          if (!satuan) tolak("Pilih satuan pakai aktif.");
          const b = await trx
            .insertInto("bahan")
            .values({
              kode: data.kode,
              nama: data.nama,
              satuan_pakai_id: satuan.id,
              dibuat_oleh: pelaku.id,
              diubah_oleh: pelaku.id,
            })
            .onConflict((oc) => oc.column("kode").doNothing())
            .returning("id")
            .executeTakeFirst();
          if (!b) tolak("Kode bahan sudah digunakan.");
          await catatAudit(trx, {
            pelakuId: pelaku.id,
            tindakan: "BAHAN_DIBUAT",
            jenisObjek: "BAHAN",
            objekId: b.id,
            dataSesudah: data,
          });
        } else if (data.aksi === "REFERENSI") {
          if ((data.jenis === "KATEGORI") === (data.jalur === "BERSAMA")) tolak("Periksa divisi referensi.");
          if (!data.aktif && (data.jenis === "GUDANG" || data.jenis === "RAK")) await jagaLokasi(trx,data.jenis,data.nama);
          if (data.induk && data.aktif) {
            const daftar = await referensi(trx);
            if (
              !daftar.some(
                (r) => r.jenis === "KATEGORI" && r.jalur === data.jalur && !r.induk && r.aktif && r.nama === data.induk,
              )
            )
              tolak("Pilih kategori utama yang aktif.");
          }
          if (!data.aktif && data.jenis === "KATEGORI") {
            if (
              !data.induk &&
              (await referensi(trx)).some((r) => r.jalur === data.jalur && r.aktif && r.induk === data.nama)
            )
              tolak("Nonaktifkan subkategori terlebih dahulu.");
            const dipakai = await sql`SELECT 1 FROM produk WHERE jalur=${data.jalur} AND
          (lower(kategori)=lower(${data.nama}) OR lower(subkategori)=lower(${data.nama})) LIMIT 1`.execute(trx);
            if (dipakai.rows.length) tolak("Kategori masih dipakai produk.");
          }
          await sql`INSERT INTO referensi_master(jenis,jalur,nama,induk,aktif)
        VALUES(${data.jenis},${data.jalur},${data.nama},${data.induk ?? ""},${data.aktif})
        ON CONFLICT(jenis,jalur,lower(induk),lower(nama)) DO UPDATE SET aktif=excluded.aktif`.execute(trx);
          await catatAudit(trx, {
            pelakuId: pelaku.id,
            tindakan: "REFERENSI_DIATUR",
            jenisObjek: "MASTER",
            dataSesudah: data,
          });
        } else {
          const p = await trx
            .selectFrom("produk")
            .select("id")
            .where("kode", "=", data.kode)
            .forUpdate()
            .executeTakeFirstOrThrow();
          if (data.aksi === "BOM") {
            const v = await trx
              .selectFrom("varian_produk")
              .select("id")
              .where("produk_id", "=", p.id)
              .where("kode", "=", data.biaya.varian)
              .where("aktif", "=", true)
              .executeTakeFirst();
            if (!v) tolak("Varian tidak aktif atau berbeda produk.");
            hitungBiaya(data.biaya);
            await sql`INSERT INTO versi_bom(produk_id,nomor_versi,isi,dibuat_oleh)
          SELECT ${p.id},coalesce(max(nomor_versi),0)+1,${JSON.stringify(data.biaya)}::jsonb,${pelaku.id}
          FROM versi_bom WHERE produk_id=${p.id}`.execute(trx);
          } else {
            const hasil = await sql`UPDATE versi_bom b SET disetujui_oleh=${pelaku.id},disetujui_pada=now()
          WHERE produk_id=${p.id} AND nomor_versi=${data.versi} AND disetujui_pada IS NULL
          AND EXISTS (SELECT FROM varian_produk a WHERE a.produk_id=b.produk_id AND a.kode=b.isi->>'varian' AND a.aktif)
          AND NOT EXISTS (SELECT FROM versi_bom v WHERE v.produk_id=b.produk_id AND v.nomor_versi>b.nomor_versi
            AND v.isi->>'varian'=b.isi->>'varian') RETURNING id`.execute(trx);
            if (!hasil.rows.length) tolak("Pilih draf terbaru untuk varian aktif.");
          }
          await catatAudit(trx, {
            pelakuId: pelaku.id,
            tindakan: data.aksi === "BOM" ? "BOM_DIBUAT" : "BOM_DISETUJUI",
            jenisObjek: "PRODUK",
            objekId: p.id,
            dataSesudah: { kode: data.kode, aksi: data.aksi },
          });
        }
        return { kodeBaru };
      },
    ),
  );
}
