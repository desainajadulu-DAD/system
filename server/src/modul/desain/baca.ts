import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata, StatusDesainDb, StatusVersiDesainDb } from "@/db/skema";
import {
  DAFTAR_TAB_ANTREAN_DESAIN,
  type DetailDesain,
  type KueriAntreanDesain,
  type ResponsAntreanDesain,
  type RingkasDesain,
  type TabAntreanDesain,
} from "@/kontrak/desain/kontrak";
import { bacaHak, POLA_UUID, SYARAT_ITEM_BERLAKU, type PelakuPesanan } from "@/modul/pesanan/baca";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import {
  bacaKursor,
  BUTIR_CEK_SIAP_CETAK,
  buatKursor,
  hitungRevisi,
  STATUS_PEKERJAAN_DESAIN,
  STATUS_UNTUK_TAB,
  susunTindakanDesain,
  type JalurDesain,
} from "./aturan";

/**
 * Baca pekerjaan desain untuk staf (TASK-051; kontrak `desain`; DSN-02 sampai DSN-05; keputusan N63 dan N71).
 *
 * - Tanpa data uang: desainer tidak melihat pembayaran. Biaya tambahan revisi hanya tampil sebagai tanda menunggu.
 * - Hak lihat `DSN LIHAT`; tindakan hanya untuk `DSN KELOLA` (Owner dan Desainer).
 * - Pekerjaan desain dari pekerjaan yang sudah dibatalkan keluar dari antrean dan hanya bisa dilihat.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const UKURAN_HALAMAN = 30;

export const desainTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Pekerjaan desain tidak ditemukan.");

export interface BarisDesain {
  id: string;
  pesanan_id: string;
  pekerjaan_id: string;
  jalur: JalurDesain;
  status: StatusDesainDb;
  desainer_id: string | null;
  nama_desainer: string | null;
  diubah_pada: Date;
  versi: number;
  nomor_pesanan: string;
  judul: string | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  tenggat: string | null;
  catatan_pesanan: string | null;
  status_pekerjaan: string;
  jatah_revisi: number | null;
}

function dasarDesain(db: Db) {
  return db
    .selectFrom("pekerjaan_desain as d")
    .innerJoin("pesanan as p", "p.id", "d.pesanan_id")
    .innerJoin("pekerjaan as k", "k.id", "d.pekerjaan_id")
    .leftJoin("pengguna as g", "g.id", "d.desainer_id")
    .leftJoin("versi_penawaran as vp", "vp.id", "p.versi_penawaran_id")
    .select([
      "d.id",
      "d.pesanan_id",
      "d.pekerjaan_id",
      "d.jalur",
      "d.status",
      "d.desainer_id",
      "g.nama as nama_desainer",
      "d.diubah_pada",
      "d.versi",
      "p.nomor as nomor_pesanan",
      "p.judul",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      sql<string | null>`to_char(p.tenggat, 'YYYY-MM-DD')`.as("tenggat"),
      "p.catatan as catatan_pesanan",
      "k.status as status_pekerjaan",
      "vp.jatah_revisi",
    ]);
}

interface BarisVersi {
  id: string;
  desain_id: string;
  nomor: number;
  status: StatusVersiDesainDb;
  catatan_desainer: string | null;
  jumlah_berkas_direncanakan: number;
  dibuat_oleh: string;
  nama_pembuat: string;
  dibuat_pada: Date;
  dikirim_pada: Date | null;
}

/** Versi tiap pekerjaan desain, dari yang terbaru. */
async function bacaVersi(db: Db, id: readonly string[]): Promise<Map<string, BarisVersi[]>> {
  const hasil = new Map<string, BarisVersi[]>();
  if (id.length === 0) return hasil;
  const baris = await db
    .selectFrom("versi_desain as v")
    .innerJoin("pengguna as g", "g.id", "v.dibuat_oleh")
    .select([
      "v.id",
      "v.desain_id",
      "v.nomor",
      "v.status",
      "v.catatan_desainer",
      "v.jumlah_berkas_direncanakan",
      "v.dibuat_oleh",
      "g.nama as nama_pembuat",
      "v.dibuat_pada",
      "v.dikirim_pada",
    ])
    .where("v.desain_id", "in", id)
    .orderBy("v.desain_id")
    .orderBy("v.nomor", "desc")
    .execute();
  for (const v of baris) hasil.set(v.desain_id, [...(hasil.get(v.desain_id) ?? []), v]);
  return hasil;
}

function terlambat(tenggat: string | null, status: StatusDesainDb, hariIni: string): boolean {
  return tenggat !== null && status !== "FINAL" && tenggat < hariIni;
}

