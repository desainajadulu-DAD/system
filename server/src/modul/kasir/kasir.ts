import { hargaSegmen } from "@/modul/master/inventori";
import { tarifUntuk } from "@/modul/master/simulasi";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { ribuan } from "@/komponen/format-rupiah";
import {
  nomorAmbilDari,
  skemaPermintaanBukaKasir,
  skemaPermintaanTransaksiKasir,
  skemaPermintaanTutupKasir,
  skemaPermintaanVerifikasiTutupKasir,
  skemaSesiKasir,
  skemaTransaksiKasir,
  type IndikatorKasir,
  type ProdukKasir,
  type SesiKasir,
  type TransaksiKasir,
} from "@/kontrak/kasir/kontrak";
import type { Produk, UsulanHarga } from "@/kontrak/master/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { samakanSesudahVerifikasi } from "@/modul/keuangan/pembayaran/alokasi";
import { bacaRiwayatHarga } from "@/modul/master/baca-harga";
import { hitungHarga } from "@/modul/master/kalkulator";
import { hargaBerlaku } from "@/modul/master/katalog";
import { bacaProduk } from "@/modul/master/produk";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { ambilNomorDokumen } from "./nomor-dokumen";
import { kedaluwarsakanVoidSesi } from "./void";

/**
 * Kasir di server (TASK-070; F-070; KSR-01, KSR-02, KSR-03, KSR-05, KSR-06; keputusan E3 dan N38), memenuhi
 * kontrak `kasir`.
 *
 * - Satu laci, satu sesi dibuka sekaligus. Hanya kasir pemilik sesi yang mencatat transaksi dan menutupnya.
 * - Transaksi kasir = pesanan cepat bersumber `KASIR` ditambah satu pembayaran sebesar total. Tunai: pesanan
 *   `SELESAI`, barang diserahkan di tempat, kecuali berisi produk yang perlu dikerjakan: masuk antrean `PRODUKSI`
 *   (TASK-116, N42; lihat `antrean.ts`). QRIS dan transfer: pesanan `MENUNGGU_PELUNASAN` dan barang ditahan sampai
 *   Admin memverifikasi mutasi (keputusan Owner 14 Desember 2026, N39); verifikasi memindahkannya ke
 *   `SIAP_DISERAHKAN` atau ke antrean bila perlu dikerjakan (TASK-037, `statusSetelahMutasiTerverifikasi`) dan serah terima ke `SELESAI` (TASK-116). Harga dihitung server dengan kalkulator yang sama dengan katalog; HP hanya mengirim kode dan
 *   jumlah. Kode produk kasir adalah kode varian master (`P06-V1`).
 * - Semua pembayaran tercatat `MENUNGGU_VERIFIKASI`. Tunai menjadi `TERVERIFIKASI` saat Manager memverifikasi tutup
 *   kasirnya; QRIS dan transfer menunggu pencocokan mutasi (TASK-037). Status transaksi di kontrak (`LUNAS` atau
 *   `MENUNGGU_VERIFIKASI`) adalah sudut pandang kasir: tunai sudah di tangan.
 * - Hak akses diperiksa pemanggil (route `endpoint()`) dari matriks KSR.
 */

export interface PelakuKasir {
  id: string;
}

export interface OpsiKasir {
  sekarang?: Date;
  perangkat?: string | null;
}

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PELANGGAN_UMUM = "Pelanggan umum";
const BATAS_PESANAN_SIAP = 5;

const rupiah = (nilai: number): string => `Rp ${ribuan(nilai)}`;
const angka = (nilai: string | number | null): number => Number(nilai ?? 0);

// ---------------------------------------------------------------------------------------------------------------
// Produk kasir

interface BarangKasir extends ProdukKasir {
  produkId: string;
  varianId: string;
  produk: Produk;
  berlaku: UsulanHarga;
}

/**
 * Varian yang boleh dijual di kasir hari ini: produk `AKTIF` dan `bolehKasir`, varian aktif, satuan jual bukan per
 * luas, dan harga berlaku untuk varian itu tepat satu rentang mulai 1 tanpa batas atas (N38).
 */
