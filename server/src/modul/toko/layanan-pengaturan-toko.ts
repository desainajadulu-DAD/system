import { sql, type Kysely, type Transaction } from "kysely";
import { denganTransaksi } from "@/db/transaksi";
import type { BagianPengaturanTokoDb, Basisdata } from "@/db/skema";
import type { StafPelaku } from "@/kontrak/toko-staf/kontrak";
import {
  skemaPengaturanToko,
  skemaPermintaanUbahPengaturanToko,
  skemaPermintaanUbahProdukToko,
  skemaProdukTokoStaf,
  type PengaturanToko,
  type ProdukTokoStaf,
  type RiwayatPengaturanToko,
} from "@/kontrak/toko-pengaturan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { keadaanHarga } from "@/modul/master/katalog";
import { bacaProduk, jalankanAturan } from "@/modul/master/produk";
import { bacaRiwayatHarga } from "@/modul/master/baca-harga";
import { ambilPengaturan } from "@/modul/pengaturan/baca";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import {
  alasanCheckoutTertutup,
  alasanProdukTidakBisaDibeli,
  bolehLihatPengaturanToko,
  buatPengaturanTokoAwal,
  ubahPengaturanToko,
  ubahProdukToko,
  type KonteksProdukToko,
} from "./pengaturan-toko";

/**
 * Layanan server pengaturan toko dan produk toko (TASK-134 backend; keputusan N31).
 *
 * Aturan tidak ditulis ulang: keadaan dibaca dari basis data dalam bentuk kontrak, aturan murni
 * `./pengaturan-toko.ts` (sama dengan layar data contoh) menghasilkan keadaan baru, lalu hasilnya disimpan.
 * Setiap perubahan memakai kunci idempotensi, tercatat di jejak audit, dan berjalan dalam satu transaksi.
 * Bagian pengaturan atau produk yang belum pernah disimpan memakai keadaan awal "Belum diatur".
 */

type Koneksi = Kysely<Basisdata> | Transaction<Basisdata>;

/** Teks syarat, pembatalan, dan refund belum ada di sistem (keputusan T6 terbuka); checkout produksi tertutup. */
export const KEBIJAKAN_TOKO_TERSEDIA = false;

export interface OpsiToko {
  sekarang?: Date;
  perangkat?: string | null;
}

export interface DataPengaturanToko {
  pengaturan: PengaturanToko;
  riwayat: RiwayatPengaturanToko[];
}

const KOLOM_BAGIAN: Record<BagianPengaturanTokoDb, keyof PengaturanToko> = {
  IDENTITAS_KONTAK: "identitasKontak",
  PENGAMBILAN: "pengambilan",
  UNGGAHAN: "unggahan",
  PEMBAYARAN: "pembayaran",
  CHECKOUT: "checkout",
};

function tolakSelainOwnerManager(pelaku: StafPelaku): void {
  if (!bolehLihatPengaturanToko(pelaku.peran)) throw buatGalat("AKSES_DITOLAK");
}

/** Nama dan peran pengguna untuk kolom "oleh" (satu peran internal per akun). */
async function bacaOrang(db: Koneksi, id: readonly string[]): Promise<Map<string, StafPelaku>> {
  if (id.length === 0) return new Map();
  const baris = await db
    .selectFrom("pengguna as u")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "u.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select(["u.id", "u.nama", "r.kode as peran"])
    .where("u.id", "in", [...new Set(id)])
    .execute();
  return new Map(baris.map((b) => [b.id, { id: b.id, nama: b.nama, peran: b.peran as StafPelaku["peran"] }]));
}

// ---------------------------------------------------------------------------------------------
// Pengaturan toko
// ---------------------------------------------------------------------------------------------

async function bacaPengaturan(db: Koneksi): Promise<PengaturanToko> {
  const baris = await db
    .selectFrom("pengaturan_toko")
    .select(["bagian", "nilai", "diubah_pada", "diubah_oleh"])
    .orderBy("diubah_pada", "desc")
    .execute();
  const awal = buatPengaturanTokoAwal(KEBIJAKAN_TOKO_TERSEDIA);
  const terakhir = baris.at(0);
  const pengubahId = terakhir?.diubah_oleh ?? null;
  const orang = await bacaOrang(db, pengubahId === null ? [] : [pengubahId]);
  const isi: Record<string, unknown> = { ...awal };
  for (const b of baris) isi[KOLOM_BAGIAN[b.bagian]] = b.nilai;
  const oleh = pengubahId === null ? undefined : orang.get(pengubahId);
  const dasar = {
    ...(isi as Omit<PengaturanToko, "checkoutTerbuka" | "alasanCheckoutTertutup">),
    diubah: terakhir === undefined || oleh === undefined ? null : { oleh, pada: waktuWib(terakhir.diubah_pada) },
  };
  const alasan = alasanCheckoutTertutup(dasar, KEBIJAKAN_TOKO_TERSEDIA);
  return skemaPengaturanToko.parse({ ...dasar, checkoutTerbuka: alasan.length === 0, alasanCheckoutTertutup: alasan });
}

