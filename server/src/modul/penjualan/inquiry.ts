import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaPermintaanBuatInquiry,
  skemaPermintaanTugaskanSurvei,
  skemaPermintaanUbahInquiry,
  type PermintaanBuatInquiry,
  type skemaInquiry,
} from "@/kontrak/penawaran/kontrak";
import type { SumberPelanggan } from "@/kontrak/pelanggan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { catatKejadian } from "@/modul/kejadian/catat";
import { buatGalat, validasi } from "@/umum/galat";
import { bacaTitikMaps, tautanMapsBolehDisimpan } from "@/umum/titik-maps";
import { waktuWib } from "@/umum/waktu";
import type { z } from "zod";

/**
 * Inquiry (brief pelanggan) dan survei lokasi di server (TASK-030; F-030; PSN-10, PNW-01), memenuhi kontrak
 * `penawaran` bagian inquiry.
 *
 * - Pelanggan wajib ada dan belum dianonimkan; produk katalog wajib aktif, variannya aktif, dan jalurnya sama
 *   dengan jalur item. Item custom (tanpa produk) tetap boleh.
 * - Survei lokasi hanya untuk inquiry Jalur Proyek (dijaga skema kontrak) dan ditugaskan ke akun aktif berperan
 *   Kepala Produksi (PSN-10). Penugasan mencatat kejadian `SURVEI_DITUGASKAN` untuk notifikasi.
 * - Inquiry hanya bisa diubah selama berstatus `INQUIRY`; perubahan memakai penguncian optimis `versiData`.
 * - Jejak audit dan kunci idempotensi tidak menyimpan alamat atau isi kebutuhan pelanggan, agar anonimisasi
 *   (PLG-05) benar-benar menghapus data pribadi; alamat survei ikut dihapus saat pelanggan dianonimkan.
 * - Hak akses diperiksa route dari matriks PNW: Owner dan Admin mengelola, Manager melihat.
 */

export interface PelakuInquiry {
  id: string;
}

export interface OpsiInquiry {
  sekarang?: Date;
  perangkat?: string | null;
}

type Inquiry = z.infer<typeof skemaInquiry>;
type Db = Kysely<Basisdata> | Transaction<Basisdata>;
type IsiInquiry = Pick<PermintaanBuatInquiry, "kanal" | "jalur" | "kebutuhan" | "survei" | "tenggat" | "item">;

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const tidakDitemukan = () => buatGalat("TIDAK_DITEMUKAN", "Inquiry tidak ditemukan.");

// ---------------------------------------------------------------------------------------------------------------
// Baca

