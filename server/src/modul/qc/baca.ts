import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata, StatusQcDb } from "@/db/skema";
import { STATUS_ANTREAN_QC, type DetailQc, type ResponsAntreanQc, type RingkasQc, type StatusQc } from "@/kontrak/qc/kontrak";
import { bacaHak, POLA_UUID, type PelakuPesanan } from "@/modul/pesanan/baca";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { skemaKueriAntreanQc } from "@/kontrak/qc/kontrak";
import {
  bacaKursorQc,
  buatKursorQc,
  jalurQcUntukPeran,
  PERAN_TIM_JALUR,
  qcTerlambat,
  statusTampilQc,
  susunTindakanQc,
  URUTAN_ANTREAN,
  type JalurQc,
} from "./aturan";

/**
 * Antrean dan rincian QC (TASK-053; kontrak `qc`; QC-01 sampai QC-04; keputusan N66 dan N72). Tanpa data uang.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const UKURAN_HALAMAN = 30;

export const qcTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Pemeriksaan QC tidak ditemukan.");
export const urlFotoQc = (qcId: string, fotoId: string): string => `/api/v1/qc/${qcId}/foto/${fotoId}`;

export interface BarisQc {
  id: string;
  pesanan_id: string;
  pekerjaan_id: string;
  spk_id: string;
  nomor_spk: string;
  jalur: JalurQc;
  status_db: StatusQcDb;
  putaran: number;
  foto_wajib: boolean;
  pemeriksa_id: string;
  nama_pemeriksa: string;
  tenggat: string | null;
  diubah_pada: Date;
  versi: number;
  nomor_pesanan: string;
  judul: string | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  status_pekerjaan: string;
  persetujuan_menunggu: boolean;
}

function dasarQc(db: Db) {
  return db
    .selectFrom("pemeriksaan_qc as q")
    .innerJoin("spk as s", "s.id", "q.spk_id")
    .innerJoin("pesanan as p", "p.id", "q.pesanan_id")
    .innerJoin("pekerjaan as k", "k.id", "q.pekerjaan_id")
    .innerJoin("pengguna as g", "g.id", "q.pemeriksa_id")
    .select([
      "q.id",
      "q.pesanan_id",
      "q.pekerjaan_id",
      "q.spk_id",
      "s.nomor as nomor_spk",
      "q.jalur",
      "q.status as status_db",
      "q.putaran",
      "q.foto_wajib",
      "q.pemeriksa_id",
      "g.nama as nama_pemeriksa",
      sql<string | null>`to_char(s.tenggat, 'YYYY-MM-DD')`.as("tenggat"),
      "q.diubah_pada",
      "q.versi",
      "p.nomor as nomor_pesanan",
      "p.judul",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      "k.status as status_pekerjaan",
      // Hasil tolak putaran berjalan yang permintaan persetujuannya masih menunggu.
      sql<boolean>`EXISTS (
        SELECT 1 FROM hasil_qc h JOIN persetujuan a ON a.id = h.persetujuan_id
        WHERE h.qc_id = q.id AND h.putaran = q.putaran AND a.status = 'MENUNGGU'
      )`.as("persetujuan_menunggu"),
    ]);
}

export const statusQc = (q: Pick<BarisQc, "status_db" | "persetujuan_menunggu">): StatusQc => statusTampilQc(q.status_db, q.persetujuan_menunggu);

function keRingkas(q: BarisQc, hariIni: string): RingkasQc {
  const status = statusQc(q);
  return {
    id: q.id,
    demo: false,
    pesanan: {
      id: q.pesanan_id,
      nomor: q.nomor_pesanan,
      judul: (q.judul ?? q.nomor_pesanan).slice(0, 200),
      pelanggan: { id: q.pelanggan_id ?? "umum", nama: q.nama_pelanggan ?? "Pelanggan umum" },
    },
    spk: { id: q.spk_id, nomor: q.nomor_spk },
    jalur: q.jalur,
    status,
    putaran: q.putaran,
    fotoWajib: q.foto_wajib,
    pemeriksa: { id: q.pemeriksa_id, nama: q.nama_pemeriksa },
    tenggat: q.tenggat,
    terlambat: qcTerlambat(q.tenggat, status, hariIni),
    diubahPada: waktuWib(q.diubah_pada),
  };
}

export async function antreanQc(db: Db, pelaku: PelakuPesanan, kueriMentah: unknown, sekarang = new Date()): Promise<ResponsAntreanQc> {
  const kueri = validasi(skemaKueriAntreanQc, kueriMentah);
  const posisi = bacaKursorQc(kueri.kursor);
  if (posisi === null) throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak dikenal.");
  const baris: BarisQc[] = await dasarQc(db)
    .where("q.jalur", "in", jalurQcUntukPeran(pelaku.peran))
    .where("q.status", "<>", "LULUS")
    .where("k.status", "<>", "DIBATALKAN")
    .orderBy(sql`s.tenggat ASC NULLS LAST`)
    .orderBy("s.nomor")
    .execute();
  const hariIni = tanggalWib(sekarang);
  // Hasil tolak yang sudah diputuskan tidak lagi di antrean (STATUS_ANTREAN_QC).
  const semua = baris
    .map((q) => keRingkas(q, hariIni))
    .filter((q) => STATUS_ANTREAN_QC.includes(q.status))
    .sort((a, b) => URUTAN_ANTREAN.indexOf(a.status) - URUTAN_ANTREAN.indexOf(b.status));
  const halaman = semua.slice(posisi, posisi + UKURAN_HALAMAN);
  return { qc: halaman, kursorBerikutnya: semua.length > posisi + UKURAN_HALAMAN ? buatKursorQc(posisi + UKURAN_HALAMAN) : null };
}

/** Baca satu baris QC; `null` bila id tidak sah atau tidak ada. */
export async function bacaBarisQc(db: Db, id: string, kunci = false): Promise<BarisQc | null> {
  if (!POLA_UUID.test(id)) return null;
  let q = dasarQc(db).where("q.id", "=", id);
  if (kunci) q = q.forUpdate("q");
  return (await q.executeTakeFirst()) ?? null;
}