async function bacaBarangKasir(db: Db, sekarang: Date): Promise<Map<string, BarangKasir>> {
  const tanggal = tanggalWib(sekarang);
  const produk = (await bacaProduk(db)).filter((b) => b.produk.status === "AKTIF" && b.produk.bolehKasir && b.produk.satuanJual !== "M2");
  const hasil = new Map<string, BarangKasir>();
  if (produk.length === 0) return hasil;
  const riwayat = await bacaRiwayatHarga(db, { produkId: produk.map((b) => b.id) });
  const satuan = await db.selectFrom("satuan").select(["kode", "simbol"]).execute();
  const simbol = new Map(satuan.map((s) => [s.kode, s.simbol]));
  const varianDb = await db.selectFrom("varian_produk").select(["id", "kode"]).where("produk_id", "in", produk.map((b) => b.id)).execute();
  const idVarian = new Map(varianDb.map((v) => [v.kode, v.id]));

  for (const b of produk) {
    const berlaku = hargaBerlaku(riwayat.get(b.id) ?? [], tanggal);
    if (berlaku === null || b.produk.satuanJual === null) continue;
    for (const v of b.produk.varian) {
      if (!v.aktif) continue;
      const tingkat = berlaku.tingkat.filter((t) => t.idVarian === v.id);
      const varianId = idVarian.get(v.id);
      if (varianId === undefined || tingkat.length !== 1 || tingkat[0].jumlahMin !== 1 || tingkat[0].jumlahMaks !== null) continue;
      hasil.set(v.id, {
        kode: v.id,
        nama: b.produk.nama,
        varian: v.spesifikasi === null ? v.nama : `${v.nama}, ${v.spesifikasi}`,
        kategori: b.produk.kategori,
        satuan: simbol.get(b.produk.satuanJual) ?? b.produk.satuanJual,
        hargaRp: tingkat[0].hargaRp,
        moq: v.moq ?? 1,
        kelipatan: v.kelipatan,
        wajibCatatan: b.produk.wajibCatatanKasir,
        perluDikerjakan: b.produk.perluDikerjakanKasir,
        produkId: b.id,
        varianId,
        produk: b.produk,
        berlaku,
      });
    }
  }
  return hasil;
}