async function bacaRiwayat(db: Koneksi): Promise<RiwayatPengaturanToko[]> {
  const baris = await db
    .selectFrom("riwayat_pengaturan_toko")
    .select(["nomor", "bagian", "ringkasan", "alasan", "dibuat_oleh", "dibuat_pada"])
    .orderBy("nomor", "desc")
    .execute();
  const orang = await bacaOrang(
    db,
    baris.map((b) => b.dibuat_oleh),
  );
  return baris.map((b) => {
    const oleh = orang.get(b.dibuat_oleh);
    if (oleh === undefined) throw new Error(`Pengubah riwayat pengaturan toko ${b.nomor} tidak ditemukan.`);
    return {
      id: `RPT-${b.nomor}`,
      bagian: b.bagian,
      ringkasan: b.ringkasan,
      alasan: b.alasan,
      oleh,
      pada: waktuWib(b.dibuat_pada),
    };
  });
}

/** Pengaturan toko beserta riwayat (terbaru dulu). Hanya untuk dibaca server; hak dicek pemanggil. */
export async function bacaDataPengaturanToko(db: Koneksi): Promise<DataPengaturanToko> {
  return { pengaturan: await bacaPengaturan(db), riwayat: await bacaRiwayat(db) };
}

/** GET /api/v1/staf/toko/pengaturan: Owner dan Manager. */
export async function pengaturanTokoStaf(db: Kysely<Basisdata>, pelaku: StafPelaku): Promise<DataPengaturanToko> {
  tolakSelainOwnerManager(pelaku);
  return bacaDataPengaturanToko(db);
}

/** PUT /api/v1/staf/toko/pengaturan: satu bagian; pembayaran dan checkout hanya Owner (N31). */
export async function ubahPengaturanTokoStaf(
  db: Kysely<Basisdata>,
  pelaku: StafPelaku,
  isiMentah: unknown,
  opsi: OpsiToko = {},
): Promise<DataPengaturanToko> {
  tolakSelainOwnerManager(pelaku);
  const isi = validasi(skemaPermintaanUbahPengaturanToko, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const { bagian } = isi.perubahan;

  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: "ubahPengaturanToko", isi },
      async () => {
        // Satu perubahan pengaturan toko dalam satu waktu, termasuk saat bagian belum punya baris.
        await sql`SELECT pg_advisory_xact_lock(hashtext('pengaturan_toko'))`.execute(trx);
        const lama = await bacaPengaturan(trx);
        const { pengaturan, entri } = jalankanAturan(() =>
          ubahPengaturanToko(lama, [], isi, pelaku, waktuWib(sekarang), KEBIJAKAN_TOKO_TERSEDIA),
        );
        const kolom = KOLOM_BAGIAN[bagian];
        const nilaiSebelum = JSON.stringify(lama[kolom]);
        const nilaiSesudah = JSON.stringify(pengaturan[kolom]);
        const simpan = await trx
          .insertInto("pengaturan_toko")
          .values({
            bagian,
            nilai: nilaiSesudah,
            dibuat_oleh: pelaku.id,
            diubah_oleh: pelaku.id,
            dibuat_pada: sekarang,
            diubah_pada: sekarang,
          })
          .onConflict((oc) =>
            oc.column("bagian").doUpdateSet((eb) => ({
              nilai: eb.ref("excluded.nilai"),
              diubah_oleh: pelaku.id,
              diubah_pada: sekarang,
              versi: sql<number>`pengaturan_toko.versi + 1`,
            })),
          )
          .returning("id")
          .executeTakeFirstOrThrow();
        await trx
          .insertInto("riwayat_pengaturan_toko")
          .values({
            bagian,
            nilai_sebelum: nilaiSebelum,
            nilai_sesudah: nilaiSesudah,
            ringkasan: entri.ringkasan,
            alasan: isi.alasan,
            dibuat_oleh: pelaku.id,
            dibuat_pada: sekarang,
          })
          .execute();
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "PENGATURAN_TOKO_DIUBAH",
          jenisObjek: "PENGATURAN_TOKO",
          objekId: simpan.id,
          dataSebelum: { bagian, nilai: lama[kolom] },
          dataSesudah: { bagian, nilai: pengaturan[kolom] },
          alasan: isi.alasan,
          perangkat: opsi.perangkat ?? null,
        });
        return bacaDataPengaturanToko(trx);
      },
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Produk toko
// ---------------------------------------------------------------------------------------------

