import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import type { BatasUnggah, BerkasPesanan, TautanUnggah, UnggahPelanggan } from "@/kontrak/berkas/kontrak";
import { punyaHak } from "@/modul/akses/izin";
import type { SesiAktif } from "@/modul/akses/sesi";
import { catatAudit } from "@/modul/audit/layanan";
import {
  bacaBatasUnggah,
  bacaIsiTerbatas,
  catatBerkas,
  daftarBerkasPesanan,
  hapusIsiYatim,
  keKontrak,
  namaDariKepala,
  periksaIsiBerkas,
  tulisIsi,
} from "@/modul/berkas/layanan";
import { POLA_UUID } from "@/modul/penjualan/penawaran/baca";
import { PembatasLaju } from "@/modul/status-pesanan/status-publik";
import { buatGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { alamatTautan, bacaKunciTautan, buatKodeTautan, dekripsiKode, enkripsiKode, hashKode, kodeValid } from "./kode";
import type { KlienPelanggan } from "./penawaran";

/**
 * Tautan unggah file asli pelanggan (TASK-050; F-050; DSN-01; TTS-06; keputusan N69).
 *
 * - Kode acak sama dengan tautan penawaran (hash SHA-256 di basis data, salinan terenkripsi bila kunci diatur).
 *   Kode salah atau dicabut selalu `TIDAK_DITEMUKAN` dan dihitung per IP; setelah batasnya semua permintaan dari IP
 *   itu ditolak sementara, termasuk kode yang benar.
 * - Unggahan ditutup saat pesanan `SELESAI` atau `DIBATALKAN`, atau saat jumlah berkas pesanan mencapai batas
 *   pengaturan. Jumlah dihitung ulang di dalam transaksi yang mengunci baris pesanan agar unggahan bersamaan tidak
 *   melewati batas.
 * - Pelanggan hanya melihat nomor dan judul pesanan, namanya, batas, dan berkas yang sudah diterima: tanpa uang.
 */

type Db = Kysely<Basisdata>;
type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;

const BATAS_GAGAL = 10;
const JENDELA_MS = 15 * 60_000;
const PESAN_TIDAK_DITEMUKAN = "Tautan unggah tidak ditemukan atau sudah diganti. Minta tautan baru lewat WhatsApp DAD.";
const STATUS_TUTUP = new Set(["SELESAI", "DIBATALKAN"]);

function pembatasBawaan(): PembatasLaju {
  const wadah = globalThis as unknown as { "dad:pembatas-tautan-unggah"?: PembatasLaju };
  wadah["dad:pembatas-tautan-unggah"] ??= new PembatasLaju(BATAS_GAGAL, JENDELA_MS);
  return wadah["dad:pembatas-tautan-unggah"];
}

async function cariTautan(db: DbAtauTrx, kode: string, klien: KlienPelanggan): Promise<{ tautanId: string; pesananId: string }> {
  const pembatas = klien.pembatas ?? pembatasBawaan();
  if (!pembatas.boleh(klien.ip)) throw buatGalat("TERLALU_BANYAK_PERMINTAAN");
  const t = kodeValid(kode)
    ? await db
        .selectFrom("tautan_pelanggan")
        .select(["id", "pesanan_id"])
        .where("kode_hash", "=", hashKode(kode))
        .where("jenis", "=", "UNGGAH_BERKAS")
        .where("dicabut_pada", "is", null)
        .executeTakeFirst()
    : undefined;
  if (t === undefined || t.pesanan_id === null) {
    pembatas.catatGagal(klien.ip);
    throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  }
  return { tautanId: t.id, pesananId: t.pesanan_id };
}

async function bacaPesanan(db: DbAtauTrx, pesananId: string, kunci = false) {
  if (!POLA_UUID.test(pesananId)) return undefined;
  let q = db.selectFrom("pesanan").select(["id", "nomor", "judul", "nama_pelanggan", "status"]).where("id", "=", pesananId);
  if (kunci) q = q.forUpdate();
  return q.executeTakeFirst();
}

/** Alasan unggahan ditutup untuk pelanggan, atau `null` bila masih boleh. */
export function alasanUnggahDitutup(status: string, jumlah: number, batas: BatasUnggah): string | null {
  if (status === "SELESAI") return "Pesanan ini sudah selesai, jadi tautan tidak menerima file lagi.";
  if (status === "DIBATALKAN") return "Pesanan ini sudah dibatalkan, jadi tautan tidak menerima file lagi.";
  if (jumlah >= batas.jumlahMaksimal) {
    return `Sudah ${String(batas.jumlahMaksimal)} file diterima, batas untuk satu pesanan. Hubungi DAD lewat WhatsApp bila masih ada file yang perlu dikirim.`;
  }
  return null;
}

async function susun(db: DbAtauTrx, pesananId: string, batas: BatasUnggah, sekarang: Date): Promise<UnggahPelanggan> {
  const [p, berkas] = await Promise.all([bacaPesanan(db, pesananId), daftarBerkasPesanan(db, pesananId)]);
  if (p === undefined) throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  const alasan = alasanUnggahDitutup(p.status, berkas.length, batas);
  return {
    pesanan: { nomor: p.nomor, judul: p.judul },
    namaPelanggan: p.nama_pelanggan,
    batas,
    berkas: berkas.map((b) => keKontrak(b, "bertanda", sekarang)),
    bolehUnggah: alasan === null,
    alasanTidakBoleh: alasan,
  };
}

/** GET /api/v1/tautan/{kode}/unggah dan halaman `/u/{kode}`. */
export async function bacaUnggahPelanggan(db: Db, kode: string, klien: KlienPelanggan): Promise<{ unggah: UnggahPelanggan }> {
  const sekarang = klien.sekarang ?? new Date();
  const { pesananId } = await cariTautan(db, kode, klien);
  return { unggah: await susun(db, pesananId, await bacaBatasUnggah(db), sekarang) };
}

/** POST /api/v1/tautan/{kode}/unggah: satu berkas biner per permintaan. */
export async function unggahBerkasPelanggan(
  db: Db,
  kode: string,
  permintaan: Request,
  klien: KlienPelanggan,
): Promise<{ unggah: UnggahPelanggan }> {
  const sekarang = klien.sekarang ?? new Date();
  const { tautanId, pesananId } = await cariTautan(db, kode, klien);
  const batas = await bacaBatasUnggah(db);
  const awal = await susun(db, pesananId, batas, sekarang);
  if (!awal.bolehUnggah) throw buatGalat("UNGGAHAN_DITUTUP", awal.alasanTidakBoleh ?? undefined);

  const nama = namaDariKepala(permintaan.headers);
  const isi = await bacaIsiTerbatas(permintaan, nama, batas.ukuranMaksimalByte);
  const tipe = periksaIsiBerkas(nama, isi, batas);
  const tertulis = await tulisIsi(isi, sekarang);
  try {
    await denganTransaksi(db, async (trx) => {
      const p = await bacaPesanan(trx, pesananId, true);
      if (p === undefined) throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
      const jumlah = (await daftarBerkasPesanan(trx, pesananId)).length;
      const alasan = alasanUnggahDitutup(p.status, jumlah, batas);
      if (alasan !== null) throw buatGalat("UNGGAHAN_DITUTUP", alasan);
      const baris = await catatBerkas(
        trx,
        { jenis: "FILE_PELANGGAN", pesananId, nama, tipe, isi, sekarang, pengunggah: { tautanId, ip: klien.ip, perangkat: klien.perangkat } },
        tertulis,
      );
      await catatAudit(trx, {
        pelakuId: null,
        tindakan: "BERKAS_DIUNGGAH_PELANGGAN",
        jenisObjek: "PESANAN",
        objekId: pesananId,
        dataSesudah: { berkasId: baris.id, nama, tipe, ukuranByte: isi.byteLength, tautanId, alamatIp: klien.ip },
        perangkat: klien.perangkat,
      });
    });
  } catch (e) {
    await hapusIsiYatim(tertulis.kunci);
    throw e;
  }
  return { unggah: await susun(db, pesananId, batas, sekarang) };
}

async function tautanAktif(db: DbAtauTrx, pesananId: string): Promise<TautanUnggah | null> {
  const t = await db
    .selectFrom("tautan_pelanggan")
    .select(["kode_terenkripsi", "dibuat_pada"])
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "UNGGAH_BERKAS")
    .where("dicabut_pada", "is", null)
    .executeTakeFirst();
  if (t === undefined) return null;
  const kunci = bacaKunciTautan();
  const kode = kunci === null || t.kode_terenkripsi === null ? null : dekripsiKode(kunci, t.kode_terenkripsi);
  return { url: kode === null ? null : alamatTautan(kode, "u"), dibuatPada: waktuWib(t.dibuat_pada) };
}

