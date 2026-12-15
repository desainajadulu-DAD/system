import {sql} from "kysely";
import {cekKategori} from "./operasional";
import type { Kysely, Transaction } from "kysely";
import type { z } from "zod";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import {
  skemaPermintaanKonfirmasi,
  skemaPermintaanUbahProduk,
  skemaPermintaanUbahStatus,
  skemaProduk,
  type DetailProduk,
  type PelakuMaster,
  type Produk,
  type RingkasanProduk,
  type UsulanHarga,
} from "@/kontrak/master/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { GalatToko } from "@/modul/toko/galat";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { bacaRiwayatHarga } from "./baca-harga";
import { detailProduk, konfirmasiButir, ringkasProduk, ubahProduk, ubahStatus } from "./katalog";

/**
 * Layanan master produk (TASK-020; F-018; MST-02, MST-03, MST-09; keputusan N30).
 *
 * Aturan bisnis tidak ditulis ulang di sini: produk dibaca dari basis data dalam bentuk kontrak, aturan murni
 * `./katalog.ts` (sama dengan layar TASK-023) menghasilkan produk baru, lalu selisihnya disimpan. Setiap perubahan
 * memakai kunci idempotensi dan tercatat di jejak audit, dalam satu transaksi dengan baris produk terkunci.
 * Harga dan riwayatnya dibaca dari `daftar_harga` (TASK-021); produk tanpa harga disetujui = "harga lewat penawaran".
 */

export interface OpsiMaster {
  /** Waktu server; bisa diganti di tes. */
  sekarang?: Date;
  /** Nama perangkat untuk jejak audit. */
  perangkat?: string | null;
}

type Koneksi = Kysely<Basisdata> | Transaction<Basisdata>;

/** Galat aturan murni (GalatToko) menjadi galat aplikasi agar dijawab dengan kode dan pesannya, bukan 500. */
export function jalankanAturan<T>(aturan: () => T): T {
  try {
    return aturan();
  } catch (galat) {
    if (galat instanceof GalatToko) throw buatGalat(galat.kode, galat.message);
    throw galat;
  }
}

export interface BarisProduk {
  id: string;
  versi: number;
  produk: Produk;
}