/** GET /api/v1/kasir/produk, urut kode varian. */
export async function daftarProdukKasir(db: Kysely<Basisdata>, sekarang = new Date()): Promise<{ produk: ProdukKasir[] }> {
  const barang = [...(await bacaBarangKasir(db, sekarang)).values()].sort((a, b) => a.kode.localeCompare(b.kode));
  return {
    produk: barang.map((b) => ({
      kode: b.kode,
      nama: b.nama,
      varian: b.varian,
      kategori: b.kategori,
      satuan: b.satuan,
      hargaRp: b.hargaRp,
      moq: b.moq,
      kelipatan: b.kelipatan,
      wajibCatatan: b.wajibCatatan,
      perluDikerjakan: b.perluDikerjakan,
    })),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Sesi kasir: baca

async function ringkasanSesi(db: Db, sesiId: string) {
  // Tunai bersih: pembayaran tunai dikurangi pembalik tunai (void disetujui, TASK-117). Non-tunai yang sudah dibalik
  // tidak lagi ditunggu mutasinya.
  const { rows } = await sql<{
    jumlah_transaksi: string;
    tunai_rp: string;
    non_tunai_rp: string;
    tunai_dikembalikan_rp: string;
    jumlah_void: string;
    void_menunggu: string;
  }>`
    SELECT
      (SELECT count(*) FROM pembayaran WHERE sesi_kasir_id = ${sesiId} AND jenis = 'PEMBAYARAN') AS jumlah_transaksi,
      COALESCE(sum(CASE WHEN b.metode = 'TUNAI' THEN (CASE WHEN b.jenis = 'DIBALIK' THEN -b.nominal_rp ELSE b.nominal_rp END) END), 0)
        AS tunai_rp,
      COALESCE(sum(CASE WHEN b.metode <> 'TUNAI' AND b.jenis = 'PEMBAYARAN' AND b.status = 'MENUNGGU_VERIFIKASI'
        AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK') THEN b.nominal_rp END), 0)
        AS non_tunai_rp,
      COALESCE(sum(CASE WHEN b.metode = 'TUNAI' AND b.jenis = 'DIBALIK' THEN b.nominal_rp END), 0) AS tunai_dikembalikan_rp,
      (SELECT count(*) FROM pengajuan_void_kasir WHERE sesi_kasir_id = ${sesiId} AND status = 'DISETUJUI') AS jumlah_void,
      (SELECT count(*) FROM pengajuan_void_kasir WHERE sesi_kasir_id = ${sesiId} AND status = 'MENUNGGU') AS void_menunggu
    FROM pembayaran b WHERE b.sesi_kasir_id = ${sesiId}`.execute(db);
  const r = rows[0];
  return {
    jumlahTransaksi: angka(r.jumlah_transaksi),
    tunaiMasukRp: angka(r.tunai_rp),
    nonTunaiMenungguRp: angka(r.non_tunai_rp),
    jumlahVoid: angka(r.jumlah_void),
    tunaiDikembalikanRp: angka(r.tunai_dikembalikan_rp),
    voidMenunggu: angka(r.void_menunggu),
  };
}

async function bacaSesi(db: Db, saring: { id?: string; kasirDibuka?: string }): Promise<SesiKasir | null> {
  let q = db
    .selectFrom("sesi_kasir as s")
    .innerJoin("pengguna as k", "k.id", "s.kasir_id")
    .leftJoin("pengguna as t", "t.id", "s.ditutup_oleh")
    .leftJoin("pengguna as v", "v.id", "s.diverifikasi_oleh")
    .selectAll("s")
    .select(["k.nama as nama_kasir", "t.nama as nama_penutup", "v.nama as nama_pemverifikasi"]);
  if (saring.id !== undefined) q = q.where("s.id", "=", saring.id);
  if (saring.kasirDibuka !== undefined) q = q.where("s.kasir_id", "=", saring.kasirDibuka).where("s.status", "=", "DIBUKA");
  const s = await q.executeTakeFirst();
  if (s === undefined) return null;

  const ringkasan = await ringkasanSesi(db, s.id);
  const saldoAwal = angka(s.saldo_awal_rp);
  return skemaSesiKasir.parse({
    id: s.id,
    nomor: s.nomor,
    status: s.status,
    kasir: { id: s.kasir_id, nama: s.nama_kasir },
    dibukaPada: waktuWib(s.dibuka_pada),
    saldoAwalRp: saldoAwal,
    ringkasan: {
      ...ringkasan,
      // Setelah ditutup, jumlah seharusnya adalah salinan saat tutup kasir.
      seharusnyaDiLaciRp: s.seharusnya_rp === null ? saldoAwal + ringkasan.tunaiMasukRp : angka(s.seharusnya_rp),
    },
    penutupan:
      s.status === "DIBUKA" || s.ditutup_oleh === null || s.ditutup_pada === null
        ? null
        : {
            rincianPecahan: s.rincian_pecahan,
            uangFisikRp: angka(s.uang_fisik_rp),
            selisihRp: angka(s.selisih_rp),
            alasanSelisih: s.alasan_selisih,
            ditutupOleh: { id: s.ditutup_oleh, nama: s.nama_penutup ?? "" },
            ditutupPada: waktuWib(s.ditutup_pada),
          },
    verifikasi:
      s.diverifikasi_oleh === null || s.diverifikasi_pada === null
        ? null
        : {
            oleh: { id: s.diverifikasi_oleh, nama: s.nama_pemverifikasi ?? "" },
            pada: waktuWib(s.diverifikasi_pada),
            catatan: s.catatan_verifikasi,
          },
  });
}

async function bacaSesiWajib(db: Db, id: string): Promise<SesiKasir> {
  const sesi = await bacaSesi(db, { id });
  if (sesi === null) throw buatGalat("TIDAK_DITEMUKAN", "Sesi kasir tidak ditemukan.");
  return sesi;
}

/** GET /api/v1/kasir/sesi-aktif: sesi yang sedang dibuka pengguna ini. */
export async function sesiAktif(db: Kysely<Basisdata>, pelaku: PelakuKasir): Promise<{ sesi: SesiKasir | null }> {
  return { sesi: await bacaSesi(db, { kasirDibuka: pelaku.id }) };
}

/** Kunci baris sesi untuk tindakan; `null` bila id bukan sesi. */
/** Kunci baris sesi kasir untuk transaksi; `null` bila id tidak sah atau tidak ada. Dipakai juga pelunasan (TASK-118). */
export interface SesiTerkunci {
  id: string;
  kasir_id: string;
  status: "DIBUKA" | "DITUTUP" | "TERVERIFIKASI";
  saldo_awal_rp: string;
  ditutup_oleh: string | null;
  diverifikasi_oleh: string | null;
}

export async function kunciSesi(trx: Transaction<Basisdata>, id: string): Promise<SesiTerkunci | null> {
  if (!POLA_UUID.test(id)) return null;
  return (
    (await trx
      .selectFrom("sesi_kasir")
      .select(["id", "kasir_id", "status", "saldo_awal_rp", "ditutup_oleh", "diverifikasi_oleh"])
      .where("id", "=", id)
      .forUpdate()
      .executeTakeFirst()) ?? null
  );
}

function adalahGalatUnik(galat: unknown, constraint: string): boolean {
  const g = galat as { code?: string; constraint?: string } | null;
  return g?.code === "23505" && g.constraint === constraint;
}

// ---------------------------------------------------------------------------------------------------------------
// Buka kasir (KSR-01)

/** POST /api/v1/kasir/sesi: Owner dan Admin (KSR KELOLA). */
export async function bukaKasir(
  db: Kysely<Basisdata>,
  pelaku: PelakuKasir,
  isiMentah: unknown,
  opsi: OpsiKasir = {},
): Promise<{ sesi: SesiKasir }> {
  const isi = validasi(skemaPermintaanBukaKasir, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: "bukaKasir", isi }, async () => {
      const dibuka = await trx
        .selectFrom("sesi_kasir as s")
        .innerJoin("pengguna as k", "k.id", "s.kasir_id")
        .select(["s.kasir_id", "k.nama"])
        .where("s.status", "=", "DIBUKA")
        .executeTakeFirst();
      if (dibuka !== undefined) {
        throw buatGalat(
          "KASIR_SUDAH_DIBUKA",
          dibuka.kasir_id === pelaku.id ? undefined : `Kasir sedang dibuka oleh ${dibuka.nama}. Minta ${dibuka.nama} menutup kasir dulu.`,
        );
      }
      const nomor = await ambilNomorDokumen(trx, "KSR", sekarang);
      const baris = await trx
        .insertInto("sesi_kasir")
        .values({
          nomor,
          kasir_id: pelaku.id,
          saldo_awal_rp: isi.saldoAwalRp,
          dibuka_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
          dibuat_oleh: pelaku.id,
          diubah_oleh: pelaku.id,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
        .catch((galat: unknown) => {
          throw adalahGalatUnik(galat, "sesi_kasir_satu_dibuka") ? buatGalat("KASIR_SUDAH_DIBUKA") : galat;
        });
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "KASIR_DIBUKA",
        jenisObjek: "SESI_KASIR",
        objekId: baris.id,
        dataSesudah: { nomor, saldoAwalRp: isi.saldoAwalRp },
        perangkat: opsi.perangkat ?? null,
      });
      return { id: baris.id };
    }),
  );
  return { sesi: await bacaSesiWajib(db, id) };
}

