import type { Transaction } from "kysely";
import type { Basisdata, ButirSpesifikasiSpk, LokasiSpk } from "@/db/skema";
import { catatAudit } from "@/modul/audit/layanan";
import { SYARAT_ITEM_BERLAKU } from "@/modul/pesanan/baca";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { TAHAP_BAWAAN, type JalurSpk } from "./aturan";

/**
 * Penerbitan SPK (TASK-052; SPK-01, SPK-02; keputusan N70).
 *
 * SPK terbit otomatis di transaksi yang sama dengan tindakan pesanan `MULAI_PRODUKSI`. Tindakan itu hanya sah dari
 * `MENUNGGU_PERSETUJUAN_DESAIN` (desain disetujui) atau `MENUNGGU_DP` (file final dari pelanggan) dan ditolak bila DP
 * belum terverifikasi, sehingga syarat SPK-01 dijaga satu pintu (U06). Spesifikasi, tenggat, dan lokasi disalin
 * saat terbit dan tidak ikut berubah bila data asalnya berubah.
 */

type Trx = Transaction<Basisdata>;

const potong = (teks: string, maks: number): string => (teks.length > maks ? `${teks.slice(0, maks - 1)}…` : teks);

/** Salinan spesifikasi dari baris pesanan pekerjaan ini, tanpa harga (pelaksana tidak melihat uang). */
export function susunSpesifikasi(
  baris: readonly {
    nama_produk: string;
    nama_varian: string | null;
    jumlah: number;
    satuan: string;
    lebar_cm: number | null;
    tinggi_cm: number | null;
    spesifikasi: string | null;
    catatan: string | null;
  }[],
  cadangan: string,
): ButirSpesifikasiSpk[] {
  const hasil = baris.map((b) => {
    const bagian = [`${String(b.jumlah)} ${b.satuan}`];
    if (b.lebar_cm !== null && b.tinggi_cm !== null) bagian.push(`${String(b.lebar_cm)} × ${String(b.tinggi_cm)} cm`);
    if (b.spesifikasi !== null && b.spesifikasi.trim() !== "") bagian.push(b.spesifikasi.trim());
    if (b.catatan !== null && b.catatan.trim() !== "") bagian.push(`Catatan: ${b.catatan.trim()}`);
    const label = b.nama_varian === null ? b.nama_produk : `${b.nama_produk} (${b.nama_varian})`;
    return { label: potong(label.trim(), 100), nilai: potong(bagian.join(" · "), 500) };
  });
  return hasil.length > 0 ? hasil : [{ label: "Pekerjaan", nilai: potong(cadangan, 500) }];
}

export interface MasukanTerbit {
  pesananId: string;
  pekerjaanId: string;
  pelakuId: string;
  sekarang: Date;
  perangkat: string | null;
}

/** Terbitkan SPK untuk pekerjaan yang baru masuk produksi. Pekerjaan yang sudah punya SPK tidak diterbitkan ulang. */
export async function terbitkanSpk(trx: Trx, m: MasukanTerbit): Promise<void> {
  const ada = await trx.selectFrom("spk").select("id").where("pekerjaan_id", "=", m.pekerjaanId).executeTakeFirst();
  if (ada !== undefined) return;
  const k = await trx
    .selectFrom("pekerjaan as k")
    .innerJoin("pesanan as p", "p.id", "k.pesanan_id")
    .select(["k.jalur", "k.penanggung_jawab_id as pjPekerjaan", "p.penanggung_jawab_id as pjPesanan", "p.nomor", "p.judul", "p.tenggat", "p.pelanggan_id"])
    .where("k.id", "=", m.pekerjaanId)
    .where("k.pesanan_id", "=", m.pesananId)
    .executeTakeFirstOrThrow();
  const jalur: JalurSpk = k.jalur;
  const baris = await trx
    .selectFrom("item_pesanan as i")
    .select(["i.nama_produk", "i.nama_varian", "i.jumlah", "i.satuan", "i.lebar_cm", "i.tinggi_cm", "i.spesifikasi", "i.catatan"])
    .where("i.pekerjaan_id", "=", m.pekerjaanId)
    // Baris versi lama yang sudah diganti perubahan order tidak ikut disalin (N67).
    .where(SYARAT_ITEM_BERLAKU)
    .orderBy("i.urutan")
    .execute();
  const spesifikasi = susunSpesifikasi(baris, k.judul ?? k.nomor);
  const lokasi = jalur === "PROYEK" ? await lokasiPasang(trx, k.pelanggan_id) : null;
  const nomor = await ambilNomorDokumen(trx, "SPK", m.sekarang);
  const spk = await trx
    .insertInto("spk")
    .values({
      nomor,
      pesanan_id: m.pesananId,
      pekerjaan_id: m.pekerjaanId,
      jalur,
      spesifikasi: JSON.stringify(spesifikasi),
      tenggat: k.tenggat,
      lokasi: lokasi === null ? null : JSON.stringify(lokasi),
      dibuat_pada: m.sekarang,
      diubah_pada: m.sekarang,
      dibuat_oleh: m.pelakuId,
      diubah_oleh: m.pelakuId,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const pj = k.pjPekerjaan ?? k.pjPesanan ?? m.pelakuId;
  await trx
    .insertInto("penanggung_jawab_spk")
    .values({ spk_id: spk.id, pengguna_id: pj, urutan: 1, dibuat_pada: m.sekarang, dibuat_oleh: m.pelakuId })
    .execute();
  await trx
    .insertInto("tahap_spk")
    .values(TAHAP_BAWAAN[jalur].map((nama, i) => ({ spk_id: spk.id, urutan: i + 1, nama })))
    .execute();
  await catatAudit(trx, {
    pelakuId: m.pelakuId,
    tindakan: "SPK_TERBIT",
    jenisObjek: "SPK",
    objekId: spk.id,
    dataSesudah: { nomor, pesanan: k.nomor, jalur, tenggat: k.tenggat, penanggungJawabId: pj, tahap: TAHAP_BAWAAN[jalur] },
    perangkat: m.perangkat,
  });
}

/** Alamat pemasangan pertama pelanggan untuk Jalur Proyek; `null` bila belum ada. */
async function lokasiPasang(trx: Trx, pelangganId: string | null): Promise<LokasiSpk | null> {
  if (pelangganId === null) return null;
  const a = await trx
    .selectFrom("alamat_pelanggan")
    .select(["alamat", "lintang", "bujur"])
    .where("pelanggan_id", "=", pelangganId)
    .where("label", "=", "PASANG")
    .orderBy("urutan")
    .executeTakeFirst();
  if (a === undefined) return null;
  const adaTitik = a.lintang !== null && a.bujur !== null;
  return { alamat: potong(a.alamat, 500), lintang: adaTitik ? Number(a.lintang) : null, bujur: adaTitik ? Number(a.bujur) : null };
}
