import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata, LokasiSpk, StatusSerahTerimaDb } from "@/db/skema";
import {
  caraUntukJalur,
  skemaKueriAntreanSerahTerima,
  type DetailSerahTerima,
  type ResponsAntreanSerahTerima,
  type RingkasSerahTerima,
} from "@/kontrak/serah-terima/kontrak";
import { bacaHak, danaPesanan, POLA_UUID, SYARAT_ITEM_BERLAKU, type PelakuPesanan } from "@/modul/pesanan/baca";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import {
  bacaKursorSerahTerima,
  buatKursorSerahTerima,
  jalurSerahTerimaUntukPeran,
  susunTindakanSerahTerima,
  type JalurSerahTerima,
} from "./aturan";

/**
 * Antrean dan rincian serah terima (TASK-054; kontrak `serah-terima`; SRT-01 sampai SRT-05; keputusan N66 dan N74).
 * Tanpa nominal uang: pembayaran hanya `lunas` dan `tempoDisetujui`.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const UKURAN_HALAMAN = 30;

export const serahTerimaTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Serah terima tidak ditemukan.");
export const urlFotoSerahTerima = (id: string, fotoId: string): string => `/api/v1/serah-terima/${id}/foto/${fotoId}`;
export const urlTandaTangan = (id: string, penyerahanId: string): string => `/api/v1/serah-terima/${id}/tanda-tangan/${penyerahanId}`;

export interface BarisSerahTerima {
  id: string;
  pesanan_id: string;
  pekerjaan_id: string;
  spk_id: string;
  jalur: JalurSerahTerima;
  status: StatusSerahTerimaDb;
  penanggung_jawab_id: string;
  nama_pj: string;
  jadwal_instalasi: Date | null;
  diubah_pada: Date;
  versi: number;
  nomor_pesanan: string;
  judul: string | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  total_rp: string;
  dp_syarat_rp: string | null;
  status_pekerjaan: string;
  tenggat: string | null;
  lokasi: LokasiSpk | null;
}

function dasar(db: Db) {
  return db
    .selectFrom("serah_terima as st")
    .innerJoin("pesanan as p", "p.id", "st.pesanan_id")
    .innerJoin("pekerjaan as k", "k.id", "st.pekerjaan_id")
    .innerJoin("spk as s", "s.id", "st.spk_id")
    .innerJoin("pengguna as g", "g.id", "st.penanggung_jawab_id")
    .select([
      "st.id",
      "st.pesanan_id",
      "st.pekerjaan_id",
      "st.spk_id",
      "st.jalur",
      "st.status",
      "st.penanggung_jawab_id",
      "g.nama as nama_pj",
      "st.jadwal_instalasi",
      "st.diubah_pada",
      "st.versi",
      "p.nomor as nomor_pesanan",
      "p.judul",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      "p.total_rp",
      "p.dp_syarat_rp",
      "k.status as status_pekerjaan",
      sql<string | null>`to_char(s.tenggat, 'YYYY-MM-DD')`.as("tenggat"),
      "s.lokasi",
    ]);
}

function keRingkas(st: BarisSerahTerima, terkunci: boolean): RingkasSerahTerima {
  return {
    id: st.id,
    demo: false,
    pesanan: {
      id: st.pesanan_id,
      nomor: st.nomor_pesanan,
      judul: (st.judul ?? st.nomor_pesanan).slice(0, 200),
      pelanggan: { id: st.pelanggan_id ?? "umum", nama: st.nama_pelanggan ?? "Pelanggan umum" },
    },
    jalur: st.jalur,
    status: st.status,
    terkunci,
    jadwalInstalasi: st.jalur === "PROYEK" && st.jadwal_instalasi !== null ? waktuWib(st.jadwal_instalasi) : null,
    penanggungJawab: { id: st.penanggung_jawab_id, nama: st.nama_pj },
    tenggat: st.tenggat,
    diubahPada: waktuWib(st.diubah_pada),
  };
}

/**
 * Status lunas pesanan (SRT-01): saldo nol dari pembayaran terverifikasi. Tempo yang disetujui Owner belum punya
 * mekanisme (menunggu G5), jadi selalu `false` dan pesanan yang belum lunas tetap terkunci (N74).
 */