/** Baca produk dalam bentuk kontrak. `kode` kosong berarti semua produk, urut kode. */
export async function bacaProduk(db: Koneksi, kode?: string, kunci = false): Promise<BarisProduk[]> {
  let kueri = db
    .selectFrom("produk as p")
    .leftJoin("satuan as sj", "sj.id", "p.satuan_jual_id")
    .leftJoin("satuan as sp", "sp.id", "p.satuan_produksi_id")
    .leftJoin("satuan as sb", "sb.id", "p.satuan_pembelian_id")
    .select([
      "p.id",
      "p.versi",
      "p.kode",
      "p.nama",
      "p.kategori",
      "p.subkategori",
      "p.jalur",
      "p.estimasi_min",
      "p.estimasi_maks",
      "p.estimasi_satuan",
      "p.boleh_kasir",
      "p.wajib_catatan_kasir",
      "p.perlu_dikerjakan_kasir",
      "p.status",
      "p.catatan_sumber",
      "p.diubah_pada",
      "sj.kode as satuan_jual",
      "sp.kode as satuan_produksi",
      "sb.kode as satuan_pembelian",
    ])
    .orderBy("p.kode");
  if (kode !== undefined) kueri = kueri.where("p.kode", "=", kode);
  if (kunci) kueri = kueri.forUpdate("p");
  const produk = await kueri.execute();
  if (produk.length === 0) return [];
  const id = produk.map((p) => p.id);

  const varian = await db
    .selectFrom("varian_produk")
    .select(["produk_id", "kode", "nama", "spesifikasi", "moq", "kelipatan", "aktif"])
    .where("produk_id", "in", id)
    .orderBy("produk_id")
    .orderBy("urutan")
    .execute();
  const konfirmasi = await db
    .selectFrom("konfirmasi_produk as k")
    .innerJoin("pengguna as u", "u.id", "k.dibuat_oleh")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "u.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select(["k.produk_id", "k.butir", "k.dibuat_pada", "u.id as pengguna_id", "u.nama", "r.kode as peran"])
    .where("k.produk_id", "in", id)
    .execute();
  const urutanButir = ["KONVERSI", "BOM", "HPP", "UJI_DOKUMEN"];
  // Produk yang pernah dipakai transaksi hanya dinonaktifkan, tidak dihapus (CLAUDE.md bagian 6).
  const terpakai = new Set(
    (await db.selectFrom("item_pesanan").select("produk_id").distinct().where("produk_id", "in", id).execute()).map((i) => i.produk_id),
  );

  return produk.map((p) => ({
    id: p.id,
    versi: p.versi,
    produk: skemaProduk.parse({
      kode: p.kode,
      nama: p.nama,
      kategori: p.kategori,
      subkategori: p.subkategori,
      jalur: p.jalur,
      satuanJual: p.satuan_jual,
      satuanProduksi: p.satuan_produksi,
      satuanPembelian: p.satuan_pembelian,
      estimasi:
        p.estimasi_min === null || p.estimasi_maks === null || p.estimasi_satuan === null
          ? null
          : { min: p.estimasi_min, maks: p.estimasi_maks, satuan: p.estimasi_satuan },
      bolehKasir: p.boleh_kasir,
      wajibCatatanKasir: p.wajib_catatan_kasir,
      perluDikerjakanKasir: p.perlu_dikerjakan_kasir,
      status: p.status,
      catatanSumber: p.catatan_sumber,
      varian: varian
        .filter((v) => v.produk_id === p.id)
        .map((v) => ({
          id: v.kode,
          nama: v.nama,
          spesifikasi: v.spesifikasi,
          moq: v.moq,
          kelipatan: v.kelipatan,
          aktif: v.aktif,
        })),
      konfirmasi: konfirmasi
        .filter((k) => k.produk_id === p.id)
        .sort((a, b) => urutanButir.indexOf(a.butir) - urutanButir.indexOf(b.butir))
        .map((k) => ({
          butir: k.butir,
          oleh: { id: k.pengguna_id, nama: k.nama, peran: k.peran },
          pada: waktuWib(k.dibuat_pada),
        })),
      terpakaiTransaksi: terpakai.has(p.id),
      diubahPada: waktuWib(p.diubah_pada),
    }),
  }));
}

/** Riwayat harga satu produk (terkunci bersama baris produknya bila dibaca di dalam transaksi tindakan). */
export async function riwayatHargaProduk(db: Koneksi, produkId: string): Promise<UsulanHarga[]> {
  return (await bacaRiwayatHarga(db, { produkId: [produkId] })).get(produkId) ?? [];
}

export async function daftarProdukMaster(
  db: Kysely<Basisdata>,
  sekarang: Date,
): Promise<{ produk: RingkasanProduk[]; usulanMenunggu: UsulanHarga[] }> {
  const tanggal = tanggalWib(sekarang);
  const semua = await bacaProduk(db);
  const riwayat = await bacaRiwayatHarga(db);
  const usulanMenunggu = [...riwayat.values()]
    .flat()
    .filter((u) => u.status === "MENUNGGU_PERSETUJUAN")
    .sort((a, b) => a.diajukan.pada.localeCompare(b.diajukan.pada));
  return {
    produk: semua.map((b) => ringkasProduk(b.produk, riwayat.get(b.id) ?? [], tanggal)),
    usulanMenunggu,
  };
}

