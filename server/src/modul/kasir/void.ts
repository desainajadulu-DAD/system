import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaKueriDaftarVoid,
  skemaPengajuanVoid,
  skemaPermintaanAjukanVoid,
  skemaPermintaanKeputusanVoid,
  skemaTransaksiSesi,
  type PengajuanVoid,
  type TransaksiSesi,
} from "@/kontrak/kasir-void/kontrak";
import { punyaHak } from "@/modul/akses/izin";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";

/**
 * Batal (void) transaksi kasir (TASK-117; F-070; keputusan Owner N21, 14 Desember 2026), memenuhi kontrak
 * `kasir-void`.
 *
 * - Mengajukan: pemilik hak KSR SETUJUI (Owner, Manager) untuk transaksi mana pun, atau pemilik hak KSR KELOLA
 *   (Admin) hanya di sesi kasir yang ia buka. Hanya selama sesi masih `DIBUKA`.
 * - Penyetuju (N21): pengajuan Manager disetujui Owner; pengajuan lain (kasir, juga Owner yang menjadi kasir)
 *   disetujui Manager. Owner boleh memutuskan pengajuan siapa pun, kecuali pengajuannya sendiri.
 * - Disetujui: satu pembayaran `DIBALIK` merujuk pembayaran asal di sesi yang sama, pesanan `DIBATALKAN`. Pembayaran
 *   pembalik dicatat atas nama kasir pemilik sesi karena uangnya keluar dari laci yang ia pegang; dengan begitu
 *   Manager yang menyetujui tetap boleh memverifikasi tutup kasir (pencatat ≠ pemverifikasi). Tunai mengurangi uang
 *   seharusnya di laci; QRIS dan transfer tidak menyentuh laci.
 * - Tutup kasir mengubah pengajuan yang belum diputuskan menjadi `KEDALUWARSA` (`kedaluwarsakanVoidSesi`). Setelah
 *   itu koreksi lewat refund (`docs/alur-pembayaran.md` bagian 7).
 * - Setiap tindakan tercatat di jejak audit di transaksi yang sama.
 */

export interface PelakuVoid {
  id: string;
  peran: string;
}

export interface OpsiVoid {
  sekarang?: Date;
  perangkat?: string | null;
}

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATAS_DAFTAR = 100;
const PESAN_SESI_DITUTUP = "Kasir sudah ditutup. Koreksi transaksi ini lewat refund, bukan void.";

const angka = (nilai: string | number | null): number => Number(nilai ?? 0);

// ---------------------------------------------------------------------------------------------------------------
// Aturan murni

/** Penyetuju yang diminta untuk pengajuan dari peran ini (N21). */
export function peranPenyetujuVoid(peranPengaju: string): "MANAGER" | "OWNER" {
  return peranPengaju === "MANAGER" ? "OWNER" : "MANAGER";
}

/** Apakah pelaku boleh memutuskan pengajuan ini: bukan pengajunya, dan Owner atau Manager untuk pengajuan kasir. */
export function bolehMemutuskanVoid(
  pelaku: PelakuVoid,
  pengajuan: { status: string; diajukanOlehId: string; peranPenyetuju: string },
): boolean {
  if (pengajuan.status !== "MENUNGGU" || pengajuan.diajukanOlehId === pelaku.id) return false;
  return pelaku.peran === "OWNER" || (pelaku.peran === "MANAGER" && pengajuan.peranPenyetuju === "MANAGER");
}

// ---------------------------------------------------------------------------------------------------------------
// Baca

function kueriPengajuan(db: Db) {
  return db
    .selectFrom("pengajuan_void_kasir as v")
    .innerJoin("pesanan as p", "p.id", "v.pesanan_id")
    .innerJoin("pembayaran as b", (j) => j.onRef("b.pesanan_id", "=", "p.id").on("b.jenis", "=", "PEMBAYARAN"))
    .innerJoin("pengguna as a", "a.id", "v.diajukan_oleh")
    .leftJoin("pengguna as d", "d.id", "v.diputuskan_oleh")
    .select([
      "v.id",
      "v.sesi_kasir_id",
      "v.alasan",
      "v.status",
      "v.peran_penyetuju",
      "v.diajukan_oleh",
      "v.diajukan_pada",
      "v.diputuskan_oleh",
      "v.diputuskan_pada",
      "v.catatan_keputusan",
      "a.nama as nama_pengaju",
      "d.nama as nama_pemutus",
      "p.id as pesanan_id",
      "p.nomor",
      "p.total_rp",
      "p.dibuat_pada as pesanan_dibuat_pada",
      "b.metode",
    ]);
}