export function pastikanTerlihat(q: BarisQc | null, peran: string): BarisQc {
  if (q === null) throw qcTidakDitemukan();
  if (!jalurQcUntukPeran(peran).includes(q.jalur)) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh membuka QC jalur ini.");
  return q;
}

/** Pilihan penanggung jawab perbaikan: akun aktif tim pelaksana jalur pesanan. */
export async function pilihanPenanggungJawab(db: Db, jalur: JalurQc): Promise<{ id: string; nama: string }[]> {
  return db
    .selectFrom("pengguna as g")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "g.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select(["g.id", "g.nama"])
    .distinct()
    .where("r.kode", "in", PERAN_TIM_JALUR[jalur])
    .where("g.status", "=", "AKTIF")
    .orderBy("g.nama")
    .orderBy("g.id")
    .execute();
}

export async function detailQc(db: Db, pelaku: PelakuPesanan, id: string, sekarang = new Date()): Promise<{ qc: DetailQc }> {
  const q = pastikanTerlihat(await bacaBarisQc(db, id), pelaku.peran);
  const hak = await bacaHak(db, pelaku.peran);
  const [spk, butir, foto, hasil, pilihan] = await Promise.all([
    db.selectFrom("spk").select("spesifikasi").where("id", "=", q.spk_id).executeTakeFirstOrThrow(),
    db.selectFrom("butir_qc").select(["id", "kelompok", "nama", "acuan"]).where("qc_id", "=", q.id).orderBy("urutan").execute(),
    db
      .selectFrom("foto_qc as f")
      .innerJoin("berkas as b", "b.id", "f.berkas_id")
      .innerJoin("pengguna as g", "g.id", "f.oleh")
      .select(["f.id", "b.tipe", "b.ukuran_byte", "f.putaran", "f.oleh", "g.nama", "f.pada"])
      .where("f.qc_id", "=", q.id)
      .orderBy("f.pada", "desc")
      .orderBy("f.id", "desc")
      .execute(),
    db
      .selectFrom("hasil_qc as h")
      .innerJoin("pengguna as g", "g.id", "h.oleh")
      .leftJoin("pengguna as pj", "pj.id", "h.penanggung_jawab_id")
      .select(["h.putaran", "h.hasil", "h.alasan", "h.penanggung_jawab_id", "pj.nama as nama_pj", "h.butir_tidak_sesuai", "h.oleh", "g.nama", "h.pada"])
      .where("h.qc_id", "=", q.id)
      .orderBy("h.putaran", "desc")
      .execute(),
    pilihanPenanggungJawab(db, q.jalur),
  ]);
  const ringkas = keRingkas(q, tanggalWib(sekarang));
  return {
    qc: {
      ...ringkas,
      versiData: q.versi,
      spesifikasi: spk.spesifikasi,
      butir,
      foto: foto.map((f) => ({
        id: f.id,
        tipe: f.tipe as DetailQc["foto"][number]["tipe"],
        ukuranByte: Number(f.ukuran_byte),
        url: urlFotoQc(q.id, f.id),
        putaran: f.putaran,
        oleh: { id: f.oleh, nama: f.nama },
        pada: waktuWib(f.pada),
      })),
      riwayat: hasil.map((h) => ({
        putaran: h.putaran,
        hasil: h.hasil,
        alasan: h.alasan,
        penanggungJawab: h.penanggung_jawab_id === null ? null : { id: h.penanggung_jawab_id, nama: h.nama_pj ?? "Tanpa nama" },
        butirTidakSesuai: h.butir_tidak_sesuai,
        oleh: { id: h.oleh, nama: h.nama },
        pada: waktuWib(h.pada),
      })),
      pilihanPenanggungJawab: pilihan,
      tindakan: susunTindakanQc({
        status: ringkas.status,
        kelola: hak.modulKelola.has("QC"),
        fotoWajib: q.foto_wajib,
        adaFotoPutaran: foto.some((f) => f.putaran === q.putaran),
        pekerjaanDiQc: q.status_pekerjaan === "QC",
      }),
    },
  };
}