// ---------------------------------------------------------------------------------------------------------------
// Transaksi kasir (KSR-02, KSR-03)

async function bacaTransaksi(db: Db, pesananId: string): Promise<TransaksiKasir> {
  const p = await db
    .selectFrom("pesanan as p")
    .innerJoin("pembayaran as b", (j) => j.onRef("b.pesanan_id", "=", "p.id").on("b.jenis", "=", "PEMBAYARAN"))
    .innerJoin("pengguna as k", "k.id", "b.dicatat_oleh")
    .select(["p.id", "p.nomor", "p.sesi_kasir_id", "p.total_rp", "p.dibuat_pada", "b.metode", "b.diterima_rp", "b.kembalian_rp", "b.dicatat_oleh", "k.nama", "p.pelanggan_id", "p.nama_pelanggan", "p.whatsapp_pelanggan", "p.perlu_dikerjakan"])
    .where("p.id", "=", pesananId)
    .executeTakeFirstOrThrow();
  const item = await db
    .selectFrom("item_pesanan")
    .select(["kode_varian", "nama_produk", "nama_varian", "satuan", "harga_satuan_rp", "jumlah", "subtotal_rp", "catatan"])
    .where("pesanan_id", "=", pesananId)
    .orderBy("urutan")
    .execute();
  return skemaTransaksiKasir.parse({
    id: p.id,
    nomor: p.nomor,
    sesiId: p.sesi_kasir_id,
    kasir: { id: p.dicatat_oleh, nama: p.nama },
    pelanggan:
      p.pelanggan_id === null || p.nama_pelanggan === null
        ? null
        : { id: p.pelanggan_id, nama: p.nama_pelanggan, whatsapp: p.whatsapp_pelanggan },
    dibuatPada: waktuWib(p.dibuat_pada),
    baris: item.map((i) => ({
      kodeProduk: i.kode_varian,
      nama: i.nama_produk,
      varian: i.nama_varian,
      satuan: i.satuan,
      hargaSatuanRp: angka(i.harga_satuan_rp),
      jumlah: i.jumlah,
      subtotalRp: angka(i.subtotal_rp),
      catatan: i.catatan,
    })),
    totalRp: angka(p.total_rp),
    metode: p.metode,
    diterimaRp: p.diterima_rp === null ? null : angka(p.diterima_rp),
    kembalianRp: p.kembalian_rp === null ? null : angka(p.kembalian_rp),
    status: p.metode === "TUNAI" ? "LUNAS" : "MENUNGGU_VERIFIKASI",
    perluDikerjakan: p.perlu_dikerjakan,
    // Tunai tanpa pengerjaan diserahkan di tempat, jadi tidak perlu nomor ambil.
    nomorAmbil: p.metode === "TUNAI" && !p.perlu_dikerjakan ? null : nomorAmbilDari(p.nomor),
  });
}