async function konteksProduk(db: Koneksi, sekarang: Date): Promise<KonteksProdukToko> {
  const pengaturan = await bacaPengaturan(db);
  return {
    checkoutTerbuka: pengaturan.checkoutTerbuka,
    dpMinimalBp: await ambilPengaturan(db as Kysely<Basisdata>, "dp_persen", sekarang),
  };
}

/** Produk toko dalam bentuk kontrak. `kode` kosong = semua produk katalog, urut kode. */
export async function bacaProdukToko(db: Koneksi, sekarang: Date, kode?: string): Promise<ProdukTokoStaf[]> {
  const katalog = await bacaProduk(db, kode);
  if (katalog.length === 0) return [];
  const produkId = katalog.map((k) => k.id);
  const konteks = await konteksProduk(db, sekarang);
  const harga = await bacaRiwayatHarga(db, { produkId });
  const tanggal = tanggalWib(sekarang);

  const toko = await db.selectFrom("produk_toko").selectAll().where("produk_id", "in", produkId).execute();
  const tokoId = toko.map((t) => t.id);
  const foto =
    tokoId.length === 0
      ? []
      : await db.selectFrom("foto_produk_toko").selectAll().where("produk_toko_id", "in", tokoId).orderBy("urutan").execute();
  const opsi =
    tokoId.length === 0
      ? []
      : await db.selectFrom("opsi_produk_toko").selectAll().where("produk_toko_id", "in", tokoId).orderBy("urutan").execute();
  const pilihan =
    opsi.length === 0
      ? []
      : await db
          .selectFrom("pilihan_opsi_produk_toko")
          .selectAll()
          .where(
            "opsi_id",
            "in",
            opsi.map((o) => o.id),
          )
          .orderBy("urutan")
          .execute();
  const orang = await bacaOrang(
    db,
    toko.flatMap((t) => (t.diubah_oleh === null ? [] : [t.diubah_oleh])),
  );

  return katalog.map(({ id, produk }) => {
    const t = toko.find((x) => x.produk_id === id);
    const pengubahId = t?.diubah_oleh ?? null;
    const oleh = pengubahId === null ? undefined : orang.get(pengubahId);
    const dasar: Omit<ProdukTokoStaf, "alasanTidakBisaDibeli"> = {
      kode: produk.kode,
      nama: produk.nama,
      kategori: produk.kategori,
      jalur: produk.jalur,
      statusKatalog: produk.status,
      hargaKatalog: keadaanHarga(harga.get(id) ?? [], tanggal),
      tampilDiToko: t?.tampil_di_toko ?? false,
      ringkasan: t?.ringkasan ?? null,
      deskripsi: t?.deskripsi ?? null,
      foto: foto.filter((f) => f.produk_toko_id === t?.id).map((f) => ({ url: f.url, alt: f.alt, izin: f.izin })),
      opsi: opsi
        .filter((o) => o.produk_toko_id === t?.id)
        .map((o) => ({
          kode: o.kode,
          nama: o.nama,
          wajib: o.wajib,
          pilihan: pilihan
            .filter((x) => x.opsi_id === o.id)
            .map((x) => ({ kode: x.kode, nama: x.nama, tambahanRp: x.tambahan_rp === null ? null : Number(x.tambahan_rp) })),
        })),
      kebutuhanBerkas: t?.kebutuhan_berkas ?? null,
      jenisJual: t?.jenis_jual ?? "PENAWARAN",
      aturanBayar:
        t === undefined || t.aturan_bayar === null
          ? null
          : t.aturan_bayar === "DP"
            ? { jenis: "DP", dpBp: t.dp_bp ?? 0 }
            : { jenis: "PENUH" },
      diubah: t === undefined || oleh === undefined ? null : { oleh, pada: waktuWib(t.diubah_pada) },
    };
    return skemaProdukTokoStaf.parse({ ...dasar, alasanTidakBisaDibeli: alasanProdukTidakBisaDibeli(dasar, konteks) });
  });
}

/** GET /api/v1/staf/toko/produk: Owner dan Manager. */
export async function produkTokoStaf(
  db: Kysely<Basisdata>,
  pelaku: StafPelaku,
  sekarang = new Date(),
): Promise<ProdukTokoStaf[]> {
  tolakSelainOwnerManager(pelaku);
  return bacaProdukToko(db, sekarang);
}