export async function statusBayar(db: Db, st: Pick<BarisSerahTerima, "pesanan_id" | "total_rp" | "dp_syarat_rp">): Promise<{ lunas: boolean; tempoDisetujui: boolean }> {
  const dana = await danaPesanan(db, st.pesanan_id, Number(st.total_rp), Number(st.dp_syarat_rp ?? 0));
  return { lunas: dana.sisaRp === 0, tempoDisetujui: false };
}

export async function antreanSerahTerima(db: Db, pelaku: PelakuPesanan, kueriMentah: unknown): Promise<ResponsAntreanSerahTerima> {
  const kueri = validasi(skemaKueriAntreanSerahTerima, kueriMentah);
  const posisi = bacaKursorSerahTerima(kueri.kursor);
  if (posisi === null) throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak dikenal.");
  const baris = (await dasar(db)
    .where("st.jalur", "in", jalurSerahTerimaUntukPeran(pelaku.peran))
    .where("st.status", "<>", "SELESAI")
    .where("k.status", "<>", "DIBATALKAN")
    // Jadwal instalasi dan tenggat terdekat lebih dulu.
    .orderBy(sql`coalesce((st.jadwal_instalasi AT TIME ZONE 'Asia/Jakarta')::date, s.tenggat) ASC NULLS LAST`)
    .orderBy("p.nomor")
    .orderBy("st.jalur")
    .execute()) as BarisSerahTerima[];
  const halaman = baris.slice(posisi, posisi + UKURAN_HALAMAN);
  const ringkas = await Promise.all(halaman.map(async (st) => keRingkas(st, !(await statusBayar(db, st)).lunas)));
  return { serahTerima: ringkas, kursorBerikutnya: baris.length > posisi + UKURAN_HALAMAN ? buatKursorSerahTerima(posisi + UKURAN_HALAMAN) : null };
}

/** Baca satu baris; `null` bila id tidak sah atau tidak ada. */
export async function bacaBarisSerahTerima(db: Db, id: string, kunci = false): Promise<BarisSerahTerima | null> {
  if (!POLA_UUID.test(id)) return null;
  let q = dasar(db).where("st.id", "=", id);
  if (kunci) q = q.forUpdate("st");
  return (await q.executeTakeFirst()) ?? null;
}

export function pastikanTerlihat(st: BarisSerahTerima | null, peran: string): BarisSerahTerima {
  if (st === null) throw serahTerimaTidakDitemukan();
  if (!jalurSerahTerimaUntukPeran(peran).includes(st.jalur)) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh membuka serah terima jalur ini.");
  return st;
}

/** Item berlaku pekerjaan ini beserta jumlah yang sudah diserahkan. */
export async function itemSerahTerima(db: Db, st: Pick<BarisSerahTerima, "pekerjaan_id">): Promise<DetailSerahTerima["item"]> {
  const baris = await db
    .selectFrom("item_pesanan as i")
    .select([
      "i.id",
      "i.nama_produk",
      "i.nama_varian",
      "i.satuan",
      "i.jumlah",
      sql<number>`(SELECT coalesce(sum(x.jumlah), 0)::int FROM item_serah_terima x WHERE x.item_pesanan_id = i.id)`.as("diserahkan"),
    ])
    .where("i.pekerjaan_id", "=", st.pekerjaan_id)
    .where(SYARAT_ITEM_BERLAKU)
    .orderBy("i.urutan")
    .execute();
  return baris.map((i) => {
    const nama = i.nama_varian === null || i.nama_varian === "" ? i.nama_produk : `${i.nama_produk} (${i.nama_varian})`;
    return { id: i.id, nama: nama.slice(0, 200), satuan: i.satuan.slice(0, 30), jumlahPesanan: i.jumlah, jumlahDiserahkan: i.diserahkan };
  });
}