/**
 * Pelanggan untuk transaksi kasir (TASK-114): `null` = "Pelanggan umum". Pelanggan yang sudah dianonimkan tidak
 * bisa dipilih lagi. Baris dikunci bersama (`FOR SHARE`) agar anonimisasi bersamaan menunggu transaksi selesai, lalu
 * ikut menghapus salinannya.
 */
async function bacaPelangganTransaksi(trx: Transaction<Basisdata>, pelangganId: string | null) {
  if (pelangganId === null) return null;
  const tidakAda = () => buatGalat("TIDAK_DITEMUKAN", "Pelanggan tidak ditemukan atau sudah dihapus. Pilih ulang pelanggan.");
  if (!POLA_UUID.test(pelangganId)) throw tidakAda();
  const p = await trx
    .selectFrom("pelanggan")
    .select(["id", "nama", "whatsapp", "segmen_pos"])
    .where("id", "=", pelangganId)
    .where("dianonimkan_pada", "is", null)
    .forShare()
    .executeTakeFirst();
  if (p === undefined) throw tidakAda();
  return p;
}

/**
 * Status awal pesanan kasir. Tunai: `PRODUKSI` (antre) bila ada yang perlu dikerjakan, selain itu `SELESAI` karena
 * barang diserahkan di tempat. QRIS dan transfer: `MENUNGGU_PELUNASAN` sampai mutasi terverifikasi (N39, N42c).
 */
export function statusAwalPesananKasir(metode: TransaksiKasir["metode"], perluDikerjakan: boolean): string {
  if (metode !== "TUNAI") return "MENUNGGU_PELUNASAN";
  return perluDikerjakan ? "PRODUKSI" : "SELESAI";
}

