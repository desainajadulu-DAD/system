import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata, StatusSpkDb, StatusTahapSpkDb } from "@/db/skema";
import {
  tabUntukSpk,
  type DetailSpk,
  type KueriAntreanSpk,
  type RingkasSpk,
  type ResponsAntreanSpk,
  type StatusSpk,
  type TabAntreanSpk,
} from "@/kontrak/spk/kontrak";
import { bacaHak, POLA_UUID, type PelakuPesanan } from "@/modul/pesanan/baca";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { bacaKursor, buatKursor, jalurUntukPeran, spkTerlambat, susunTindakanSpk, tabUntukPeran, type JalurSpk } from "./aturan";

/**
 * Baca SPK untuk pelaksana produksi (TASK-052; kontrak `spk`; SPK-02, SPK-03; keputusan N64 dan N70).
 *
 * - Tidak ada data uang di sini: pelaksana tidak melihat harga atau pembayaran (PRD bagian 2).
 * - Jalur yang terlihat mengikuti peran: Desainer hanya Jalur Cetak, Kepala produksi dan Produksi hanya Jalur Proyek.
 * - SPK dari pekerjaan yang sudah dibatalkan keluar dari antrean dan hanya bisa dilihat.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const UKURAN_HALAMAN = 30;

export const spkTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "SPK tidak ditemukan.");

interface BarisSpk {
  id: string;
  nomor: string;
  pesanan_id: string;
  pekerjaan_id: string;
  jalur: JalurSpk;
  status: StatusSpkDb;
  tenggat: string | null;
  diubah_pada: Date;
  versi: number;
  nomor_pesanan: string;
  judul: string | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  status_pekerjaan: string;
}

function dasarSpk(db: Db) {
  return db
    .selectFrom("spk as s")
    .innerJoin("pesanan as p", "p.id", "s.pesanan_id")
    .innerJoin("pekerjaan as k", "k.id", "s.pekerjaan_id")
    .select([
      "s.id",
      "s.nomor",
      "s.pesanan_id",
      "s.pekerjaan_id",
      "s.jalur",
      "s.status",
      sql<string | null>`to_char(s.tenggat, 'YYYY-MM-DD')`.as("tenggat"),
      "s.diubah_pada",
      "s.versi",
      "p.nomor as nomor_pesanan",
      "p.judul",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      "k.status as status_pekerjaan",
    ]);
}

interface Pelengkap {
  tahap: Map<string, { id: string; urutan: number; nama: string; status: StatusTahapSpkDb; mulai_pada: Date | null; selesai_pada: Date | null; oleh: string | null; nama_oleh: string | null }[]>;
  pj: Map<string, { id: string; nama: string }[]>;
  jumlahFoto: Map<string, number>;
}

async function bacaPelengkap(db: Db, id: readonly string[]): Promise<Pelengkap> {
  const hasil: Pelengkap = { tahap: new Map(), pj: new Map(), jumlahFoto: new Map() };
  if (id.length === 0) return hasil;
  const tahap = await db
    .selectFrom("tahap_spk as t")
    .leftJoin("pengguna as g", "g.id", "t.oleh")
    .select(["t.id", "t.spk_id", "t.urutan", "t.nama", "t.status", "t.mulai_pada", "t.selesai_pada", "t.oleh", "g.nama as nama_oleh"])
    .where("t.spk_id", "in", id)
    .orderBy("t.spk_id")
    .orderBy("t.urutan")
    .execute();
  for (const t of tahap) hasil.tahap.set(t.spk_id, [...(hasil.tahap.get(t.spk_id) ?? []), t]);
  const pj = await db
    .selectFrom("penanggung_jawab_spk as j")
    .innerJoin("pengguna as g", "g.id", "j.pengguna_id")
    .select(["j.spk_id", "g.id", "g.nama"])
    .where("j.spk_id", "in", id)
    .orderBy("j.spk_id")
    .orderBy("j.urutan")
    .execute();
  for (const j of pj) hasil.pj.set(j.spk_id, [...(hasil.pj.get(j.spk_id) ?? []), { id: j.id, nama: j.nama }]);
  const foto = await db
    .selectFrom("foto_progres")
    .select(["spk_id", (eb) => eb.fn.countAll<string>().as("jumlah")])
    .where("spk_id", "in", id)
    .groupBy("spk_id")
    .execute();
  for (const f of foto) hasil.jumlahFoto.set(f.spk_id, Number(f.jumlah));
  return hasil;
}

function keRingkas(s: BarisSpk, l: Pelengkap, hariIni: string): RingkasSpk {
  const tahap = l.tahap.get(s.id) ?? [];
  const selesai = tahap.filter((t) => t.status === "SELESAI").length;
  const aktif = tahap.find((t) => t.status !== "SELESAI") ?? null;
  return {
    id: s.id,
    demo: false,
    nomor: s.nomor,
    pesanan: {
      id: s.pesanan_id,
      nomor: s.nomor_pesanan,
      judul: (s.judul ?? s.nomor_pesanan).slice(0, 200),
      pelanggan: { id: s.pelanggan_id ?? "umum", nama: s.nama_pelanggan ?? "Pelanggan umum" },
    },
    jalur: s.jalur,
    status: s.status,
    tahapSelesai: selesai,
    tahapTotal: tahap.length,
    tahapAktif: aktif === null ? null : { urutan: aktif.urutan, nama: aktif.nama },
    penanggungJawab: l.pj.get(s.id) ?? [],
    tenggat: s.tenggat,
    terlambat: spkTerlambat(s.tenggat, s.status, hariIni),
    jumlahFoto: l.jumlahFoto.get(s.id) ?? 0,
    diubahPada: waktuWib(s.diubah_pada),
  };
}

/** Saringan tab: Cetak dan Proyek berisi SPK yang belum selesai dan tidak tertahan; Tertahan untuk jalur terlihat. */
function syaratTab(tab: TabAntreanSpk, jalurTerlihat: readonly JalurSpk[]) {
  if (tab === "TERTAHAN") return { jalur: jalurTerlihat, status: ["TERTAHAN"] as StatusSpk[] };
  return { jalur: [tab], status: ["SIAP_DIKERJAKAN", "DIKERJAKAN"] as StatusSpk[] };
}