type BarisPengajuan = Awaited<ReturnType<ReturnType<typeof kueriPengajuan>["executeTakeFirstOrThrow"]>>;

function petakanPengajuan(v: BarisPengajuan, pelaku: PelakuVoid): PengajuanVoid {
  const totalRp = angka(v.total_rp);
  return skemaPengajuanVoid.parse({
    id: v.id,
    transaksi: { id: v.pesanan_id, nomor: v.nomor, totalRp, metode: v.metode, dibuatPada: waktuWib(v.pesanan_dibuat_pada) },
    sesiId: v.sesi_kasir_id,
    alasan: v.alasan,
    status: v.status,
    diajukanOleh: { id: v.diajukan_oleh, nama: v.nama_pengaju },
    diajukanPada: waktuWib(v.diajukan_pada),
    peranPenyetuju: v.peran_penyetuju,
    keputusan:
      v.diputuskan_oleh === null || v.diputuskan_pada === null
        ? null
        : { oleh: { id: v.diputuskan_oleh, nama: v.nama_pemutus ?? "" }, pada: waktuWib(v.diputuskan_pada), catatan: v.catatan_keputusan },
    uangDikembalikanRp: v.status === "DISETUJUI" && v.metode === "TUNAI" ? totalRp : null,
    bolehDiputuskan: bolehMemutuskanVoid(pelaku, {
      status: v.status,
      diajukanOlehId: v.diajukan_oleh,
      peranPenyetuju: v.peran_penyetuju,
    }),
  });
}