export async function detailProdukMaster(db: Kysely<Basisdata>, kode: string, sekarang: Date): Promise<DetailProduk> {
  const baris = (await bacaProduk(db, kode)).at(0);
  if (baris === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Produk tidak ditemukan.");
  return detailProduk(baris.produk, await riwayatHargaProduk(db, baris.id), tanggalWib(sekarang));
}

async function idSatuan(trx: Transaction<Basisdata>, kode: string | null): Promise<string | null> {
  if (kode === null) return null;
  const baris = await trx.selectFrom("satuan").select("id").where("kode", "=", kode).where("status", "=", "AKTIF").executeTakeFirst();
  if (baris === undefined) throw buatGalat("VALIDASI_GAGAL", `Satuan ${kode} tidak aktif.`);
  return baris.id;
}

/** Simpan selisih produk lama dan baru: kolom produk, varian (tidak pernah dihapus), dan konfirmasi checklist. */
async function simpanProduk(
  trx: Transaction<Basisdata>,
  baris: BarisProduk,
  baru: Produk,
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  const lama = baris.produk;
  if(lama.kategori!==baru.kategori||lama.subkategori!==baru.subkategori)await cekKategori(trx,baru);
  const satuanJualId = await idSatuan(trx, baru.satuanJual);
  const satuanProduksiId = await idSatuan(trx, baru.satuanProduksi);
  const satuanPembelianId = await idSatuan(trx, baru.satuanPembelian);
  // Baris produk sudah dikunci `FOR UPDATE`; syarat versi menjadi pengaman tambahan (dad-postgres bagian 6).
  await trx
    .updateTable("produk")
    .set((eb) => ({
      nama: baru.nama,
      kategori: baru.kategori,
      subkategori: baru.subkategori,
      satuan_jual_id: satuanJualId,
      satuan_produksi_id: satuanProduksiId,
      satuan_pembelian_id: satuanPembelianId,
      estimasi_min: baru.estimasi?.min ?? null,
      estimasi_maks: baru.estimasi?.maks ?? null,
      estimasi_satuan: baru.estimasi?.satuan ?? null,
      boleh_kasir: baru.bolehKasir,
      wajib_catatan_kasir: baru.wajibCatatanKasir,
      perlu_dikerjakan_kasir: baru.perluDikerjakanKasir,
      status: baru.status,
      versi: eb("versi", "+", 1),
      diubah_pada: sekarang,
      diubah_oleh: pelakuId,
    }))
    .where("id", "=", baris.id)
    .where("versi", "=", baris.versi)
    .executeTakeFirstOrThrow();

  for (const v of baru.varian) {
    const sebelum = lama.varian.find((x) => x.id === v.id);
    const isi = { nama: v.nama, spesifikasi: v.spesifikasi, moq: v.moq, kelipatan: v.kelipatan, aktif: v.aktif };
    if (sebelum === undefined) {
      await trx
        .insertInto("varian_produk")
        .values({ produk_id: baris.id, kode: v.id, urutan: Number(v.id.split("-V")[1]), ...isi, dibuat_oleh: pelakuId, diubah_oleh: pelakuId })
        .execute();
    } else if (JSON.stringify(sebelum) !== JSON.stringify(v)) {
      await trx
        .updateTable("varian_produk")
        .set((eb) => ({ ...isi, versi: eb("versi", "+", 1), diubah_pada: sekarang, diubah_oleh: pelakuId }))
        .where("kode", "=", v.id)
        .execute();
    }
  }

  for (const k of lama.konfirmasi) {
    const tetap = baru.konfirmasi.find((x) => x.butir === k.butir);
    if (tetap === undefined || tetap.oleh.id !== k.oleh.id || tetap.pada !== k.pada) {
      await trx.deleteFrom("konfirmasi_produk").where("produk_id", "=", baris.id).where("butir", "=", k.butir).execute();
    }
  }
  for (const k of baru.konfirmasi) {
    const sebelum = lama.konfirmasi.find((x) => x.butir === k.butir);
    if (sebelum === undefined || sebelum.oleh.id !== k.oleh.id || sebelum.pada !== k.pada) {
      await trx
        .insertInto("konfirmasi_produk")
        .values({ produk_id: baris.id, butir: k.butir, dibuat_oleh: k.oleh.id, dibuat_pada: sekarang })
        .execute();
    }
  }
}

interface TindakanProduk<Isi extends { kunciIdempotensi: string }> {
  /** Id endpoint kontrak, dipakai kunci idempotensi. */
  endpoint: string;
  skema: z.ZodType<Isi>;
  tindakanAudit: string;
  terapkan: (produk: Produk, isi: Isi, riwayat: UsulanHarga[], waktu: string, tanggal: string) => Produk;
  alasan?: (isi: Isi) => string | null;
}

async function jalankanTindakan<Isi extends { kunciIdempotensi: string }>(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  kode: string,
  isiMentah: unknown,
  tindakan: TindakanProduk<Isi>,
  opsi: OpsiMaster,
): Promise<DetailProduk> {
  const isi = tindakan.skema.parse(isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const waktu = waktuWib(sekarang);
  const tanggal = tanggalWib(sekarang);

  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `${tindakan.endpoint} ${kode}`, isi }, async () => {
      await sql`SELECT pg_advisory_xact_lock(hashtext('dad-master-katalog'))`.execute(trx);
      const baris = (await bacaProduk(trx, kode, true)).at(0);
      if (baris === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Produk tidak ditemukan.");
      const riwayat = await riwayatHargaProduk(trx, baris.id);
      const baru = jalankanAturan(() => tindakan.terapkan(baris.produk, isi, riwayat, waktu, tanggal));
      await simpanProduk(trx, baris, baru, pelaku.id, sekarang);
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: tindakan.tindakanAudit,
        jenisObjek: "PRODUK",
        objekId: baris.id,
        dataSebelum: baris.produk,
        dataSesudah: baru,
        alasan: tindakan.alasan?.(isi) ?? null,
        perangkat: opsi.perangkat ?? null,
      });
      const [sesudah] = await bacaProduk(trx, kode);
      return detailProduk(sesudah.produk, riwayat, tanggal);
    }),
  );
}

