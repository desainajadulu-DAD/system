import { hargaSegmen } from "@/modul/master/inventori";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata, TabelIzinPelanggan, SumberPesananDb } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { normalisasiNomorWhatsApp } from "@/komponen/tautan-whatsapp";
import {
  skemaKueriCekWhatsapp,
  skemaKueriDaftarPelanggan,
  skemaPermintaanAnonimkanPelanggan,
  skemaPermintaanBuatPelanggan,
  skemaPermintaanUbahPelanggan,
  type DetailPelanggan,
  type Izin,
  type PermintaanUbahPelanggan,
  type RingkasanPelanggan,
  type SumberPelanggan,
} from "@/kontrak/pelanggan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { SYARAT_ITEM_BERLAKU } from "@/modul/pesanan/baca";
import { buatGalat, validasi } from "@/umum/galat";
import { bacaTitikMaps } from "@/umum/titik-maps";
import { waktuWib } from "@/umum/waktu";

/**
 * Data pelanggan di server (TASK-024; F-021; PLG-01 sampai PLG-06), memenuhi kontrak `pelanggan`.
 *
 * - Nomor WhatsApp disimpan dalam bentuk `628…`; nomor milik pelanggan lain ditolak (`NOMOR_WA_SUDAH_TERDAFTAR`).
 * - Jejak audit dan kunci idempotensi tidak menyimpan data pribadi (nama, nomor, alamat), agar anonimisasi
 *   (PLG-05) benar-benar menghapusnya: audit mencatat kolom yang berubah serta jenis, sumber, dan izin saja.
 * - Riwayat, jumlah pesanan, dan transaksi terakhir dibaca dari modul penawaran, pesanan, dan pembayaran yang
 *   belum ada; sampai modul itu dibuat nilainya kosong. Saldo dibaca dari `saldo_pelanggan`.
 * - Hak akses diperiksa pemanggil (route `endpoint()` atau repositori layar) dari matriks PLG.
 */

export interface PelakuPelanggan {
  id: string;
}

export interface OpsiPelanggan {
  sekarang?: Date;
  perangkat?: string | null;
}

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

/** Nama pengganti setelah anonimisasi (PLG-05). */
export const NAMA_PELANGGAN_DIANONIMKAN = "Pelanggan dihapus";
/** Pengganti alamat survei lokasi setelah anonimisasi. */
export const ALAMAT_SURVEI_DIHAPUS = "Alamat dihapus";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JENIS_IZIN = { promosiWhatsapp: "PROMOSI_WHATSAPP", portofolio: "PORTOFOLIO" } as const;
const IZIN_BELUM_DITANYAKAN: Izin = { aktif: false, diubahPada: null, sumber: null };

const tidakDitemukan = () => buatGalat("TIDAK_DITEMUKAN", "Pelanggan tidak ditemukan.");

/** Nomor dari isian yang sudah lolos skema kontrak, dalam bentuk `628…`. */
function nomor62(nomor: string): string {
  const hasil = normalisasiNomorWhatsApp(nomor);
  if (hasil === null) throw buatGalat("VALIDASI_GAGAL", "Nomor WhatsApp tidak sah.");
  return hasil;
}

