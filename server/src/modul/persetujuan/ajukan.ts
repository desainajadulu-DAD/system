import type { Transaction } from "kysely";
import { z, type ZodError } from "zod";
import type { Basisdata } from "@/db/skema";
import { skemaJenisPersetujuan, type JenisPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { catatAudit } from "@/modul/audit/catat";
import { catatKejadian } from "@/modul/kejadian/catat";
import { wajibPengaturan } from "@/modul/pengaturan/baca";
import { ambilNomorDokumen, formatNomorDokumen } from "@/modul/penomoran/nomor-dokumen";
import { buatGalat } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { JENIS_BERBATAS, lewatiBatas, susunLangkah } from "./aturan";

/**
 * Mengajukan permintaan persetujuan dari modul lain (TASK-016; APV-01, APV-02, R10, R13).
 *
 * Dipanggil modul pemanggil (misalnya penawaran untuk diskon, PNW-03) di transaksi tindakannya sendiri:
 * - Kegiatan berbatas (diskon, perubahan order, PO) hanya masuk antrean bila nilainya di atas pengaturan
 *   `batas_persetujuan_owner` yang berlaku saat diajukan (A5). Pengaturan kosong ditolak `PENGATURAN_KOSONG`.
 * - Kegiatan lain selalu masuk antrean.
 * - Owner tidak menunggu persetujuan dirinya sendiri (pemohon tidak boleh menyetujui, APV-02), jadi hasilnya
 *   `perluPersetujuan: false`; modul pemanggil tetap mencatat tindakannya di jejak audit (keputusan N29).
 * Bila masuk antrean: nomor `APV-TTTT-NNNN` diambil dari penghitung (R13), salinan disimpan (R05), langkah disusun
 * dari {@link susunLangkah}, kejadian "Persetujuan dibutuhkan" untuk Owner disiapkan (workflow-tim 7), dan
 * pengajuan dicatat di jejak audit, semuanya di transaksi yang sama.
 */

export interface PemohonPersetujuan {
  id: string;
  /** Peran pemohon dari sesi yang sudah diperiksa. */
  peran: string;
}

const skemaIsiPengajuan = z
  .object({
    jenis: skemaJenisPersetujuan,
    ringkasan: z.string().trim().min(1).max(200),
    /** Nilai uang yang dipertaruhkan, rupiah bulat; `null` bila tidak ada (misalnya perubahan data pemasok). */
    nominalRp: z.int().min(0).nullable(),
    /** Objek yang dimintakan persetujuan; `id` dipakai pemanggil untuk memeriksa persetujuannya kemudian. */
    rujukan: z
      .object({
        jenis: z.string().regex(/^[A-Z][A-Z0-9_]{0,39}$/),
        id: z.uuid(),
        nomor: z.string().trim().min(1).max(100),
      })
      .strict()
      .nullable(),
    /** Rincian siap tampil, disalin saat diajukan (bukan data hidup). */
    rincian: z
      .array(z.object({ label: z.string().trim().min(1).max(100), nilai: z.string().trim().min(1).max(500) }).strict())
      .max(30),
    lampiran: z
      .array(z.object({ nama: z.string().trim().min(1).max(200), url: z.string().trim().min(1).max(1000) }).strict())
      .max(20),
  })
  .strict()
  .refine((isi) => !JENIS_BERBATAS.has(isi.jenis) || isi.nominalRp !== null, {
    error: "Nominal wajib diisi untuk kegiatan yang dibandingkan dengan batas persetujuan.",
    path: ["nominalRp"],
  });

export type IsiPengajuan = z.input<typeof skemaIsiPengajuan>;

export type HasilPengajuan =
  | { perluPersetujuan: false; sebab: "DI_BAWAH_BATAS" | "PEMOHON_OWNER" }
  | { perluPersetujuan: true; id: string; nomor: string; status: "MENUNGGU" };

export interface OpsiPengajuan {
  /** Waktu pengajuan; bisa diganti di tes. Batas dibaca dari pengaturan yang berlaku pada waktu ini. */
  sekarang?: Date;
}

const PESAN_BIDANG: Record<string, string> = {
  jenis: "Jenis persetujuan tidak dikenal.",
  ringkasan: "Ringkasan wajib diisi, paling banyak 200 huruf.",
  nominalRp: "Nominal harus rupiah bulat dan tidak negatif.",
  rujukan: "Rujukan objek tidak valid.",
  rincian: "Rincian tidak valid.",
  lampiran: "Lampiran tidak valid.",
};

function pesanIsiSalah(galat: ZodError): string {
  const pesan = new Set<string>();
  for (const isu of galat.issues) {
    const bidang = String(isu.path[0] ?? "");
    // Pesan khusus dari `refine` (nominal wajib) lebih jelas daripada pesan bidang umum.
    if (isu.code === "custom") pesan.add(isu.message);
    else pesan.add(PESAN_BIDANG[bidang] ?? "Data pengajuan persetujuan tidak valid.");
  }
  return [...pesan].join(" ");
}

/** Galat PostgreSQL pelanggaran indeks unik "satu permintaan menunggu per objek". */
function melanggarSatuMenunggu(galat: unknown): boolean {
  return (
    typeof galat === "object" &&
    galat !== null &&
    (galat as { code?: unknown }).code === "23505" &&
    (galat as { constraint?: unknown }).constraint === "persetujuan_satu_menunggu_per_objek"
  );
}

async function pastikanBelumAdaYangMenunggu(
  trx: Transaction<Basisdata>,
  jenis: JenisPersetujuan,
  rujukan: { jenis: string; id: string },
): Promise<void> {
  const ada = await trx
    .selectFrom("persetujuan")
    .select("nomor")
    .where("jenis", "=", jenis)
    .where("rujukan_jenis", "=", rujukan.jenis)
    .where("rujukan_id", "=", rujukan.id)
    .where("status", "=", "MENUNGGU")
    .executeTakeFirst();
  if (ada !== undefined) {
    throw buatGalat("PERSETUJUAN_SUDAH_DIAJUKAN", `Permintaan ${ada.nomor} untuk data ini masih menunggu keputusan.`);
  }
}

export async function ajukanPersetujuan(
  trx: Transaction<Basisdata>,
  pemohon: PemohonPersetujuan,
  isi: IsiPengajuan,
  opsi: OpsiPengajuan = {},
): Promise<HasilPengajuan> {
  if (!(trx as { isTransaction?: unknown }).isTransaction) {
    throw new Error("ajukanPersetujuan() wajib dipanggil di dalam transaksi tindakan pemanggil.");
  }
  const hasil = skemaIsiPengajuan.safeParse(isi);
  if (!hasil.success) throw buatGalat("VALIDASI_GAGAL", pesanIsiSalah(hasil.error));
  const data = hasil.data;
  const sekarang = opsi.sekarang ?? new Date();

  if (pemohon.peran === "OWNER") return { perluPersetujuan: false, sebab: "PEMOHON_OWNER" };
  if (JENIS_BERBATAS.has(data.jenis)) {
    const batasRp = await wajibPengaturan(trx, "batas_persetujuan_owner", sekarang);
    // `refine` di skema memastikan nominal ada untuk kegiatan berbatas.
    if (!lewatiBatas(data.nominalRp ?? 0, batasRp)) return { perluPersetujuan: false, sebab: "DI_BAWAH_BATAS" };
  }

  const akun = await trx.selectFrom("pengguna").select("nama").where("id", "=", pemohon.id).executeTakeFirst();
  if (akun === undefined) throw new Error("Pemohon persetujuan tidak ditemukan.");
  if (data.rujukan !== null) await pastikanBelumAdaYangMenunggu(trx, data.jenis, data.rujukan);

  const tahun = Number(tanggalWib(sekarang).slice(0, 4));
  const nomor = formatNomorDokumen("APV", tahun, await ambilNomorDokumen(trx, "APV", tahun));
  const langkah = susunLangkah(data.jenis, pemohon.peran, data.nominalRp);

  let id: string;
  try {
    ({ id } = await trx
      .insertInto("persetujuan")
      .values({
        nomor,
        jenis: data.jenis,
        ringkasan: data.ringkasan,
        nominal_rp: data.nominalRp,
        rujukan_jenis: data.rujukan?.jenis ?? null,
        rujukan_id: data.rujukan?.id ?? null,
        rujukan_nomor: data.rujukan?.nomor ?? null,
        pemohon_id: pemohon.id,
        pemohon_nama: akun.nama,
        pemohon_peran: pemohon.peran,
        rincian: JSON.stringify(data.rincian),
        lampiran: JSON.stringify(data.lampiran),
        dibuat_pada: sekarang,
        diubah_pada: sekarang,
        dibuat_oleh: pemohon.id,
        diubah_oleh: pemohon.id,
      })
      .returning("id")
      .executeTakeFirstOrThrow());
  } catch (galat) {
    // Dua pengajuan bersamaan untuk objek yang sama: yang kalah mendapat pesan yang sama dengan pemeriksaan di atas.
    if (melanggarSatuMenunggu(galat)) {
      throw buatGalat("PERSETUJUAN_SUDAH_DIAJUKAN", undefined, { cause: galat });
    }
    throw galat;
  }

  await trx
    .insertInto("langkah_persetujuan")
    .values(
      langkah.map((l, i) => ({
        persetujuan_id: id,
        pemohon_id: pemohon.id,
        urutan: i + 1,
        peran_penyetuju: l.peranPenyetuju,
        tindakan: l.tindakan,
        dibuat_pada: sekarang,
        diubah_pada: sekarang,
        dibuat_oleh: pemohon.id,
        diubah_oleh: pemohon.id,
      })),
    )
    .execute();

  await catatKejadian(trx, {
    jenis: "PERSETUJUAN_DIBUTUHKAN",
    peranTujuan: "OWNER",
    jenisObjek: "persetujuan",
    objekId: id,
    data: { nomor, jenis: data.jenis, ringkasan: data.ringkasan, nominalRp: data.nominalRp, pemohon: akun.nama },
    pelakuId: pemohon.id,
    waktu: sekarang,
  });

  await catatAudit(trx, {
    tindakan: "PERSETUJUAN_DIAJUKAN",
    pelakuId: pemohon.id,
    jenisObjek: "persetujuan",
    objekId: id,
    dataSesudah: {
      nomor,
      jenis: data.jenis,
      nominalRp: data.nominalRp,
      rujukan: data.rujukan,
      langkah: langkah.map((l) => `${l.peranPenyetuju}:${l.tindakan}`),
    },
  });

  return { perluPersetujuan: true, id, nomor, status: "MENUNGGU" };
}