export async function antreanSpk(db: Db, pelaku: PelakuPesanan, kueri: KueriAntreanSpk, sekarang = new Date()): Promise<ResponsAntreanSpk> {
  const tabTersedia = tabUntukPeran(pelaku.peran);
  const tab = kueri.tab ?? tabTersedia[0];
  if (!tabTersedia.includes(tab)) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh membuka tab antrean ini.");
  const posisi = bacaKursor(kueri.kursor);
  if (posisi === null) throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak dikenal.");
  const jalurTerlihat = jalurUntukPeran(pelaku.peran);

  const saring = (tabIni: TabAntreanSpk) => {
    const { jalur, status } = syaratTab(tabIni, jalurTerlihat);
    let q = dasarSpk(db).where("s.jalur", "in", jalur).where("s.status", "in", status).where("k.status", "<>", "DIBATALKAN");
    if (kueri.pelaksana === "SAYA") {
      q = q.where((eb) =>
        eb.exists(eb.selectFrom("penanggung_jawab_spk as j").select("j.spk_id").whereRef("j.spk_id", "=", "s.id").where("j.pengguna_id", "=", pelaku.id)),
      );
    }
    return q;
  };

  const baris: BarisSpk[] = await saring(tab)
    .orderBy(sql`s.tenggat ASC NULLS LAST`)
    .orderBy("s.nomor")
    .offset(posisi)
    .limit(UKURAN_HALAMAN + 1)
    .execute();
  const ada = baris.length > UKURAN_HALAMAN;
  const halaman = baris.slice(0, UKURAN_HALAMAN);
  const pelengkap = await bacaPelengkap(db, halaman.map((s) => s.id));
  const hariIni = tanggalWib(sekarang);

  const jumlahPerTab: Partial<Record<TabAntreanSpk, number>> = {};
  for (const t of tabTersedia) {
    const { jumlah } = await db
      .selectFrom(saring(t).as("x"))
      .select((eb) => eb.fn.countAll<string>().as("jumlah"))
      .executeTakeFirstOrThrow();
    jumlahPerTab[t] = Number(jumlah);
  }
  return {
    tab,
    tabTersedia,
    spk: halaman.map((s) => keRingkas(s, pelengkap, hariIni)),
    kursorBerikutnya: ada ? buatKursor(posisi + UKURAN_HALAMAN) : null,
    jumlahPerTab,
  };
}

/** Baca satu baris SPK yang terlihat peran pelaku; `null` bila id tidak sah atau tidak ada. */
export async function bacaBarisSpk(db: Db, id: string, kunci = false): Promise<BarisSpk | null> {
  if (!POLA_UUID.test(id)) return null;
  let q = dasarSpk(db).where("s.id", "=", id);
  if (kunci) q = q.forUpdate("s");
  return ((await q.executeTakeFirst())) ?? null;
}

export function pastikanTerlihat(s: BarisSpk | null, peran: string): BarisSpk {
  if (s === null) throw spkTidakDitemukan();
  if (!jalurUntukPeran(peran).includes(s.jalur)) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh membuka SPK jalur ini.");
  return s;
}

export const urlBerkasSpk = (spkId: string, berkasId: string): string => `/api/v1/spk/${spkId}/berkas/${berkasId}`;
export const urlFotoSpk = (spkId: string, fotoId: string): string => `/api/v1/spk/${spkId}/foto/${fotoId}`;