/** Pola `ILIKE` yang aman: `%`, `_`, dan `\` dari pengguna dibaca sebagai huruf biasa. */
function polaMengandung(kata: string): string {
  return `%${kata.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

function adalahGalatNomorGanda(galat: unknown): boolean {
  const g = galat as { code?: string; constraint?: string } | null;
  return g?.code === "23505" && g.constraint === "pelanggan_whatsapp_unik";
}

// ---------------------------------------------------------------------------------------------------------------
// Baca

function ringkasan(b: {
  id: string;
  nama: string;
  nama_usaha: string | null;
  whatsapp: string | null;
  jenis: RingkasanPelanggan["jenis"];
  sumber: string;
  saldo_rp: string | null;
  jumlah_pesanan: string | number | bigint | null;
  terakhir_transaksi: Date | null;
}): RingkasanPelanggan {
  return {
    id: b.id,
    nama: b.nama,
    namaUsaha: b.nama_usaha,
    whatsapp: b.whatsapp ?? "",
    jenis: b.jenis,
    sumber: b.sumber as SumberPelanggan,
    jumlahPesanan: Number(b.jumlah_pesanan ?? 0),
    saldoRp: Number(b.saldo_rp ?? 0),
    terakhirTransaksi: b.terakhir_transaksi === null ? null : waktuWib(b.terakhir_transaksi),
  };
}

/** Label status pesanan untuk riwayat (PRD 5.2), siap ditampilkan. */
const LABEL_STATUS_PESANAN: Record<string, string> = {
  INQUIRY: "Inquiry",
  PENAWARAN_TERKIRIM: "Penawaran terkirim",
  MENUNGGU_DP: "Menunggu DP",
  PROSES_DESAIN: "Proses desain",
  MENUNGGU_PERSETUJUAN_DESAIN: "Menunggu persetujuan desain",
  PRODUKSI: "Produksi",
  QC: "QC",
  PERBAIKAN: "Perbaikan",
  MENUNGGU_PELUNASAN: "Menunggu pelunasan",
  SIAP_DISERAHKAN: "Siap diserahkan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};
const LABEL_SUMBER_PESANAN: Record<SumberPesananDb, string> = { KASIR: "Kasir", PENAWARAN: "Penawaran" };
const MAKS_RIWAYAT = 50;

/** Riwayat pesanan pelanggan, terbaru dulu (TASK-114). Penawaran, pembayaran, dan komplain menyusul modulnya. */
async function bacaRiwayatPesanan(db: Db, pelangganId: string) {
  const pesanan = await db
    .selectFrom("pesanan as ps")
    .select(["ps.nomor", "ps.status", "ps.total_rp", "ps.dibuat_pada", "ps.sumber"])
    .select((eb) =>
      eb
        .selectFrom("item_pesanan as i")
        .select(sql<string>`string_agg(i.nama_produk || ' ×' || i.jumlah, ', ' ORDER BY i.urutan)`.as("r"))
        .whereRef("i.pesanan_id", "=", "ps.id")
        .where(SYARAT_ITEM_BERLAKU)
        .as("ringkasan"),
    )
    .where("ps.pelanggan_id", "=", pelangganId)
    .orderBy("ps.dibuat_pada", "desc")
    .limit(MAKS_RIWAYAT)
    .execute();
  return pesanan.map((p) => {
    const isi = p.ringkasan ?? "Pesanan";
    const ringkas = `${LABEL_SUMBER_PESANAN[p.sumber]}: ${isi}`;
    return {
      jenis: "PESANAN" as const,
      nomor: p.nomor,
      waktu: waktuWib(p.dibuat_pada),
      ringkasan: ringkas.length > 200 ? `${ringkas.slice(0, 199)}…` : ringkas,
      nilaiRp: Number(p.total_rp),
      status: LABEL_STATUS_PESANAN[p.status] ?? p.status,
    };
  });
}

function kueriPelangganAktif(db: Db) {
  return db
    .selectFrom("pelanggan as p")
    .leftJoin("saldo_pelanggan as s", "s.pelanggan_id", "p.id")
    .select(["p.id", "p.nama", "p.nama_usaha", "p.whatsapp", "p.jenis", "p.sumber", "p.dibuat_pada", "p.diubah_pada", "s.saldo_rp"])
    // Pesanan pelanggan (TASK-114): jumlah dan waktu transaksi terakhir dari tabel pesanan.
    .select((eb) => [
      eb.selectFrom("pesanan as ps").select((e) => e.fn.countAll().as("n")).whereRef("ps.pelanggan_id", "=", "p.id").as("jumlah_pesanan"),
      eb.selectFrom("pesanan as ps").select((e) => e.fn.max("ps.dibuat_pada").as("t")).whereRef("ps.pelanggan_id", "=", "p.id").as("terakhir_transaksi"),
    ])
    .where("p.dianonimkan_pada", "is", null);
}

/** GET /api/v1/pelanggan: cari nama, nama usaha, atau nomor (minimal 4 angka); urut nama. */
export async function daftarPelanggan(db: Kysely<Basisdata>, kueriMentah: unknown): Promise<{ pelanggan: RingkasanPelanggan[] }> {
  const kueri = validasi(skemaKueriDaftarPelanggan, kueriMentah);
  let q = kueriPelangganAktif(db).select("p.segmen_pos");
  if (kueri.jenis !== undefined) q = q.where("p.jenis", "=", kueri.jenis);
  const kata = kueri.cari?.trim() ?? "";
  if (kata !== "") {
    const digit = kata.replace(/\D/g, "");
    const cariNomor = /^[\d\s+()-]+$/.test(kata) && digit.length >= 4;
    const digit62 = digit.startsWith("0") ? `62${digit.slice(1)}` : digit;
    q = q.where((eb) =>
      eb.or([
        eb("p.nama", "ilike", polaMengandung(kata)),
        eb("p.nama_usaha", "ilike", polaMengandung(kata)),
        ...(cariNomor ? [eb("p.whatsapp", "like", polaMengandung(digit)), eb("p.whatsapp", "like", polaMengandung(digit62))] : []),
      ]),
    );
  }
  const baris = await q.orderBy(sql`lower(p.nama)`).orderBy("p.id").execute();
  const tarif = baris.some(p => p.segmen_pos !== "Retail") ? await hargaSegmen(db) : [];
  return { pelanggan: baris.map(p => p.segmen_pos === "Retail" ? ringkasan(p) : { ...ringkasan(p), segmenPos: p.segmen_pos,
    tarifPos: tarif.filter(t => t.segmen === p.segmen_pos).map(({ varian, minimum, harga }) => ({ varian, minimum, harga })) }) };
}

/** GET /api/v1/pelanggan/cek-whatsapp: pemilik nomor itu, atau `null` (PLG-02). */
export async function cekWhatsappPelanggan(
  db: Kysely<Basisdata>,
  kueriMentah: unknown,
): Promise<{ terdaftar: { id: string; nama: string } | null }> {
  const { nomor } = validasi(skemaKueriCekWhatsapp, kueriMentah);
  const baris = await db
    .selectFrom("pelanggan")
    .select(["id", "nama"])
    .where("whatsapp", "=", nomor62(nomor))
    .where("dianonimkan_pada", "is", null)
    .executeTakeFirst();
  return { terdaftar: baris ?? null };
}

function izinDari(
  baris: readonly { jenis: string; aktif: boolean; sumber: TabelIzinPelanggan["sumber"]; diubah_pada: Date }[],
  jenis: string,
): Izin {
  const b = baris.find((x) => x.jenis === jenis);
  return b === undefined ? IZIN_BELUM_DITANYAKAN : { aktif: b.aktif, diubahPada: waktuWib(b.diubah_pada), sumber: b.sumber };
}

async function bacaDetail(db: Db, id: string): Promise<DetailPelanggan | null> {
  if (!POLA_UUID.test(id)) return null;
  const p = await kueriPelangganAktif(db).where("p.id", "=", id).executeTakeFirst();
  if (p === undefined) return null;
  const alamat = await db
    .selectFrom("alamat_pelanggan")
    .select(["id", "label", "alamat", "tautan_maps", "lintang", "bujur"])
    .where("pelanggan_id", "=", id)
    .orderBy("urutan")
    .execute();
  const izin = await db.selectFrom("izin_pelanggan").select(["jenis", "aktif", "sumber", "diubah_pada"]).where("pelanggan_id", "=", id).execute();
  return {
    ...ringkasan(p),
    dibuat: waktuWib(p.dibuat_pada),
    diubah: waktuWib(p.diubah_pada),
    alamat: alamat.map((a) => ({
      id: a.id,
      label: a.label,
      alamat: a.alamat,
      tautanMaps: a.tautan_maps,
      titik: a.lintang === null || a.bujur === null ? null : { lintang: Number(a.lintang), bujur: Number(a.bujur) },
    })),
    izin: { promosiWhatsapp: izinDari(izin, JENIS_IZIN.promosiWhatsapp), portofolio: izinDari(izin, JENIS_IZIN.portofolio) },
    riwayat: await bacaRiwayatPesanan(db, id),
  };
}

/** GET /api/v1/pelanggan/{id}; pelanggan yang sudah dianonimkan tidak ditemukan lagi. */
export async function detailPelanggan(db: Kysely<Basisdata>, id: string): Promise<{ pelanggan: DetailPelanggan }> {
  const detail = await bacaDetail(db, id);
  if (detail === null) throw tidakDitemukan();
  return { pelanggan: detail };
}

// ---------------------------------------------------------------------------------------------------------------
// Tulis

async function pastikanNomorBebas(trx: Transaction<Basisdata>, nomor: string, kecualiId?: string): Promise<void> {
  let q = trx.selectFrom("pelanggan").select("id").where("whatsapp", "=", nomor);
  if (kecualiId !== undefined) q = q.where("id", "<>", kecualiId);
  if ((await q.executeTakeFirst()) !== undefined) throw buatGalat("NOMOR_WA_SUDAH_TERDAFTAR");
}

async function simpanAlamat(
  trx: Transaction<Basisdata>,
  pelangganId: string,
  alamat: PermintaanUbahPelanggan["alamat"],
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  if (alamat.length === 0) return;
  await trx
    .insertInto("alamat_pelanggan")
    .values(
      alamat.map((a, i) => {
        const titik = a.tautanMaps === null ? null : bacaTitikMaps(a.tautanMaps);
        const ada = titik?.ok === true ? titik.titik : null;
        return {
          pelanggan_id: pelangganId,
          urutan: i + 1,
          label: a.label,
          alamat: a.alamat,
          tautan_maps: a.tautanMaps,
          lintang: ada?.lintang ?? null,
          bujur: ada?.bujur ?? null,
          dibuat_pada: sekarang,
          dibuat_oleh: pelakuId,
        };
      }),
    )
    .execute();
}

/** Catat izin yang berubah dengan sumber `STAF`; izin yang tidak berubah menyimpan waktu lamanya (PLG-03). */
async function simpanIzin(
  trx: Transaction<Basisdata>,
  pelangganId: string,
  lama: DetailPelanggan["izin"] | null,
  baru: PermintaanUbahPelanggan["izin"],
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  for (const kunci of ["promosiWhatsapp", "portofolio"] as const) {
    const sebelum = lama?.[kunci].aktif ?? false;
    if (sebelum === baru[kunci]) continue;
    const isi = { aktif: baru[kunci], sumber: "STAF" as const, diubah_pada: sekarang, diubah_oleh: pelakuId };
    await trx
      .insertInto("izin_pelanggan")
      .values({ pelanggan_id: pelangganId, jenis: JENIS_IZIN[kunci], ...isi })
      .onConflict((oc) => oc.columns(["pelanggan_id", "jenis"]).doUpdateSet(isi))
      .execute();
  }
}

/** Isi audit tanpa data pribadi. */
function auditTanpaDataPribadi(isi: { jenis: string; sumber: string; izin: { promosiWhatsapp: boolean; portofolio: boolean }; alamat: unknown[] }) {
  return {
    jenis: isi.jenis,
    sumber: isi.sumber,
    jumlahAlamat: isi.alamat.length,
    izinPromosiWhatsapp: isi.izin.promosiWhatsapp,
    izinPortofolio: isi.izin.portofolio,
  };
}

/** POST /api/v1/pelanggan: Owner dan Admin (PLG KELOLA). Kunci idempotensi mencegah pelanggan ganda. */
export async function buatPelanggan(
  db: Kysely<Basisdata>,
  pelaku: PelakuPelanggan,
  isiMentah: unknown,
  opsi: OpsiPelanggan = {},
): Promise<{ pelanggan: DetailPelanggan }> {
  const isi = validasi(skemaPermintaanBuatPelanggan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const whatsapp = nomor62(isi.whatsapp);

  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: "buatPelanggan", isi }, async () => {
      await pastikanNomorBebas(trx, whatsapp);
      const baris = await trx
        .insertInto("pelanggan")
        .values({
          nama: isi.nama,
          nama_usaha: isi.namaUsaha,
          whatsapp,
          jenis: isi.jenis,
          sumber: isi.sumber,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
          dibuat_oleh: pelaku.id,
          diubah_oleh: pelaku.id,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
        .catch((galat: unknown) => {
          throw adalahGalatNomorGanda(galat) ? buatGalat("NOMOR_WA_SUDAH_TERDAFTAR") : galat;
        });
      await trx.insertInto("saldo_pelanggan").values({ pelanggan_id: baris.id, saldo_rp: 0, diubah_pada: sekarang }).execute();
      await simpanAlamat(trx, baris.id, isi.alamat, pelaku.id, sekarang);
      await simpanIzin(trx, baris.id, null, isi.izin, pelaku.id, sekarang);
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PELANGGAN_DIBUAT",
        jenisObjek: "PELANGGAN",
        objekId: baris.id,
        dataSesudah: auditTanpaDataPribadi(isi),
        perangkat: opsi.perangkat ?? null,
      });
      // Hanya id yang disimpan di kunci idempotensi, agar data pribadi tidak tertinggal di sana.
      return { id: baris.id };
    }),
  );
  return detailPelanggan(db, id);
}

function kolomBerubah(lama: DetailPelanggan, baru: PermintaanUbahPelanggan, whatsapp: string): string[] {
  const alamatLama = lama.alamat.map((a) => ({ label: a.label, alamat: a.alamat, tautanMaps: a.tautanMaps }));
  const berbeda: [string, boolean][] = [
    ["nama", lama.nama !== baru.nama],
    ["namaUsaha", lama.namaUsaha !== baru.namaUsaha],
    ["whatsapp", lama.whatsapp !== whatsapp],
    ["jenis", lama.jenis !== baru.jenis],
    ["sumber", lama.sumber !== baru.sumber],
    ["alamat", JSON.stringify(alamatLama) !== JSON.stringify(baru.alamat)],
    ["izinPromosiWhatsapp", lama.izin.promosiWhatsapp.aktif !== baru.izin.promosiWhatsapp],
    ["izinPortofolio", lama.izin.portofolio.aktif !== baru.izin.portofolio],
  ];
  return berbeda.filter(([, beda]) => beda).map(([nama]) => nama);
}

/** PUT /api/v1/pelanggan/{id}: Owner dan Admin (PLG KELOLA). Nomor sendiri bukan nomor ganda. */
export async function ubahPelanggan(
  db: Kysely<Basisdata>,
  pelaku: PelakuPelanggan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPelanggan = {},
): Promise<{ pelanggan: DetailPelanggan }> {
  const isi = validasi(skemaPermintaanUbahPelanggan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const whatsapp = nomor62(isi.whatsapp);

  await denganTransaksi(db, async (trx) => {
    if (!POLA_UUID.test(id)) throw tidakDitemukan();
    // Kunci baris agar dua penyimpanan bersamaan tidak saling menimpa izin dan alamat.
    await trx.selectFrom("pelanggan").select("id").where("id", "=", id).where("dianonimkan_pada", "is", null).forUpdate().executeTakeFirst();
    const lama = await bacaDetail(trx, id);
    if (lama === null) throw tidakDitemukan();
    const berubah = kolomBerubah(lama, isi, whatsapp);
    if (berubah.length === 0) return;
    await pastikanNomorBebas(trx, whatsapp, id);

    await trx
      .updateTable("pelanggan")
      .set((eb) => ({
        nama: isi.nama,
        nama_usaha: isi.namaUsaha,
        whatsapp,
        jenis: isi.jenis,
        sumber: isi.sumber,
        diubah_pada: sekarang,
        diubah_oleh: pelaku.id,
        versi: eb("versi", "+", 1),
      }))
      .where("id", "=", id)
      .execute()
      .catch((galat: unknown) => {
        throw adalahGalatNomorGanda(galat) ? buatGalat("NOMOR_WA_SUDAH_TERDAFTAR") : galat;
      });
    if (berubah.includes("alamat")) {
      // Salinan nama dan nomor di pesanan ikut dihapus; nilai uang dan nomor dokumen tetap (migrasi 0021).
      await trx
        .updateTable("pesanan")
        .set({ nama_pelanggan: NAMA_PELANGGAN_DIANONIMKAN, whatsapp_pelanggan: null })
        .where("pelanggan_id", "=", id)
        .execute();
      await trx.deleteFrom("alamat_pelanggan").where("pelanggan_id", "=", id).execute();
      await simpanAlamat(trx, id, isi.alamat, pelaku.id, sekarang);
    }
    await simpanIzin(trx, id, lama.izin, isi.izin, pelaku.id, sekarang);
    await catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "PELANGGAN_DIUBAH",
      jenisObjek: "PELANGGAN",
      objekId: id,
      dataSebelum: auditTanpaDataPribadi({
        ...lama,
        izin: { promosiWhatsapp: lama.izin.promosiWhatsapp.aktif, portofolio: lama.izin.portofolio.aktif },
      }),
      dataSesudah: { kolomBerubah: berubah, ...auditTanpaDataPribadi(isi) },
      perangkat: opsi.perangkat ?? null,
    });
  });
  return detailPelanggan(db, id);
}

/**
 * POST /api/v1/pelanggan/{id}/anonimkan (PLG-05; keputusan Owner N34): Owner dan Manager, alasan wajib.
 * Nama diganti, nama usaha dan nomor dikosongkan, alamat dihapus, izin dicabut. Baris pelanggan, saldo, dan
 * transaksi yang merujuknya tetap ada. Tidak bisa dibatalkan.
 */
export async function anonimkanPelanggan(
  db: Kysely<Basisdata>,
  pelaku: PelakuPelanggan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPelanggan = {},
): Promise<{ id: string; dianonimkanPada: string }> {
  const isi = validasi(skemaPermintaanAnonimkanPelanggan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `anonimkanPelanggan ${id}`, isi }, async () => {
      if (!POLA_UUID.test(id)) throw tidakDitemukan();
      const ada = await trx
        .selectFrom("pelanggan")
        .select("id")
        .where("id", "=", id)
        .where("dianonimkan_pada", "is", null)
        .forUpdate()
        .executeTakeFirst();
      if (ada === undefined) throw tidakDitemukan();

      await trx
        .updateTable("pelanggan")
        .set((eb) => ({
          nama: NAMA_PELANGGAN_DIANONIMKAN,
          nama_usaha: null,
          whatsapp: null,
          dianonimkan_pada: sekarang,
          dianonimkan_oleh: pelaku.id,
          diubah_pada: sekarang,
          diubah_oleh: pelaku.id,
          versi: eb("versi", "+", 1),
        }))
        .where("id", "=", id)
        .execute();
      // Salinan nama dan nomor di pesanan ikut dihapus; nilai uang dan nomor dokumen tetap (migrasi 0021).
      await trx
        .updateTable("pesanan")
        .set({ nama_pelanggan: NAMA_PELANGGAN_DIANONIMKAN, whatsapp_pelanggan: null })
        .where("pelanggan_id", "=", id)
        .execute();
      await trx.deleteFrom("alamat_pelanggan").where("pelanggan_id", "=", id).execute();
      // Alamat dan titik survei lokasi di inquiry pelanggan ini juga data pribadi (TASK-030).
      await trx
        .updateTable("survei_lokasi")
        .set({ alamat: ALAMAT_SURVEI_DIHAPUS, tautan_maps: null, lintang: null, bujur: null, catatan: null })
        .where("inquiry_id", "in", trx.selectFrom("inquiry").select("id").where("pelanggan_id", "=", id))
        .execute();
      await trx
        .updateTable("izin_pelanggan")
        .set({ aktif: false, sumber: "STAF", diubah_pada: sekarang, diubah_oleh: pelaku.id })
        .where("pelanggan_id", "=", id)
        .where("aktif", "=", true)
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PELANGGAN_DIANONIMKAN",
        jenisObjek: "PELANGGAN",
        objekId: id,
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return { id, dianonimkanPada: waktuWib(sekarang) };
    }),
  );
}