function keRingkas(d: BarisDesain, versi: readonly BarisVersi[], hariIni: string): RingkasDesain {
  return {
    id: d.id,
    demo: false,
    pesanan: {
      id: d.pesanan_id,
      nomor: d.nomor_pesanan,
      judul: (d.judul ?? d.nomor_pesanan).slice(0, 200),
      pelanggan: { id: d.pelanggan_id ?? "umum", nama: d.nama_pelanggan ?? "Pelanggan umum" },
    },
    jalur: d.jalur,
    status: d.status,
    versiTerakhir: versi.length,
    revisi: hitungRevisi(
      versi.map((v) => v.status),
      d.jatah_revisi,
      d.status,
    ),
    tenggat: d.tenggat,
    terlambat: terlambat(d.tenggat, d.status, hariIni),
    desainer: d.desainer_id === null ? null : { id: d.desainer_id, nama: d.nama_desainer ?? "Pengguna" },
    diubahPada: waktuWib(d.diubah_pada),
  };
}

export async function antreanDesain(db: Db, pelaku: PelakuPesanan, kueri: KueriAntreanDesain, sekarang = new Date()): Promise<ResponsAntreanDesain> {
  const tab = kueri.tab ?? "DIKERJAKAN";
  const posisi = bacaKursor(kueri.kursor);
  if (posisi === null) throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak dikenal.");
  const saring = (t: TabAntreanDesain) => {
    let q = dasarDesain(db).where("d.status", "=", STATUS_UNTUK_TAB[t]).where("k.status", "<>", "DIBATALKAN");
    if (kueri.desainer === "SAYA") q = q.where("d.desainer_id", "=", pelaku.id);
    return q;
  };
  const baris = await saring(tab)
    .orderBy(sql`p.tenggat ASC NULLS LAST`)
    .orderBy("p.nomor")
    .orderBy("d.jalur")
    .offset(posisi)
    .limit(UKURAN_HALAMAN + 1)
    .execute();
  const ada = baris.length > UKURAN_HALAMAN;
  const halaman = baris.slice(0, UKURAN_HALAMAN);
  const versi = await bacaVersi(db, halaman.map((d) => d.id));
  const hariIni = tanggalWib(sekarang);
  const jumlahPerTab = {} as Record<TabAntreanDesain, number>;
  for (const t of DAFTAR_TAB_ANTREAN_DESAIN) {
    const { jumlah } = await db
      .selectFrom(saring(t).as("x"))
      .select((eb) => eb.fn.countAll<string>().as("jumlah"))
      .executeTakeFirstOrThrow();
    jumlahPerTab[t] = Number(jumlah);
  }
  return {
    tab,
    pekerjaan: halaman.map((d) => keRingkas(d, versi.get(d.id) ?? [], hariIni)),
    kursorBerikutnya: ada ? buatKursor(posisi + UKURAN_HALAMAN) : null,
    jumlahPerTab,
  };
}

export async function bacaBarisDesain(db: Db, id: string, kunci = false): Promise<BarisDesain | null> {
  if (!POLA_UUID.test(id)) return null;
  let q = dasarDesain(db).where("d.id", "=", id);
  if (kunci) q = q.forUpdate("d");
  return (await q.executeTakeFirst()) ?? null;
}

export const urlBerkasStaf = (berkasId: string): string => `/api/v1/berkas/${berkasId}`;

export interface BerkasVersi {
  versi_id: string;
  id: string;
  nama_asli: string;
  tipe: string;
  ukuran_byte: string;
  dibuat_pada: Date;
  kunci_simpan: string;
}

/** Berkas draf per versi, urut unggahan. */
export async function bacaBerkasVersi(db: Db, versiId: readonly string[]): Promise<Map<string, BerkasVersi[]>> {
  if (versiId.length === 0) return new Map();
  const baris = await db
    .selectFrom("berkas_versi_desain as bv")
    .innerJoin("berkas as b", "b.id", "bv.berkas_id")
    .select(["bv.versi_id", "b.id", "b.nama_asli", "b.tipe", "b.ukuran_byte", "b.dibuat_pada", "b.kunci_simpan"])
    .where("bv.versi_id", "in", versiId)
    .orderBy("bv.versi_id")
    .orderBy("bv.urutan")
    .execute();
  const hasil = new Map<string, BerkasVersi[]>();
  for (const b of baris) hasil.set(b.versi_id, [...(hasil.get(b.versi_id) ?? []), b]);
  return hasil;
}