/** POST /api/v1/kasir/transaksi: kasir pemilik sesi yang dibuka (KSR KELOLA). */
export async function buatTransaksiKasir(
  db: Kysely<Basisdata>,
  pelaku: PelakuKasir,
  isiMentah: unknown,
  opsi: OpsiKasir = {},
): Promise<{ transaksi: TransaksiKasir }> {
  const isi = validasi(skemaPermintaanTransaksiKasir, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: "buatTransaksiKasir", isi }, async () => {
      const sesi = await kunciSesi(trx, isi.sesiId);
      if (sesi === null) throw buatGalat("KASIR_BELUM_DIBUKA");
      if (sesi.kasir_id !== pelaku.id) throw buatGalat("AKSES_DITOLAK", "Sesi kasir ini dibuka orang lain. Buka kasir dengan akun Anda sendiri.");
      if (sesi.status !== "DIBUKA") throw buatGalat("SESI_KASIR_SUDAH_DITUTUP");
      const pelanggan = await bacaPelangganTransaksi(trx, isi.pelangganId ?? null);
      const segmenPos = pelanggan?.segmen_pos ?? "Retail";
      const tarif = segmenPos === "Retail" ? [] : await hargaSegmen(trx);

      const barang = await bacaBarangKasir(trx, sekarang);
      const baris = isi.baris.map((b) => {
        const item = barang.get(b.kodeProduk);
        if (item === undefined) throw buatGalat("TIDAK_DITEMUKAN", `Produk ${b.kodeProduk} tidak dijual di kasir. Muat ulang daftar produk.`);
        const hasil = hitungHarga(item.produk, item.berlaku, { cara: "JUMLAH", idVarian: item.kode, jumlah: b.jumlah });
        if (!hasil.ok) throw buatGalat("VALIDASI_GAGAL", `${item.nama} (${item.varian}): ${hasil.pesan}`);
        const catatan = b.catatan ?? null;
        if (item.wajibCatatan && catatan === null) {
          throw buatGalat("VALIDASI_GAGAL", `Catatan wajib diisi untuk ${item.nama} (${item.varian}) sebelum dibayar.`);
        }
        const khusus = tarifUntuk(tarif, item.kode, segmenPos, b.jumlah);
        const hargaSatuanRp = khusus ?? hasil.hargaSatuanRp;
        const subtotalRp = khusus === null ? hasil.totalRp : hargaSatuanRp * b.jumlah;
        if (!Number.isSafeInteger(subtotalRp)) throw buatGalat("VALIDASI_GAGAL", "Subtotal terlalu besar.");
        if ((khusus !== null || b.hargaKonfirmasiRp !== undefined) && hargaSatuanRp !== b.hargaKonfirmasiRp) {
          throw buatGalat("VALIDASI_GAGAL", "Harga berubah. Muat ulang produk dan pilih ulang pelanggan di aplikasi terbaru.");
        }
        return { item, jumlah: b.jumlah, hargaSatuanRp, subtotalRp, catatan };
      });
      const totalRp = baris.reduce((jumlah, b) => jumlah + b.subtotalRp, 0);
      if (totalRp <= 0) throw buatGalat("VALIDASI_GAGAL", "Total transaksi Rp 0 tidak bisa dicatat sebagai pembayaran.");
      if (isi.diterimaRp !== null && isi.diterimaRp < totalRp) {
        throw buatGalat("VALIDASI_GAGAL", `Uang diterima kurang ${rupiah(totalRp - isi.diterimaRp)}.`);
      }

      // Pesanan berisi produk yang masih dikerjakan masuk antrean (N42a). Tunai langsung antre; QRIS dan transfer
      // menunggu mutasi terverifikasi dulu (N42c), lalu verifikasi memindahkannya ke antre (TASK-037).
      const perluDikerjakan = baris.some((b) => b.item.perluDikerjakan);
      const nomor = await ambilNomorDokumen(trx, "PSN", sekarang);
      const pesanan = await trx
        .insertInto("pesanan")
        .values({
          nomor,
          sumber: "KASIR",
          // Barang non-tunai ditahan sampai mutasi terverifikasi (N39).
          status: statusAwalPesananKasir(isi.metode, perluDikerjakan),
          perlu_dikerjakan: perluDikerjakan,
          pelanggan_id: pelanggan?.id ?? null,
          nama_pelanggan: pelanggan?.nama ?? null,
          whatsapp_pelanggan: pelanggan?.whatsapp ?? null,
          sesi_kasir_id: sesi.id,
          total_rp: totalRp,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
          dibuat_oleh: pelaku.id,
          diubah_oleh: pelaku.id,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await trx
        .insertInto("item_pesanan")
        .values(
          baris.map((b, i) => ({
            pesanan_id: pesanan.id,
            urutan: i + 1,
            produk_id: b.item.produkId,
            varian_produk_id: b.item.varianId,
            kode_varian: b.item.kode,
            nama_produk: b.item.nama,
            nama_varian: b.item.varian,
            satuan: b.item.satuan,
            harga_satuan_rp: b.hargaSatuanRp,
            jumlah: b.jumlah,
            subtotal_rp: b.subtotalRp,
            catatan: b.catatan,
            dibuat_pada: sekarang,
            dibuat_oleh: pelaku.id,
          })),
        )
        .execute();
      await trx
        .insertInto("pembayaran")
        .values({
          pesanan_id: pesanan.id,
          sesi_kasir_id: sesi.id,
          metode: isi.metode,
          nominal_rp: totalRp,
          diterima_rp: isi.diterimaRp,
          kembalian_rp: isi.diterimaRp === null ? null : isi.diterimaRp - totalRp,
          status: "MENUNGGU_VERIFIKASI",
          dicatat_oleh: pelaku.id,
          dicatat_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
        })
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "TRANSAKSI_KASIR_DICATAT",
        jenisObjek: "PESANAN",
        objekId: pesanan.id,
        dataSesudah: {
          nomor,
          sesiId: sesi.id,
          pelangganId: pelanggan?.id ?? null,
          metode: isi.metode,
          totalRp,
          perluDikerjakan,
          // Isi catatan tidak disalin ke audit karena bisa berisi data pribadi (nama di ID card); cukup penandanya.
          segmenPos,
          baris: baris.map((b) => ({ kodeProduk: b.item.kode, jumlah: b.jumlah, hargaSatuanRp: b.hargaSatuanRp, adaCatatan: b.catatan !== null })),
        },
        perangkat: opsi.perangkat ?? null,
      });
      return { id: pesanan.id };
    }),
  );
  return { transaksi: await bacaTransaksi(db, id) };
}