export async function detailSpk(db: Db, pelaku: PelakuPesanan, id: string, sekarang = new Date()): Promise<{ spk: DetailSpk }> {
  const s = pastikanTerlihat(await bacaBarisSpk(db, id), pelaku.peran);
  const lengkap = await db
    .selectFrom("spk as s")
    .innerJoin("pengguna as g", "g.id", "s.dibuat_oleh")
    .select(["s.dibuat_pada", "s.dibuat_oleh", "g.nama as nama_penerbit", "s.spesifikasi", "s.catatan", "s.lokasi"])
    .where("s.id", "=", s.id)
    .executeTakeFirstOrThrow();
  const pelengkap = await bacaPelengkap(db, [s.id]);
  const ringkas = keRingkas(s, pelengkap, tanggalWib(sekarang));
  const tahap = pelengkap.tahap.get(s.id) ?? [];

  const log = await db
    .selectFrom("log_produksi as l")
    .innerJoin("pengguna as g", "g.id", "l.oleh")
    .select(["l.id", "l.jenis", "l.catatan", "l.merujuk_id", "l.oleh", "g.nama", "l.pada"])
    .where("l.spk_id", "=", s.id)
    .where("l.jenis", "in", ["KENDALA", "KLARIFIKASI", "JAWABAN"])
    .orderBy("l.pada", "desc")
    .orderBy("l.id", "desc")
    .execute();
  const jawaban = new Map(log.filter((l) => l.jenis === "JAWABAN").map((l) => [l.merujuk_id, l]));
  const foto = await db
    .selectFrom("foto_progres as f")
    .innerJoin("berkas as b", "b.id", "f.berkas_id")
    .innerJoin("pengguna as g", "g.id", "f.dibuat_oleh")
    .select(["f.id", "b.tipe", "b.ukuran_byte", "f.tahap_id", "f.dibuat_oleh", "g.nama", "f.dibuat_pada"])
    .where("f.spk_id", "=", s.id)
    .orderBy("f.dibuat_pada", "desc")
    .orderBy("f.id", "desc")
    .execute();
  const fileFinal = await db
    .selectFrom("berkas")
    .select(["id", "nama_asli", "tipe", "ukuran_byte"])
    .where("pesanan_id", "=", s.pesanan_id)
    .where("jenis", "=", "FILE_PELANGGAN")
    .orderBy("dibuat_pada")
    .orderBy("id")
    .execute();
  const hak = await bacaHak(db, pelaku.peran);
  const aktif = tahap.find((t) => t.status !== "SELESAI");

  return {
    spk: {
      ...ringkas,
      versiData: s.versi,
      terbitPada: waktuWib(lengkap.dibuat_pada),
      diterbitkanOleh: { id: lengkap.dibuat_oleh, nama: lengkap.nama_penerbit },
      spesifikasi: lengkap.spesifikasi,
      catatan: lengkap.catatan,
      fileFinal: fileFinal.map((b) => ({ id: b.id, nama: b.nama_asli, tipe: b.tipe, ukuranByte: Number(b.ukuran_byte), url: urlBerkasSpk(s.id, b.id) })),
      lokasi: lengkap.lokasi,
      tahap: tahap.map((t) => ({
        id: t.id,
        urutan: t.urutan,
        nama: t.nama,
        status: t.status,
        mulaiPada: t.mulai_pada === null ? null : waktuWib(t.mulai_pada),
        selesaiPada: t.selesai_pada === null ? null : waktuWib(t.selesai_pada),
        oleh: t.oleh === null ? null : { id: t.oleh, nama: t.nama_oleh ?? "Pengguna" },
      })),
      kendala: log
        .filter((l) => l.jenis === "KENDALA")
        .map((l) => ({ id: l.id, catatan: l.catatan ?? "", oleh: { id: l.oleh, nama: l.nama }, pada: waktuWib(l.pada) })),
      foto: foto.map((f) => ({
        id: f.id,
        tipe: f.tipe as "image/jpeg" | "image/png" | "image/webp",
        ukuranByte: Number(f.ukuran_byte),
        url: urlFotoSpk(s.id, f.id),
        tahapId: f.tahap_id,
        oleh: { id: f.dibuat_oleh, nama: f.nama },
        pada: waktuWib(f.dibuat_pada),
      })),
      klarifikasi: log
        .filter((l) => l.jenis === "KLARIFIKASI")
        .map((l) => {
          const j = jawaban.get(l.id);
          return {
            id: l.id,
            alasan: l.catatan ?? "",
            dimintaOleh: { id: l.oleh, nama: l.nama },
            dimintaPada: waktuWib(l.pada),
            jawaban: j?.catatan ?? null,
            dijawabOleh: j === undefined ? null : { id: j.oleh, nama: j.nama },
            dijawabPada: j === undefined ? null : waktuWib(j.pada),
          };
        }),
      tindakan: susunTindakanSpk({
        status: s.status,
        statusTahapAktif: aktif === undefined ? null : aktif.status === "BELUM" ? "BELUM" : "DIKERJAKAN",
        kelola: hak.modulKelola.has("SPK"),
        peran: pelaku.peran,
        bekukan: s.status_pekerjaan !== "PRODUKSI",
      }),
    },
  };
}

export { tabUntukSpk };
