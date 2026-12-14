import { sql, type Kysely, type Transaction } from "kysely";
import type { z } from "zod";
import type { Basisdata, StatusVersiPenawaranDb } from "@/db/skema";
import type { skemaPenawaran } from "@/kontrak/penawaran/kontrak";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";

/**
 * Baca satu versi penawaran sesuai kontrak `penawaran` (TASK-031).
 *
 * - Status API `MENUNGGU_PERSETUJUAN_INTERNAL` dibaca dari permintaan persetujuan diskon yang masih menunggu, dan
 *   `KEDALUWARSA` dari masa berlaku yang lewat (WIB) walau pekerjaan terjadwal belum menandainya (keputusan N49).
 * - `bolehDikirim` dan alasannya dihitung di sini, sehingga layar dan tindakan kirim memakai aturan yang sama.
 */

export type Penawaran = z.infer<typeof skemaPenawaran>;
type Db = Kysely<Basisdata> | Transaction<Basisdata>;
type PersetujuanPenawaran = Penawaran["persetujuan"][number];

export const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Alamat situs publik untuk tautan pelanggan (halamannya dibuat di TASK-033). */
export function alamatTautan(kode: string): string {
  const dasar = (process.env.ALAMAT_SITUS_PUBLIK ?? "https://desainajadulu.com").replace(/\/+$/, "");
  return `${dasar}/p/${kode}`;
}

export const tidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");

const NAMA_PERAN: Record<"MANAGER" | "OWNER", string> = { MANAGER: "Manager", OWNER: "Owner" };

/** Status yang dilihat pengguna: menunggu persetujuan internal dan kedaluwarsa dibaca dari datanya. */
export function statusEfektif(
  status: StatusVersiPenawaranDb,
  persetujuan: readonly PersetujuanPenawaran[],
  berlakuSampai: string | null,
  hariIni: string,
): Penawaran["status"] {
  if (status === "DRAF") return persetujuan.some((p) => p.status === "MENUNGGU") ? "MENUNGGU_PERSETUJUAN_INTERNAL" : "DRAF";
  if (status === "TERKIRIM" && berlakuSampai !== null && berlakuSampai < hariIni) return "KEDALUWARSA";
  return status;
}

const ALASAN_STATUS: Partial<Record<Penawaran["status"], string>> = {
  TERKIRIM: "Penawaran sudah terkirim. Buat versi baru untuk mengubahnya.",
  DISETUJUI: "Penawaran sudah disetujui pelanggan.",
  DITOLAK: "Penawaran ditolak pelanggan. Buat versi baru bila ingin menawarkan ulang.",
  KEDALUWARSA: "Masa berlaku penawaran sudah habis. Buat versi baru.",
};

/** Alasan tombol kirim nonaktif, atau `null` bila penawaran boleh dikirim. */
export function alasanTidakBisaDikirim(
  status: Penawaran["status"],
  persetujuan: readonly PersetujuanPenawaran[],
  berlakuSampai: string | null,
  hariIni: string,
): string | null {
  const alasanStatus = ALASAN_STATUS[status];
  if (alasanStatus !== undefined) return alasanStatus;
  const menunggu = persetujuan.find((p) => p.status === "MENUNGGU");
  if (menunggu !== undefined) {
    return `Diskon menunggu persetujuan ${NAMA_PERAN[menunggu.menungguPeran ?? "OWNER"]} (${menunggu.nomor}).`;
  }
  if (persetujuan.some((p) => p.status === "DITOLAK")) return "Diskon ditolak. Ubah atau hapus diskonnya dulu.";
  if (berlakuSampai === null) return "Isi masa berlaku penawaran dulu.";
  if (berlakuSampai < hariIni) return "Masa berlaku sudah lewat. Ubah tanggalnya dulu.";
  return null;
}

async function bacaPersetujuan(db: Db, id: string | null): Promise<PersetujuanPenawaran[]> {
  if (id === null) return [];
  const p = await db.selectFrom("persetujuan").select(["id", "nomor", "jenis", "status"]).where("id", "=", id).executeTakeFirstOrThrow();
  const langkah = await db
    .selectFrom("langkah_persetujuan")
    .select(["peran_penyetuju", "status", "alasan"])
    .where("persetujuan_id", "=", id)
    .orderBy("urutan")
    .execute();
  return [
    {
      id: p.id,
      nomor: p.nomor,
      jenis: p.jenis === "PERUBAHAN_HARGA" ? "PERUBAHAN_HARGA" : "DISKON",
      status: p.status,
      menungguPeran: p.status === "MENUNGGU" ? (langkah.find((l) => l.status === "MENUNGGU")?.peran_penyetuju ?? "OWNER") : null,
      alasanDitolak: p.status === "DITOLAK" ? (langkah.find((l) => l.status === "TOLAK")?.alasan ?? "Ditolak.") : null,
    },
  ];
}