/** PUT /api/v1/master/produk/{kode}: Owner dan Manager; produk aktif hanya Owner (N30). */
export function ubahProdukMaster(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  kode: string,
  isi: unknown,
  opsi: OpsiMaster = {},
): Promise<DetailProduk> {
  return jalankanTindakan(db, pelaku, kode, isi, {
    endpoint: "ubahProdukMaster",
    skema: skemaPermintaanUbahProduk,
    tindakanAudit: "PRODUK_DIUBAH",
    terapkan: (produk, data, riwayat, waktu, tanggal) => ubahProduk(produk, data, riwayat, pelaku, waktu, tanggal),
  }, opsi);
}

/** POST /api/v1/master/produk/{kode}/konfirmasi: hanya Owner (N30 butir e). */
export function konfirmasiChecklistProduk(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  kode: string,
  isi: unknown,
  opsi: OpsiMaster = {},
): Promise<DetailProduk> {
  return jalankanTindakan(db, pelaku, kode, isi, {
    endpoint: "konfirmasiChecklistProduk",
    skema: skemaPermintaanKonfirmasi,
    tindakanAudit: "PRODUK_CHECKLIST_DIKONFIRMASI",
    terapkan: (produk, data, _riwayat, waktu) => konfirmasiButir(produk, data, pelaku, waktu),
  }, opsi);
}

/** POST /api/v1/master/produk/{kode}/status: hanya Owner; aktif hanya bila checklist lengkap (MST-03). */
export function ubahStatusProdukMaster(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  kode: string,
  isi: unknown,
  opsi: OpsiMaster = {},
): Promise<DetailProduk> {
  return jalankanTindakan(db, pelaku, kode, isi, {
    endpoint: "ubahStatusProduk",
    skema: skemaPermintaanUbahStatus,
    tindakanAudit: "PRODUK_STATUS_DIUBAH",
    terapkan: (produk, data, riwayat, waktu, tanggal) => ubahStatus(produk, data, riwayat, pelaku, waktu, tanggal),
    alasan: (data) => data.alasan,
  }, opsi);
}