async function bacaPengajuanWajib(db: Db, pelaku: PelakuVoid, id: string): Promise<PengajuanVoid> {
  const v = await kueriPengajuan(db).where("v.id", "=", id).executeTakeFirst();
  if (v === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Pengajuan void tidak ditemukan.");
  return petakanPengajuan(v, pelaku);
}

/** Hak mengajukan void: KSR SETUJUI di sesi mana pun, KSR KELOLA hanya di sesi yang ia buka. */
async function hakAjukan(db: Kysely<Basisdata>, pelaku: PelakuVoid): Promise<{ semuaSesi: boolean; sesiSendiri: boolean }> {
  const [setujui, kelola] = await Promise.all([
    punyaHak(db, pelaku.peran, "KSR", "SETUJUI"),
    punyaHak(db, pelaku.peran, "KSR", "KELOLA"),
  ]);
  return { semuaSesi: setujui, sesiSendiri: kelola };
}

/** GET /api/v1/kasir/sesi/{id}/transaksi: KSR LIHAT. Transaksi sesi, terbaru di atas, dengan void terakhir. */
export async function transaksiSesi(
  db: Kysely<Basisdata>,
  pelaku: PelakuVoid,
  sesiId: string,
): Promise<{ transaksi: TransaksiSesi[] }> {
  if (!POLA_UUID.test(sesiId)) throw buatGalat("TIDAK_DITEMUKAN", "Sesi kasir tidak ditemukan.");
  const sesi = await db.selectFrom("sesi_kasir").select(["id", "kasir_id", "status"]).where("id", "=", sesiId).executeTakeFirst();
  if (sesi === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Sesi kasir tidak ditemukan.");

  const hak = await hakAjukan(db, pelaku);
  const bolehDiSesiIni = sesi.status === "DIBUKA" && (hak.semuaSesi || (hak.sesiSendiri && sesi.kasir_id === pelaku.id));

  const pesanan = await db
    .selectFrom("pesanan as p")
    .innerJoin("pembayaran as b", (j) => j.onRef("b.pesanan_id", "=", "p.id").on("b.jenis", "=", "PEMBAYARAN"))
    .select([
      "p.id",
      "p.nomor",
      "p.dibuat_pada",
      "p.nama_pelanggan",
      "p.total_rp",
      "p.status",
      "b.metode",
      sql<string>`(SELECT string_agg(i.nama_produk || ' × ' || i.jumlah, ', ' ORDER BY i.urutan)
                   FROM item_pesanan i WHERE i.pesanan_id = p.id)`.as("ringkasan_barang"),
      sql<string | null>`(SELECT v.id FROM pengajuan_void_kasir v WHERE v.pesanan_id = p.id
                          ORDER BY v.diajukan_pada DESC, v.dibuat_pada DESC LIMIT 1)`.as("void_terakhir"),
    ])
    .where("p.sesi_kasir_id", "=", sesiId)
    .orderBy("p.dibuat_pada", "desc")
    .orderBy("p.nomor", "desc")
    .execute();

  const idVoid = pesanan.map((p) => p.void_terakhir).filter((id): id is string => id !== null);
  const daftarVoid =
    idVoid.length === 0 ? [] : await kueriPengajuan(db).where("v.id", "in", idVoid).execute();
  const voidPer = new Map(daftarVoid.map((v) => [v.id, petakanPengajuan(v, pelaku)]));

  return {
    transaksi: pesanan.map((p) => {
      const pengajuan = p.void_terakhir === null ? null : (voidPer.get(p.void_terakhir) ?? null);
      const dibatalkan = p.status === "DIBATALKAN";
      return skemaTransaksiSesi.parse({
        id: p.id,
        nomor: p.nomor,
        dibuatPada: waktuWib(p.dibuat_pada),
        pelanggan: p.nama_pelanggan,
        ringkasanBarang: p.ringkasan_barang,
        totalRp: angka(p.total_rp),
        metode: p.metode,
        dibatalkan,
        void: pengajuan,
        bolehDiajukanVoid: bolehDiSesiIni && !dibatalkan && pengajuan?.status !== "MENUNGGU",
      });
    }),
  };
}

/** GET /api/v1/kasir/void: KSR LIHAT. Pengajuan terbaru di atas, paling banyak 100. */
export async function daftarVoid(
  db: Kysely<Basisdata>,
  pelaku: PelakuVoid,
  kueriMentah: unknown,
): Promise<{ void: PengajuanVoid[] }> {
  const kueri = validasi(skemaKueriDaftarVoid, kueriMentah);
  let q = kueriPengajuan(db);
  if (kueri.status !== undefined) q = q.where("v.status", "=", kueri.status);
  const baris = await q.orderBy("v.diajukan_pada", "desc").orderBy("v.dibuat_pada", "desc").limit(BATAS_DAFTAR).execute();
  return { void: baris.map((v) => petakanPengajuan(v, pelaku)) };
}

// ---------------------------------------------------------------------------------------------------------------
// Tindakan

async function kunciSesi(trx: Transaction<Basisdata>, id: string) {
  return trx.selectFrom("sesi_kasir").select(["id", "kasir_id", "status"]).where("id", "=", id).forUpdate().executeTakeFirstOrThrow();
}

/** POST /api/v1/kasir/transaksi/{id}/void: ajukan void beralasan. Uang dan pesanan belum berubah. */
export async function ajukanVoid(
  db: Kysely<Basisdata>,
  pelaku: PelakuVoid,
  pesananId: string,
  isiMentah: unknown,
  opsi: OpsiVoid = {},
): Promise<{ void: PengajuanVoid }> {
  const isi = validasi(skemaPermintaanAjukanVoid, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const tidakAda = () => buatGalat("TIDAK_DITEMUKAN", "Transaksi kasir tidak ditemukan.");
  if (!POLA_UUID.test(pesananId)) throw tidakAda();
  const hak = await hakAjukan(db, pelaku);
  if (!hak.semuaSesi && !hak.sesiSendiri) throw buatGalat("AKSES_DITOLAK");

  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ajukanVoid ${pesananId}`, isi }, async () => {
      const pesanan = await trx
        .selectFrom("pesanan")
        .select(["id", "nomor", "sesi_kasir_id", "status", "total_rp"])
        .where("id", "=", pesananId)
        .where("sumber", "=", "KASIR")
        .executeTakeFirst();
      if (pesanan === undefined || pesanan.sesi_kasir_id === null) throw tidakAda();
      const sesi = await kunciSesi(trx, pesanan.sesi_kasir_id);
      if (!hak.semuaSesi && sesi.kasir_id !== pelaku.id) {
        throw buatGalat("AKSES_DITOLAK", "Void hanya bisa diajukan kasir yang membuka sesi ini, Manager, atau Owner.");
      }
      if (sesi.status !== "DIBUKA") throw buatGalat("SESI_KASIR_SUDAH_DITUTUP", PESAN_SESI_DITUTUP);
      if (pesanan.status === "DIBATALKAN") {
        throw buatGalat("VOID_TIDAK_BISA_DIAJUKAN", `Transaksi ${pesanan.nomor} sudah dibatalkan.`);
      }
      const peranPenyetuju = peranPenyetujuVoid(pelaku.peran);
      const baris = await trx
        .insertInto("pengajuan_void_kasir")
        .values({
          pesanan_id: pesanan.id,
          sesi_kasir_id: sesi.id,
          alasan: isi.alasan,
          peran_penyetuju: peranPenyetuju,
          diajukan_oleh: pelaku.id,
          diajukan_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
        .catch((galat: unknown) => {
          const g = galat as { code?: string; constraint?: string } | null;
          if (g?.code === "23505" && g.constraint === "pengajuan_void_satu_menunggu") {
            const penyetuju = peranPenyetuju === "OWNER" ? "Owner" : "Manager";
            throw buatGalat("VOID_TIDAK_BISA_DIAJUKAN", `Void transaksi ${pesanan.nomor} masih menunggu keputusan ${penyetuju}.`);
          }
          throw galat;
        });
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "VOID_DIAJUKAN",
        jenisObjek: "PESANAN",
        objekId: pesanan.id,
        dataSesudah: { pengajuanVoidId: baris.id, nomor: pesanan.nomor, totalRp: angka(pesanan.total_rp), peranPenyetuju },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return { id: baris.id };
    }),
  );
  return { void: await bacaPengajuanWajib(db, pelaku, id) };
}

/** Catat pembayaran pembalik dan batalkan pesanan untuk void yang disetujui. Mengembalikan id pembalik. */
async function batalkanTransaksi(
  trx: Transaction<Basisdata>,
  pesananId: string,
  kasirId: string,
  pelakuId: string,
  sekarang: Date,
): Promise<{ pembalikId: string; statusSebelum: string; metode: string; nominalRp: number }> {
  const asal = await trx
    .selectFrom("pembayaran")
    .select(["id", "sesi_kasir_id", "metode", "nominal_rp"])
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "PEMBAYARAN")
    .executeTakeFirstOrThrow();
  const pembalik = await trx
    .insertInto("pembayaran")
    .values({
      pesanan_id: pesananId,
      sesi_kasir_id: asal.sesi_kasir_id,
      jenis: "DIBALIK",
      merujuk_id: asal.id,
      metode: asal.metode,
      nominal_rp: asal.nominal_rp,
      status: "MENUNGGU_VERIFIKASI",
      dicatat_oleh: kasirId,
      dicatat_pada: sekarang,
      dibuat_pada: sekarang,
      diubah_pada: sekarang,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const pesanan = await trx.selectFrom("pesanan").select("status").where("id", "=", pesananId).forUpdate().executeTakeFirstOrThrow();
  await trx
    .updateTable("pesanan")
    .set((eb) => ({ status: "DIBATALKAN", diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where("id", "=", pesananId)
    .execute();
  return { pembalikId: pembalik.id, statusSebelum: pesanan.status, metode: asal.metode, nominalRp: angka(asal.nominal_rp) };
}

/** POST /api/v1/kasir/void/{id}/keputusan: KSR SETUJUI, sesuai N21, selama sesi masih dibuka. */
export async function putuskanVoid(
  db: Kysely<Basisdata>,
  pelaku: PelakuVoid,
  pengajuanId: string,
  isiMentah: unknown,
  opsi: OpsiVoid = {},
): Promise<{ void: PengajuanVoid }> {
  const isi = validasi(skemaPermintaanKeputusanVoid, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const tidakAda = () => buatGalat("TIDAK_DITEMUKAN", "Pengajuan void tidak ditemukan.");
  if (!POLA_UUID.test(pengajuanId)) throw tidakAda();

  await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `putuskanVoid ${pengajuanId}`, isi }, async () => {
      const awal = await trx.selectFrom("pengajuan_void_kasir").select("sesi_kasir_id").where("id", "=", pengajuanId).executeTakeFirst();
      if (awal === undefined) throw tidakAda();
      // Urutan kunci sama dengan tutup kasir (sesi dulu) agar tidak saling menunggu.
      const sesi = await kunciSesi(trx, awal.sesi_kasir_id);
      const v = await trx
        .selectFrom("pengajuan_void_kasir")
        .selectAll()
        .where("id", "=", pengajuanId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      if (v.status !== "MENUNGGU") {
        const keterangan = { DISETUJUI: "disetujui", DITOLAK: "ditolak", KEDALUWARSA: "kedaluwarsa karena kasir sudah ditutup" }[v.status];
        throw buatGalat("PERSETUJUAN_SUDAH_DIPUTUSKAN", `Void ini sudah ${keterangan}.`);
      }
      if (v.diajukan_oleh === pelaku.id) {
        const pengganti = v.peran_penyetuju === "OWNER" ? "Owner" : "Manager";
        throw buatGalat("TIDAK_BOLEH_MENYETUJUI_SENDIRI", `Void ini Anda ajukan sendiri. Minta ${pengganti} yang memutuskan.`);
      }
      if (!bolehMemutuskanVoid(pelaku, { status: v.status, diajukanOlehId: v.diajukan_oleh, peranPenyetuju: v.peran_penyetuju })) {
        throw buatGalat("AKSES_DITOLAK", "Void yang diajukan Manager hanya bisa diputuskan Owner.");
      }
      if (sesi.status !== "DIBUKA") throw buatGalat("SESI_KASIR_SUDAH_DITUTUP", PESAN_SESI_DITUTUP);

      const setuju = isi.keputusan === "SETUJUI";
      const pembatalan = setuju ? await batalkanTransaksi(trx, v.pesanan_id, sesi.kasir_id, pelaku.id, sekarang) : null;
      await trx
        .updateTable("pengajuan_void_kasir")
        .set((eb) => ({
          status: setuju ? "DISETUJUI" : "DITOLAK",
          diputuskan_oleh: pelaku.id,
          diputuskan_pada: sekarang,
          catatan_keputusan: isi.catatan,
          pembayaran_pembalik_id: pembatalan?.pembalikId ?? null,
          diubah_pada: sekarang,
          versi: eb("versi", "+", 1),
        }))
        .where("id", "=", v.id)
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: setuju ? "VOID_DISETUJUI" : "VOID_DITOLAK",
        jenisObjek: "PESANAN",
        objekId: v.pesanan_id,
        dataSebelum: pembatalan === null ? null : { status: pembatalan.statusSebelum },
        dataSesudah: {
          pengajuanVoidId: v.id,
          diajukanOleh: v.diajukan_oleh,
          alasanPengajuan: v.alasan,
          ...(pembatalan === null
            ? {}
            : {
                status: "DIBATALKAN",
                pembayaranPembalikId: pembatalan.pembalikId,
                metode: pembatalan.metode,
                uangDikembalikanRp: pembatalan.metode === "TUNAI" ? pembatalan.nominalRp : null,
              }),
        },
        alasan: isi.catatan ?? v.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return { id: v.id };
    }),
  );
  return { void: await bacaPengajuanWajib(db, pelaku, pengajuanId) };
}

/**
 * Dipanggil tutup kasir di transaksinya, setelah sesi dikunci: pengajuan yang belum diputuskan menjadi `KEDALUWARSA`
 * (N21: void hanya sebelum tutup kasir). Mengembalikan jumlahnya untuk jejak audit tutup kasir.
 */
export async function kedaluwarsakanVoidSesi(trx: Transaction<Basisdata>, sesiId: string, sekarang: Date): Promise<number> {
  const hasil = await trx
    .updateTable("pengajuan_void_kasir")
    .set((eb) => ({ status: "KEDALUWARSA", diubah_pada: sekarang, versi: eb("versi", "+", 1) }))
    .where("sesi_kasir_id", "=", sesiId)
    .where("status", "=", "MENUNGGU")
    .executeTakeFirst();
  return Number(hasil.numUpdatedRows);
}