export async function detailSerahTerima(db: Db, pelaku: PelakuPesanan, id: string): Promise<{ serahTerima: DetailSerahTerima }> {
  const st = pastikanTerlihat(await bacaBarisSerahTerima(db, id), pelaku.peran);
  const [hak, bayar, item, foto, penyerahan, jumlah] = await Promise.all([
    bacaHak(db, pelaku.peran),
    statusBayar(db, st),
    itemSerahTerima(db, st),
    db
      .selectFrom("foto_serah_terima as f")
      .innerJoin("berkas as b", "b.id", "f.berkas_id")
      .innerJoin("pengguna as g", "g.id", "f.oleh")
      .select(["f.id", "f.jenis", "b.tipe", "b.ukuran_byte", "f.penyerahan_id", "f.oleh", "g.nama", "f.pada"])
      .where("f.serah_terima_id", "=", st.id)
      .orderBy("f.pada", "desc")
      .orderBy("f.id", "desc")
      .execute(),
    db
      .selectFrom("penyerahan as y")
      .innerJoin("pengguna as g", "g.id", "y.oleh")
      .leftJoin("garansi as r", "r.penyerahan_id", "y.id")
      .select([
        "y.id",
        "y.cara",
        "y.nomor_resi",
        "y.kurir",
        "y.kondisi",
        "y.catatan_kondisi",
        "y.nama_penerima",
        "y.oleh",
        "g.nama",
        "y.pada",
        sql<string | null>`to_char(r.mulai, 'YYYY-MM-DD')`.as("garansi_mulai"),
      ])
      .where("y.serah_terima_id", "=", st.id)
      .orderBy("y.pada", "desc")
      .orderBy("y.id", "desc")
      .execute(),
    db
      .selectFrom("item_serah_terima as x")
      .innerJoin("penyerahan as y", "y.id", "x.penyerahan_id")
      .select(["x.penyerahan_id", "x.item_pesanan_id", "x.jumlah"])
      .where("y.serah_terima_id", "=", st.id)
      .execute(),
  ]);
  const terkunci = !bayar.lunas && !bayar.tempoDisetujui;
  return {
    serahTerima: {
      ...keRingkas(st, terkunci),
      versiData: st.versi,
      pembayaran: bayar,
      caraTersedia: caraUntukJalur(st.jalur),
      item,
      lokasi: st.jalur === "PROYEK" ? st.lokasi : null,
      foto: foto.map((f) => ({
        id: f.id,
        jenis: f.jenis,
        tipe: f.tipe as DetailSerahTerima["foto"][number]["tipe"],
        ukuranByte: Number(f.ukuran_byte),
        url: urlFotoSerahTerima(st.id, f.id),
        penyerahanId: f.penyerahan_id,
        oleh: { id: f.oleh, nama: f.nama },
        pada: waktuWib(f.pada),
      })),
      penyerahan: penyerahan.map((y) => ({
        id: y.id,
        cara: y.cara,
        nomorResi: y.nomor_resi,
        kurir: y.kurir,
        jumlah: jumlah.filter((j) => j.penyerahan_id === y.id).map((j) => ({ itemId: j.item_pesanan_id, jumlah: j.jumlah })),
        kondisi: y.kondisi,
        catatanKondisi: y.catatan_kondisi,
        namaPenerima: y.nama_penerima,
        tandaTanganUrl: urlTandaTangan(st.id, y.id),
        garansiMulai: y.garansi_mulai,
        oleh: { id: y.oleh, nama: y.nama },
        pada: waktuWib(y.pada),
      })),
      tindakan: susunTindakanSerahTerima({
        status: st.status,
        jalur: st.jalur,
        kelola: hak.modulKelola.has("SRT"),
        terkunci,
        statusPekerjaan: st.status_pekerjaan,
      }),
    },
  };
}