/** Satu produk toko untuk layar detail: Owner dan Manager. */
export async function detailProdukTokoStaf(
  db: Kysely<Basisdata>,
  pelaku: StafPelaku,
  kode: string,
  sekarang = new Date(),
): Promise<ProdukTokoStaf> {
  tolakSelainOwnerManager(pelaku);
  const produk = (await bacaProdukToko(db, sekarang, kode)).at(0);
  if (produk === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Produk tidak ditemukan.");
  return produk;
}

/** Simpan produk toko baru: kolom utama, lalu foto, opsi, dan pilihan diganti utuh. */
async function simpanProdukToko(
  trx: Transaction<Basisdata>,
  produkTokoId: string,
  baru: ProdukTokoStaf,
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  await trx
    .updateTable("produk_toko")
    .set((eb) => ({
      tampil_di_toko: baru.tampilDiToko,
      ringkasan: baru.ringkasan,
      deskripsi: baru.deskripsi,
      kebutuhan_berkas: baru.kebutuhanBerkas,
      jenis_jual: baru.jenisJual,
      aturan_bayar: baru.aturanBayar?.jenis ?? null,
      dp_bp: baru.aturanBayar?.jenis === "DP" ? baru.aturanBayar.dpBp : null,
      versi: eb("versi", "+", 1),
      diubah_pada: sekarang,
      diubah_oleh: pelakuId,
    }))
    .where("id", "=", produkTokoId)
    .executeTakeFirstOrThrow();

  const opsiLama = trx.selectFrom("opsi_produk_toko").select("id").where("produk_toko_id", "=", produkTokoId);
  await trx.deleteFrom("pilihan_opsi_produk_toko").where("opsi_id", "in", opsiLama).execute();
  await trx.deleteFrom("opsi_produk_toko").where("produk_toko_id", "=", produkTokoId).execute();
  await trx.deleteFrom("foto_produk_toko").where("produk_toko_id", "=", produkTokoId).execute();

  if (baru.foto.length > 0) {
    await trx
      .insertInto("foto_produk_toko")
      .values(
        baru.foto.map((f, i) => ({
          produk_toko_id: produkTokoId,
          urutan: i + 1,
          ...f,
          dibuat_oleh: pelakuId,
          dibuat_pada: sekarang,
        })),
      )
      .execute();
  }
  for (const [i, o] of baru.opsi.entries()) {
    const { id } = await trx
      .insertInto("opsi_produk_toko")
      .values({
        produk_toko_id: produkTokoId,
        urutan: i + 1,
        kode: o.kode,
        nama: o.nama,
        wajib: o.wajib,
        dibuat_oleh: pelakuId,
        dibuat_pada: sekarang,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await trx
      .insertInto("pilihan_opsi_produk_toko")
      .values(
        o.pilihan.map((x, j) => ({
          opsi_id: id,
          urutan: j + 1,
          kode: x.kode,
          nama: x.nama,
          tambahan_rp: x.tambahanRp,
          dibuat_oleh: pelakuId,
          dibuat_pada: sekarang,
        })),
      )
      .execute();
  }
}

/** PUT /api/v1/staf/toko/produk/{kode}: isi (Owner dan Manager) atau penjualan (hanya Owner, N31). */
export async function ubahProdukTokoStaf(
  db: Kysely<Basisdata>,
  pelaku: StafPelaku,
  kode: string,
  isiMentah: unknown,
  opsi: OpsiToko = {},
): Promise<ProdukTokoStaf> {
  tolakSelainOwnerManager(pelaku);
  const isi = validasi(skemaPermintaanUbahProdukToko, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();

  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ubahProdukToko ${kode}`, isi },
      async () => {
        const katalog = (await bacaProduk(trx, kode, true)).at(0);
        if (katalog === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Produk tidak ditemukan.");
        await trx
          .insertInto("produk_toko")
          .values({ produk_id: katalog.id, dibuat_oleh: pelaku.id, diubah_oleh: pelaku.id })
          .onConflict((oc) => oc.column("produk_id").doNothing())
          .execute();
        const { id: produkTokoId } = await trx
          .selectFrom("produk_toko")
          .select("id")
          .where("produk_id", "=", katalog.id)
          .forUpdate()
          .executeTakeFirstOrThrow();

        const [lama] = await bacaProdukToko(trx, sekarang, kode);
        const konteks = await konteksProduk(trx, sekarang);
        const baru = jalankanAturan(() => ubahProdukToko(lama, isi, pelaku, waktuWib(sekarang), konteks));
        await simpanProdukToko(trx, produkTokoId, baru, pelaku.id, sekarang);
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: isi.perubahan.bagian === "ISI" ? "PRODUK_TOKO_ISI_DIUBAH" : "PRODUK_TOKO_PENJUALAN_DIUBAH",
          jenisObjek: "PRODUK_TOKO",
          objekId: produkTokoId,
          dataSebelum: lama,
          dataSesudah: baru,
          alasan: isi.alasan,
          perangkat: opsi.perangkat ?? null,
        });
        const [sesudah] = await bacaProdukToko(trx, sekarang, kode);
        return sesudah;
      },
    ),
  );
}