// ---------------------------------------------------------------------------------------------------------------
// Tutup dan verifikasi kasir (KSR-06)

/** POST /api/v1/kasir/sesi/{id}/tutup: kasir pemilik sesi (KSR KELOLA). Hasil tutup tidak bisa diubah lagi. */
export async function tutupKasir(
  db: Kysely<Basisdata>,
  pelaku: PelakuKasir,
  sesiId: string,
  isiMentah: unknown,
  opsi: OpsiKasir = {},
): Promise<{ sesi: SesiKasir }> {
  const isi = validasi(skemaPermintaanTutupKasir, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `tutupKasir ${sesiId}`, isi }, async () => {
      const sesi = await kunciSesi(trx, sesiId);
      if (sesi === null) throw buatGalat("TIDAK_DITEMUKAN", "Sesi kasir tidak ditemukan.");
      if (sesi.kasir_id !== pelaku.id) throw buatGalat("AKSES_DITOLAK", "Tutup kasir dilakukan oleh kasir yang membukanya.");
      if (sesi.status !== "DIBUKA") throw buatGalat("SESI_KASIR_SUDAH_DITUTUP");

      // N21: void yang belum diputuskan tidak bisa lagi disetujui setelah tutup kasir.
      const voidKedaluwarsa = await kedaluwarsakanVoidSesi(trx, sesi.id, sekarang);
      const { tunaiMasukRp } = await ringkasanSesi(trx, sesi.id);
      const seharusnyaRp = angka(sesi.saldo_awal_rp) + tunaiMasukRp;
      const selisihRp = isi.uangFisikRp - seharusnyaRp;
      if (selisihRp !== 0 && isi.alasanSelisih === null) {
        throw buatGalat(
          "VALIDASI_GAGAL",
          `Alasan selisih wajib diisi karena hasil hitung ${selisihRp < 0 ? "kurang" : "lebih"} ${rupiah(Math.abs(selisihRp))}.`,
        );
      }
      await trx
        .updateTable("sesi_kasir")
        .set((eb) => ({
          status: "DITUTUP",
          rincian_pecahan: JSON.stringify(isi.rincianPecahan),
          uang_fisik_rp: isi.uangFisikRp,
          seharusnya_rp: seharusnyaRp,
          selisih_rp: selisihRp,
          alasan_selisih: isi.alasanSelisih,
          ditutup_oleh: pelaku.id,
          ditutup_pada: sekarang,
          diubah_pada: sekarang,
          diubah_oleh: pelaku.id,
          versi: eb("versi", "+", 1),
        }))
        .where("id", "=", sesi.id)
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "KASIR_DITUTUP",
        jenisObjek: "SESI_KASIR",
        objekId: sesi.id,
        dataSesudah: { uangFisikRp: isi.uangFisikRp, seharusnyaRp, selisihRp, voidKedaluwarsa },
        alasan: isi.alasanSelisih,
        perangkat: opsi.perangkat ?? null,
      });
      return { id: sesi.id };
    }),
  );
  return { sesi: await bacaSesiWajib(db, sesiId) };
}

/**
 * POST /api/v1/kasir/sesi/{id}/verifikasi: Owner dan Manager (KSR SETUJUI), bukan kasir atau penutup sesi itu.
 * Pembayaran tunai sesi ikut terverifikasi karena uangnya sudah dihitung dan dicocokkan. Kirim ulang oleh
 * pemverifikasi yang sama dijawab dengan sesi yang sama.
 */