/** GET /api/v1/inquiry/{id}: rincian inquiry beserta item dan survei lokasinya. */
export async function detailInquiry(db: Db, id: string): Promise<{ inquiry: Inquiry }> {
  if (!POLA_UUID.test(id)) throw tidakDitemukan();
  const b = await db
    .selectFrom("inquiry as i")
    .innerJoin("pelanggan as p", "p.id", "i.pelanggan_id")
    .select(["i.id", "i.nomor", "i.status", "i.kanal", "i.jalur_cetak", "i.jalur_proyek", "i.kebutuhan", "i.dibuat_pada", "i.versi"])
    .select(["p.id as pelanggan_id", "p.nama as pelanggan_nama", "p.nama_usaha as pelanggan_nama_usaha"])
    .select(sql<string | null>`to_char(i.tenggat, 'YYYY-MM-DD')`.as("tenggat"))
    .select((eb) =>
      eb
        .selectFrom("penawaran as w")
        .innerJoin("versi_penawaran as v", "v.penawaran_id", "w.id")
        .select("v.id")
        .whereRef("w.inquiry_id", "=", "i.id")
        .orderBy("v.nomor_versi", "desc")
        .limit(1)
        .as("penawaran_id"),
    )
    .where("i.id", "=", id)
    .executeTakeFirst();
  if (b === undefined) throw tidakDitemukan();

  const [item, survei] = await Promise.all([
    db.selectFrom("item_inquiry").selectAll().where("inquiry_id", "=", id).orderBy("urutan").execute(),
    db
      .selectFrom("survei_lokasi as s")
      .leftJoin("pengguna as g", "g.id", "s.petugas_id")
      .select(["s.alamat", "s.tautan_maps", "s.jadwal", "s.catatan", "s.status", "s.petugas_id", "g.nama as petugas_nama"])
      .where("s.inquiry_id", "=", id)
      .executeTakeFirst(),
  ]);

  return {
    inquiry: {
      id: b.id,
      nomor: b.nomor,
      status: b.status,
      pelanggan: { id: b.pelanggan_id, nama: b.pelanggan_nama, namaUsaha: b.pelanggan_nama_usaha },
      kanal: b.kanal as SumberPelanggan,
      jalur: [...(b.jalur_cetak ? (["CETAK"] as const) : []), ...(b.jalur_proyek ? (["PROYEK"] as const) : [])],
      kebutuhan: b.kebutuhan,
      survei:
        survei === undefined
          ? null
          : {
              alamat: survei.alamat,
              tautanMaps: survei.tautan_maps,
              jadwal: waktuWib(survei.jadwal),
              catatan: survei.catatan,
              status: survei.status,
              petugas: survei.petugas_id === null ? null : { id: survei.petugas_id, nama: survei.petugas_nama ?? "-" },
            },
      tenggat: b.tenggat,
      item: item.map((i) => ({
        id: i.id,
        jalur: i.jalur,
        kodeProduk: i.kode_produk,
        idVarian: i.kode_varian,
        deskripsi: i.deskripsi,
        ukuran: i.lebar_cm === null || i.tinggi_cm === null ? null : { lebarCm: i.lebar_cm, tinggiCm: i.tinggi_cm },
        jumlah: i.jumlah,
        satuan: i.satuan,
        catatan: i.catatan,
      })),
      // Versi penawaran terakhir dari inquiry ini (TASK-031), atau null bila belum ditawarkan.
      penawaranId: b.penawaran_id,
      dibuatPada: waktuWib(b.dibuat_pada),
      versi: b.versi,
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Pemeriksaan

async function pastikanPelangganAktif(trx: Transaction<Basisdata>, pelangganId: string): Promise<void> {
  const galat = buatGalat("TIDAK_DITEMUKAN", "Pelanggan tidak ditemukan atau datanya sudah dihapus.");
  if (!POLA_UUID.test(pelangganId)) throw galat;
  const ada = await trx
    .selectFrom("pelanggan")
    .select("id")
    .where("id", "=", pelangganId)
    .where("dianonimkan_pada", "is", null)
    .executeTakeFirst();
  if (ada === undefined) throw galat;
}

/** Id varian katalog per kode varian; menolak produk yang tidak ada, tidak aktif, atau jalurnya berbeda. Dipakai juga penawaran. */
export async function periksaKatalog(trx: Transaction<Basisdata>, item: readonly Pick<IsiInquiry["item"][number], "jalur" | "kodeProduk" | "idVarian">[]): Promise<Map<string, string>> {
  const kode = [...new Set(item.flatMap((i) => (i.idVarian === null ? [] : [i.idVarian])))];
  if (kode.length === 0) return new Map();
  const baris = await trx
    .selectFrom("varian_produk as v")
    .innerJoin("produk as p", "p.id", "v.produk_id")
    .select(["v.id", "v.kode", "v.aktif", "p.kode as kode_produk", "p.jalur", "p.status"])
    .where("v.kode", "in", kode)
    .execute();
  const peta = new Map(baris.map((b) => [b.kode, b]));
  item.forEach((i, n) => {
    if (i.idVarian === null) return;
    const ke = `Item ke-${String(n + 1)}`;
    const v = peta.get(i.idVarian);
    if (v?.kode_produk !== i.kodeProduk) throw buatGalat("VALIDASI_GAGAL", `${ke}: produk atau varian tidak ada di katalog.`);
    if (v.status !== "AKTIF" || !v.aktif) throw buatGalat("VALIDASI_GAGAL", `${ke}: produk atau varian sedang tidak aktif.`);
    if (v.jalur !== i.jalur) throw buatGalat("VALIDASI_GAGAL", `${ke}: jalur item harus sama dengan jalur produknya.`);
  });
  return new Map(baris.map((b) => [b.kode, b.id]));
}

function titikSurvei(tautan: string | null): { lintang: number | null; bujur: number | null } {
  if (tautan === null) return { lintang: null, bujur: null };
  if (!tautanMapsBolehDisimpan(tautan)) throw buatGalat("VALIDASI_GAGAL", "Tautan lokasi survei harus tautan Google Maps.");
  const hasil = bacaTitikMaps(tautan);
  return hasil.ok ? { lintang: hasil.titik.lintang, bujur: hasil.titik.bujur } : { lintang: null, bujur: null };
}

// ---------------------------------------------------------------------------------------------------------------
// Simpan

async function simpanItem(
  trx: Transaction<Basisdata>,
  inquiryId: string,
  item: IsiInquiry["item"],
  varian: Map<string, string>,
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  await trx
    .insertInto("item_inquiry")
    .values(
      item.map((i, n) => ({
        inquiry_id: inquiryId,
        urutan: n + 1,
        jalur: i.jalur,
        varian_produk_id: i.idVarian === null ? null : (varian.get(i.idVarian) ?? null),
        kode_produk: i.kodeProduk,
        kode_varian: i.idVarian,
        deskripsi: i.deskripsi,
        lebar_cm: i.ukuran?.lebarCm ?? null,
        tinggi_cm: i.ukuran?.tinggiCm ?? null,
        jumlah: i.jumlah,
        satuan: i.satuan,
        catatan: i.catatan,
        dibuat_pada: sekarang,
        dibuat_oleh: pelakuId,
      })),
    )
    .execute();
}

/** Tambah, perbarui, atau hapus survei mengikuti isian. Petugas dan statusnya tetap saat jadwal diubah. */
async function simpanSurvei(
  trx: Transaction<Basisdata>,
  inquiryId: string,
  survei: IsiInquiry["survei"],
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  const lama = await trx.selectFrom("survei_lokasi").select(["id", "status"]).where("inquiry_id", "=", inquiryId).forUpdate().executeTakeFirst();
  if (survei === null) {
    if (lama?.status === "SELESAI") throw buatGalat("VALIDASI_GAGAL", "Survei yang sudah selesai tidak bisa dihapus.");
    if (lama !== undefined) await trx.deleteFrom("survei_lokasi").where("id", "=", lama.id).execute();
    return;
  }
  const isi = { alamat: survei.alamat, tautan_maps: survei.tautanMaps, ...titikSurvei(survei.tautanMaps), jadwal: survei.jadwal, catatan: survei.catatan };
  if (lama === undefined) {
    await trx
      .insertInto("survei_lokasi")
      .values({ inquiry_id: inquiryId, ...isi, dibuat_pada: sekarang, diubah_pada: sekarang, dibuat_oleh: pelakuId, diubah_oleh: pelakuId })
      .execute();
    return;
  }
  await trx
    .updateTable("survei_lokasi")
    .set((eb) => ({ ...isi, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where("id", "=", lama.id)
    .execute();
}

/** Ringkasan untuk jejak audit: tanpa alamat, catatan, dan isi kebutuhan pelanggan. */
function ringkasAudit(x: Pick<IsiInquiry, "kanal" | "jalur" | "tenggat"> & {
  item: readonly { jalur: string; kodeProduk: string | null; idVarian: string | null; jumlah: number }[];
  survei: { jadwal: string } | null;
}) {
  return {
    kanal: x.kanal,
    jalur: x.jalur,
    tenggat: x.tenggat,
    item: x.item.map((i) => ({ jalur: i.jalur, kodeProduk: i.kodeProduk, idVarian: i.idVarian, jumlah: i.jumlah })),
    survei: x.survei === null ? null : { jadwal: x.survei.jadwal },
  };
}

/** Kunci baris inquiry, lalu pastikan masih bisa diubah dan versinya sama dengan yang dibaca klien. */
async function kunciInquiry(trx: Transaction<Basisdata>, id: string, versiData: number) {
  if (!POLA_UUID.test(id)) throw tidakDitemukan();
  const b = await trx.selectFrom("inquiry").select(["id", "nomor", "status", "versi"]).where("id", "=", id).forUpdate().executeTakeFirst();
  if (b === undefined) throw tidakDitemukan();
  if (b.status !== "INQUIRY") throw buatGalat("INQUIRY_TERKUNCI");
  if (b.versi !== versiData) throw buatGalat("INQUIRY_SUDAH_DIUBAH");
  return b;
}

// ---------------------------------------------------------------------------------------------------------------
// Tindakan

/** POST /api/v1/inquiry: catat brief beserta item dan survei lokasinya. */
export async function buatInquiry(
  db: Kysely<Basisdata>,
  pelaku: PelakuInquiry,
  isiMentah: unknown,
  opsi: OpsiInquiry = {},
): Promise<{ inquiry: Inquiry }> {
  const isi = validasi(skemaPermintaanBuatInquiry, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: "buatInquiry", isi }, async () => {
      await pastikanPelangganAktif(trx, isi.pelangganId);
      const varian = await periksaKatalog(trx, isi.item);
      const nomor = await ambilNomorDokumen(trx, "INQ", sekarang);
      const baris = await trx
        .insertInto("inquiry")
        .values({
          nomor,
          pelanggan_id: isi.pelangganId,
          kanal: isi.kanal,
          jalur_cetak: isi.jalur.includes("CETAK"),
          jalur_proyek: isi.jalur.includes("PROYEK"),
          kebutuhan: isi.kebutuhan,
          tenggat: isi.tenggat,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
          dibuat_oleh: pelaku.id,
          diubah_oleh: pelaku.id,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await simpanItem(trx, baris.id, isi.item, varian, pelaku.id, sekarang);
      await simpanSurvei(trx, baris.id, isi.survei, pelaku.id, sekarang);
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "INQUIRY_DIBUAT",
        jenisObjek: "INQUIRY",
        objekId: baris.id,
        dataSesudah: { nomor, pelangganId: isi.pelangganId, ...ringkasAudit(isi) },
        perangkat: opsi.perangkat ?? null,
      });
      // Hanya id yang disimpan di kunci idempotensi, agar data pribadi tidak tertinggal di sana.
      return { id: baris.id };
    }),
  );
  return detailInquiry(db, id);
}

/** PUT /api/v1/inquiry/{id}: ubah brief yang belum ditawarkan; item diganti seluruhnya. */
export async function ubahInquiry(
  db: Kysely<Basisdata>,
  pelaku: PelakuInquiry,
  id: string,
  isiMentah: unknown,
  opsi: OpsiInquiry = {},
): Promise<{ inquiry: Inquiry }> {
  const isi = validasi(skemaPermintaanUbahInquiry, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  await denganTransaksi(db, async (trx) => {
    await kunciInquiry(trx, id, isi.versiData);
    const { inquiry: sebelum } = await detailInquiry(trx, id);
    const varian = await periksaKatalog(trx, isi.item);
    await trx
      .updateTable("inquiry")
      .set((eb) => ({
        kanal: isi.kanal,
        jalur_cetak: isi.jalur.includes("CETAK"),
        jalur_proyek: isi.jalur.includes("PROYEK"),
        kebutuhan: isi.kebutuhan,
        tenggat: isi.tenggat,
        diubah_pada: sekarang,
        diubah_oleh: pelaku.id,
        versi: eb("versi", "+", 1),
      }))
      .where("id", "=", id)
      .execute();
    await trx.deleteFrom("item_inquiry").where("inquiry_id", "=", id).execute();
    await simpanItem(trx, id, isi.item, varian, pelaku.id, sekarang);
    await simpanSurvei(trx, id, isi.survei, pelaku.id, sekarang);
    await catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "INQUIRY_DIUBAH",
      jenisObjek: "INQUIRY",
      objekId: id,
      dataSebelum: ringkasAudit(sebelum),
      dataSesudah: ringkasAudit(isi),
      perangkat: opsi.perangkat ?? null,
    });
  });
  return detailInquiry(db, id);
}

/** Akun aktif berperan Kepala Produksi (PSN-10: survei lokasi Jalur Proyek). */
async function bacaPetugasSurvei(trx: Transaction<Basisdata>, petugasId: string): Promise<{ id: string; nama: string }> {
  const galat = buatGalat("VALIDASI_GAGAL", "Petugas survei harus akun aktif berperan Kepala Produksi.");
  if (!POLA_UUID.test(petugasId)) throw galat;
  const petugas = await trx
    .selectFrom("pengguna as g")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "g.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select(["g.id", "g.nama"])
    .where("g.id", "=", petugasId)
    .where("g.status", "=", "AKTIF")
    .where("r.kode", "=", "KEPALA_PRODUKSI")
    .where("r.aktif", "=", true)
    .executeTakeFirst();
  if (petugas === undefined) throw galat;
  return petugas;
}

/** POST /api/v1/inquiry/{id}/survei/petugas: tugaskan atau ganti petugas survei lokasi. */
export async function tugaskanSurvei(
  db: Kysely<Basisdata>,
  pelaku: PelakuInquiry,
  id: string,
  isiMentah: unknown,
  opsi: OpsiInquiry = {},
): Promise<{ inquiry: Inquiry }> {
  const isi = validasi(skemaPermintaanTugaskanSurvei, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  await denganTransaksi(db, async (trx) => {
    const inquiry = await kunciInquiry(trx, id, isi.versiData);
    const survei = await trx
      .selectFrom("survei_lokasi")
      .select(["id", "status", "petugas_id", "jadwal"])
      .where("inquiry_id", "=", id)
      .forUpdate()
      .executeTakeFirst();
    if (survei === undefined) throw buatGalat("VALIDASI_GAGAL", "Inquiry ini tidak punya survei lokasi.");
    if (survei.status === "SELESAI") throw buatGalat("VALIDASI_GAGAL", "Survei sudah selesai; petugasnya tidak bisa diganti.");
    const petugas = await bacaPetugasSurvei(trx, isi.petugasId);

    await trx
      .updateTable("survei_lokasi")
      .set((eb) => ({
        status: "DITUGASKAN",
        petugas_id: petugas.id,
        ditugaskan_oleh: pelaku.id,
        ditugaskan_pada: sekarang,
        diubah_pada: sekarang,
        diubah_oleh: pelaku.id,
        versi: eb("versi", "+", 1),
      }))
      .where("id", "=", survei.id)
      .execute();
    await trx
      .updateTable("inquiry")
      .set((eb) => ({ diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
      .where("id", "=", id)
      .execute();
    await catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "SURVEI_DITUGASKAN",
      jenisObjek: "INQUIRY",
      objekId: id,
      dataSebelum: { petugasId: survei.petugas_id },
      dataSesudah: { petugasId: petugas.id },
      perangkat: opsi.perangkat ?? null,
    });
    await catatKejadian(trx, {
      jenis: "SURVEI_DITUGASKAN",
      peranTujuan: "KEPALA_PRODUKSI",
      jenisObjek: "inquiry",
      objekId: id,
      data: { nomor: inquiry.nomor, jadwal: waktuWib(survei.jadwal), petugasId: petugas.id, petugasNama: petugas.nama },
      pelakuId: pelaku.id,
      waktu: sekarang,
    });
  });
  return detailInquiry(db, id);
}