/** GET /api/v1/pesanan/{id}/berkas (staf dengan hak lihat desain). */
export async function berkasPesananStaf(db: Db, sesi: SesiAktif, pesananId: string): Promise<BerkasPesanan> {
  const p = await bacaPesanan(db, pesananId);
  if (p === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
  const [berkas, tautan, batas, bolehKelola] = await Promise.all([
    daftarBerkasPesanan(db, pesananId),
    tautanAktif(db, pesananId),
    bacaBatasUnggah(db),
    punyaHak(db, sesi.respons.pengguna.peran, "PSN", "KELOLA"),
  ]);
  return {
    berkas: berkas.map((b) => keKontrak(b, "staf")),
    tautanUnggah: tautan,
    batas,
    bolehBuatTautan: bolehKelola && !STATUS_TUTUP.has(p.status),
  };
}

/** POST /api/v1/pesanan/{id}/tautan-unggah: buat tautan baru dan cabut tautan lama pesanan ini. */
export async function buatTautanUnggahStaf(
  db: Db,
  sesi: SesiAktif,
  pesananId: string,
  sekarang: Date = new Date(),
): Promise<{ tautanUnggah: TautanUnggah }> {
  const pelaku = sesi.penggunaId;
  return denganTransaksi(db, async (trx) => {
    const p = await bacaPesanan(trx, pesananId, true);
    if (p === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
    if (STATUS_TUTUP.has(p.status)) {
      throw buatGalat("UNGGAHAN_DITUTUP", "Pesanan ini sudah selesai atau batal, jadi tautan unggah tidak bisa dibuat.");
    }
    const lama = await trx
      .updateTable("tautan_pelanggan")
      .set({ dicabut_pada: sekarang, dicabut_oleh: pelaku, alasan_cabut: "Diganti tautan unggah baru.", diubah_pada: sekarang, diubah_oleh: pelaku })
      .where("pesanan_id", "=", pesananId)
      .where("jenis", "=", "UNGGAH_BERKAS")
      .where("dicabut_pada", "is", null)
      .returning("id")
      .execute();
    const kode = buatKodeTautan();
    const kunci = bacaKunciTautan();
    const baru = await trx
      .insertInto("tautan_pelanggan")
      .values({
        jenis: "UNGGAH_BERKAS",
        pesanan_id: pesananId,
        kode_hash: hashKode(kode),
        kode_terenkripsi: kunci === null ? null : enkripsiKode(kunci, kode),
        dibuat_pada: sekarang,
        diubah_pada: sekarang,
        dibuat_oleh: pelaku,
        diubah_oleh: pelaku,
      })
      .returning(["id", "dibuat_pada"])
      .executeTakeFirstOrThrow();
    await catatAudit(trx, {
      pelakuId: pelaku,
      tindakan: "TAUTAN_UNGGAH_DIBUAT",
      jenisObjek: "PESANAN",
      objekId: pesananId,
      dataSebelum: lama.length === 0 ? null : { tautanDicabut: lama.map((t) => t.id) },
      dataSesudah: { tautanId: baru.id },
    });
    return { tautanUnggah: { url: alamatTautan(kode, "u"), dibuatPada: waktuWib(baru.dibuat_pada) } };
  });
}