export async function verifikasiTutupKasir(
  db: Kysely<Basisdata>,
  pelaku: PelakuKasir,
  sesiId: string,
  isiMentah: unknown,
  opsi: OpsiKasir = {},
): Promise<{ sesi: SesiKasir }> {
  const isi = validasi(skemaPermintaanVerifikasiTutupKasir, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  await denganTransaksi(db, async (trx) => {
    const sesi = await kunciSesi(trx, sesiId);
    if (sesi === null) throw buatGalat("TIDAK_DITEMUKAN", "Sesi kasir tidak ditemukan.");
    if (sesi.status === "TERVERIFIKASI" && sesi.diverifikasi_oleh === pelaku.id) return;
    if (sesi.status === "TERVERIFIKASI") throw buatGalat("VALIDASI_GAGAL", "Tutup kasir ini sudah diverifikasi.");
    if (sesi.status === "DIBUKA") throw buatGalat("VALIDASI_GAGAL", "Kasir belum ditutup. Verifikasi dilakukan setelah tutup kasir.");
    if (sesi.kasir_id === pelaku.id || sesi.ditutup_oleh === pelaku.id) {
      throw buatGalat("TIDAK_BOLEH_MENYETUJUI_SENDIRI", "Tutup kasir harus diverifikasi orang lain, bukan pencatatnya.");
    }
    await trx
      .updateTable("sesi_kasir")
      .set((eb) => ({
        status: "TERVERIFIKASI",
        diverifikasi_oleh: pelaku.id,
        diverifikasi_pada: sekarang,
        catatan_verifikasi: isi.catatan,
        diubah_pada: sekarang,
        diubah_oleh: pelaku.id,
        versi: eb("versi", "+", 1),
      }))
      .where("id", "=", sesi.id)
      .execute();
    const tunai = await trx
      .updateTable("pembayaran")
      .set((eb) => ({
        status: "TERVERIFIKASI",
        diverifikasi_oleh: pelaku.id,
        diverifikasi_pada: sekarang,
        sumber_verifikasi: "TUTUP_KASIR",
        diubah_pada: sekarang,
        versi: eb("versi", "+", 1),
      }))
      .where("sesi_kasir_id", "=", sesi.id)
      .where("metode", "=", "TUNAI")
      .where("status", "=", "MENUNGGU_VERIFIKASI")
      .returning("id")
      .execute();
    // Tunai pelunasan pesanan proyek (TASK-118) ikut menutup invoice dan memperbarui saldo pelanggan.
    await samakanSesudahVerifikasi(
      trx,
      tunai.map((t) => t.id),
      pelaku.id,
      sekarang,
    );
    await catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "KASIR_DIVERIFIKASI",
      jenisObjek: "SESI_KASIR",
      objekId: sesi.id,
      dataSesudah: { pembayaranTunaiTerverifikasi: tunai.length },
      alasan: isi.catatan,
      perangkat: opsi.perangkat ?? null,
    });
  });
  return { sesi: await bacaSesiWajib(db, sesiId) };
}

// ---------------------------------------------------------------------------------------------------------------
// Indikator (KSR-05)

/**
 * GET /api/v1/kasir/indikator. `siapDiambil` dari pesanan `SIAP_DISERAHKAN`. Jatuh tempo dihitung dari invoice
 * (TASK-035), sehingga sampai modul itu ada nilainya 0.
 */
export async function indikatorKasir(db: Kysely<Basisdata>): Promise<{ indikator: IndikatorKasir }> {
  const jumlah = await db
    .selectFrom("pesanan")
    .select((eb) => eb.fn.countAll<string>().as("n"))
    .where("status", "=", "SIAP_DISERAHKAN")
    .executeTakeFirstOrThrow();
  const siap = await db
    .selectFrom("pesanan as p")
    .leftJoin("pelanggan as c", "c.id", "p.pelanggan_id")
    .select(["p.id", "p.nomor", "c.nama as pelanggan"])
    .where("p.status", "=", "SIAP_DISERAHKAN")
    .orderBy("p.diubah_pada")
    .limit(BATAS_PESANAN_SIAP)
    .execute();
  const item =
    siap.length === 0
      ? []
      : await db
          .selectFrom("item_pesanan")
          .select(["pesanan_id", "nama_produk", "jumlah", "satuan"])
          .where(
            "pesanan_id",
            "in",
            siap.map((s) => s.id),
          )
          .orderBy("urutan")
          .execute();
  return {
    indikator: {
      siapDiambil: angka(jumlah.n),
      jatuhTempoHariIni: 0,
      pesananSiap: siap.map((s) => {
        const milik = item.filter((i) => i.pesanan_id === s.id);
        const pertama = milik.at(0);
        const ringkas = pertama === undefined ? "Pesanan" : `${pertama.nama_produk} ${String(pertama.jumlah)} ${pertama.satuan}`;
        return {
          nomor: s.nomor,
          pelanggan: s.pelanggan ?? PELANGGAN_UMUM,
          ringkasan: milik.length > 1 ? `${ringkas} +${String(milik.length - 1)} lainnya` : ringkas,
        };
      }),
    },
  };
}