type TipeBerkas = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export async function detailDesain(db: Db, pelaku: PelakuPesanan, id: string, sekarang = new Date()): Promise<{ desain: DetailDesain }> {
  const d = await bacaBarisDesain(db, id);
  if (d === null) throw desainTidakDitemukan();
  const versi = (await bacaVersi(db, [d.id])).get(d.id) ?? [];
  const berkasVersi = await bacaBerkasVersi(
    db,
    versi.map((v) => v.id),
  );
  const keputusan = versi.length === 0
    ? []
    : await db
        .selectFrom("keputusan_desain")
        .select(["versi_id", "catatan", "pada"])
        .where(
          "versi_id",
          "in",
          versi.map((v) => v.id),
        )
        .execute();
  const putusan = new Map(keputusan.map((k) => [k.versi_id, k]));
  const item = await db
    .selectFrom("item_pesanan as i")
    .select(["i.id", "i.nama_produk", "i.nama_varian", "i.jumlah", "i.satuan", "i.lebar_cm", "i.tinggi_cm", "i.spesifikasi"])
    .where("i.pekerjaan_id", "=", d.pekerjaan_id)
    .where(SYARAT_ITEM_BERLAKU)
    .orderBy("i.urutan")
    .execute();
  const fileAsli = await db
    .selectFrom("berkas")
    .select(["id", "nama_asli", "tipe", "ukuran_byte", "dibuat_pada"])
    .where("pesanan_id", "=", d.pesanan_id)
    .where("jenis", "=", "FILE_PELANGGAN")
    .orderBy("dibuat_pada")
    .orderBy("id")
    .execute();
  const hak = await bacaHak(db, pelaku.peran);
  const ringkas = keRingkas(d, versi, tanggalWib(sekarang));
  const keBerkas = (b: { id: string; nama_asli: string; tipe: string; ukuran_byte: string; dibuat_pada: Date }) => ({
    id: b.id,
    nama: b.nama_asli,
    tipe: b.tipe as TipeBerkas,
    ukuranByte: Number(b.ukuran_byte),
    url: urlBerkasStaf(b.id),
    diunggahPada: waktuWib(b.dibuat_pada),
  });
  const terbaru = versi.at(0);
  const cekLengkap = d.jalur === "CETAK" && (d.status === "DISETUJUI" || d.status === "FINAL");
  const cek = cekLengkap
    ? await db.selectFrom("pekerjaan_desain as d").leftJoin("pengguna as g", "g.id", "d.cek_oleh").select(["d.cek_oleh", "d.cek_pada", "g.nama"]).where("d.id", "=", d.id).executeTakeFirstOrThrow()
    : null;

  return {
    desain: {
      ...ringkas,
      versiData: d.versi,
      brief: {
        item:
          item.length > 0
            ? item.map((i) => {
                const ukuran = i.lebar_cm !== null && i.tinggi_cm !== null ? `${String(i.lebar_cm)} × ${String(i.tinggi_cm)} cm` : null;
                const spek = [ukuran, i.spesifikasi?.trim() === "" ? null : i.spesifikasi].filter((x): x is string => x !== null).join(" · ");
                return {
                  id: i.id,
                  nama: i.nama_varian === null ? i.nama_produk : `${i.nama_produk} (${i.nama_varian})`,
                  spesifikasi: spek === "" ? null : spek,
                  jumlah: `${String(i.jumlah)} ${i.satuan}`,
                };
              })
            : [{ id: d.pekerjaan_id, nama: d.judul ?? d.nomor_pesanan, spesifikasi: null, jumlah: "1 pekerjaan" }],
        catatan: d.catatan_pesanan === null || d.catatan_pesanan.trim() === "" ? null : d.catatan_pesanan.slice(0, 2000),
      },
      fileAsli: fileAsli.map(keBerkas),
      versi: versi.map((v) => {
        const k = putusan.get(v.id);
        return {
          nomor: v.nomor,
          status: v.status,
          catatanDesainer: v.catatan_desainer,
          berkas: (berkasVersi.get(v.id) ?? []).map(keBerkas),
          jumlahBerkasDirencanakan: v.jumlah_berkas_direncanakan,
          dibuatOleh: { id: v.dibuat_oleh, nama: v.nama_pembuat },
          dibuatPada: waktuWib(v.dibuat_pada),
          dikirimPada: v.dikirim_pada === null ? null : waktuWib(v.dikirim_pada),
          keputusan: k === undefined ? null : { pada: waktuWib(k.pada), catatan: k.catatan },
        };
      }),
      cekSiapCetak:
        cek === null
          ? null
          : {
              butir: BUTIR_CEK_SIAP_CETAK.map((b) => ({ ...b, dicentang: d.status === "FINAL" })),
              selesai: cek.cek_oleh === null || cek.cek_pada === null ? null : { oleh: { id: cek.cek_oleh, nama: cek.nama ?? "Pengguna" }, pada: waktuWib(cek.cek_pada) },
            },
      fileFinal:
        d.status === "FINAL" && terbaru !== undefined
          ? { versi: terbaru.nomor, berkas: (berkasVersi.get(terbaru.id) ?? []).map(keBerkas) }
          : null,
      tindakan: susunTindakanDesain({
        status: d.status,
        kelola: hak.modulKelola.has("DSN"),
        terbaru:
          terbaru === undefined
            ? null
            : { status: terbaru.status, jumlahBerkas: (berkasVersi.get(terbaru.id) ?? []).length, jumlahDirencanakan: terbaru.jumlah_berkas_direncanakan },
        menungguBiayaTambahan: ringkas.revisi.menungguBiayaTambahan,
        bekukan: !STATUS_PEKERJAAN_DESAIN.includes(d.status_pekerjaan),
      }),
    },
  };
}