/** Rincian satu versi penawaran. */
export async function bacaPenawaran(db: Db, id: string, sekarang: Date = new Date()): Promise<{ penawaran: Penawaran }> {
  if (!POLA_UUID.test(id)) throw tidakDitemukan();
  const v = await db
    .selectFrom("versi_penawaran as v")
    .innerJoin("penawaran as p", "p.id", "v.penawaran_id")
    .innerJoin("inquiry as i", "i.id", "p.inquiry_id")
    .innerJoin("pelanggan as g", "g.id", "p.pelanggan_id")
    .selectAll("v")
    .select(["p.nomor", "i.id as inquiry_id", "i.nomor as inquiry_nomor", "g.id as pelanggan_id", "g.nama as pelanggan_nama", "g.nama_usaha"])
    .select(sql<string | null>`to_char(v.berlaku_sampai, 'YYYY-MM-DD')`.as("berlaku"))
    .where("v.id", "=", id)
    .executeTakeFirst();
  if (v === undefined) throw tidakDitemukan();

  const [baris, biaya, termin, persetujuan] = await Promise.all([
    db.selectFrom("item_penawaran").selectAll().where("versi_penawaran_id", "=", id).orderBy("urutan").execute(),
    db.selectFrom("biaya_penawaran").selectAll().where("versi_penawaran_id", "=", id).orderBy("urutan").execute(),
    db.selectFrom("termin_penawaran").selectAll().where("versi_penawaran_id", "=", id).orderBy("urutan").execute(),
    bacaPersetujuan(db, v.persetujuan_diskon_id),
  ]);
  const hariIni = tanggalWib(sekarang);
  const status = statusEfektif(v.status, persetujuan, v.berlaku, hariIni);
  const alasan = alasanTidakBisaDikirim(status, persetujuan, v.berlaku, hariIni);

  return {
    penawaran: {
      id: v.id,
      nomor: v.nomor,
      versi: v.nomor_versi,
      versiData: v.versi,
      status,
      inquiry: { id: v.inquiry_id, nomor: v.inquiry_nomor },
      pelanggan: { id: v.pelanggan_id, nama: v.pelanggan_nama, namaUsaha: v.nama_usaha },
      baris: baris.map((b) => ({
        id: b.id,
        itemInquiryId: b.item_inquiry_id,
        jalur: b.jalur,
        kodeProduk: b.kode_produk,
        idVarian: b.kode_varian,
        deskripsi: b.deskripsi,
        spesifikasi: b.spesifikasi,
        ukuran: b.lebar_cm === null || b.tinggi_cm === null ? null : { lebarCm: b.lebar_cm, tinggiCm: b.tinggi_cm },
        jumlah: b.jumlah,
        satuan: b.satuan,
        hargaSatuanRp: Number(b.harga_satuan_rp),
        subtotalRp: Number(b.subtotal_rp),
        sumberHarga: b.sumber_harga,
      })),
      biayaTambahan: biaya.map((b) => ({ deskripsi: b.deskripsi, nominalRp: Number(b.nominal_rp) })),
      subtotalRp: Number(v.subtotal_rp),
      diskon:
        v.diskon_jenis === null || v.diskon_rp === null || v.diskon_alasan === null
          ? null
          : { jenis: v.diskon_jenis, nilaiBp: v.diskon_bp, nominalRp: Number(v.diskon_rp), alasan: v.diskon_alasan },
      totalRp: Number(v.total_rp),
      termin: termin.map((t) => ({
        urutan: t.urutan,
        nama: t.nama,
        persenBp: t.persen_bp,
        nominalRp: Number(t.nominal_rp),
        syarat: t.syarat,
        wajibFotoBukti: t.wajib_foto_bukti,
      })),
      berlakuSampai: v.berlaku,
      ketentuan: {
        estimasiPengerjaan: v.estimasi_pengerjaan,
        jatahRevisi: v.jatah_revisi,
        pengecualian: v.pengecualian,
        garansi: v.garansi,
        ketentuanPembatalan: v.ketentuan_pembatalan,
      },
      catatan: v.catatan,
      persetujuan,
      tautan:
        v.kode_tautan === null || v.terkirim_pada === null ? null : { url: alamatTautan(v.kode_tautan), dibuatPada: waktuWib(v.terkirim_pada) },
      bolehDikirim: alasan === null,
      alasanTidakBisaDikirim: alasan,
      dibuatPada: waktuWib(v.dibuat_pada),
      diubahPada: waktuWib(v.diubah_pada),
    },
  };
}
