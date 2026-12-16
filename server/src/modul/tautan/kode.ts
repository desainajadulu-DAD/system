import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";

/**
 * Kode tautan pelanggan (TASK-033; TTS-01, TTS-06; keputusan N51).
 *
 * - Kode acak 128 bit (base64url, 22 karakter); tidak bisa ditebak dan tidak memuat nomor dokumen.
 * - Basis data hanya menyimpan hash SHA-256 untuk pencarian, ditambah salinan AES-256-GCM dengan kunci
 *   `KUNCI_TAUTAN_PELANGGAN` (32 byte, base64) agar staf bisa menyalin tautannya lagi. Tanpa kunci, salinan
 *   tidak dibuat dan tautan lama hanya bisa diganti dengan tautan baru.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const POLA_KODE = /^[A-Za-z0-9_-]{22}$/;
const PANJANG_IV = 12;
const PANJANG_TAG = 16;
const AAD = Buffer.from("tautan_pelanggan");

export function kodeValid(kode: string): boolean {
  return POLA_KODE.test(kode);
}

export function buatKodeTautan(): string {
  return randomBytes(16).toString("base64url");
}

export function hashKode(kode: string): Buffer {
  return createHash("sha256").update(kode, "utf8").digest();
}

/** Kunci dari env; `null` bila tidak diisi atau tidak 32 byte (fitur salin ulang mati, bukan galat). */
export function bacaKunciTautan(env: Record<string, string | undefined> = process.env): Buffer | null {
  const nilai = env.KUNCI_TAUTAN_PELANGGAN;
  if (nilai === undefined || nilai === "") return null;
  const kunci = Buffer.from(nilai, "base64");
  return kunci.length === 32 ? kunci : null;
}

export function enkripsiKode(kunci: Buffer, kode: string): Buffer {
  const iv = randomBytes(PANJANG_IV);
  const sandi = createCipheriv("aes-256-gcm", kunci, iv).setAAD(AAD);
  const isi = Buffer.concat([sandi.update(kode, "utf8"), sandi.final()]);
  return Buffer.concat([iv, sandi.getAuthTag(), isi]);
}

/** `null` bila kunci salah atau data rusak. */
export function dekripsiKode(kunci: Buffer, data: Buffer): string | null {
  try {
    const iv = data.subarray(0, PANJANG_IV);
    const tag = data.subarray(PANJANG_IV, PANJANG_IV + PANJANG_TAG);
    const buka = createDecipheriv("aes-256-gcm", kunci, iv).setAAD(AAD).setAuthTag(tag);
    return Buffer.concat([buka.update(data.subarray(PANJANG_IV + PANJANG_TAG)), buka.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Alamat situs publik untuk tautan pelanggan: `/p/` penawaran, `/u/` unggah berkas (TASK-050), `/d/` desain, `/s/` status (TASK-058). */
export function alamatTautan(kode: string, awalan: "p" | "u" | "d" | "s" = "p"): string {
  const dasar = (process.env.ALAMAT_SITUS_PUBLIK ?? "https://desainajadulu.com").replace(/\/+$/, "");
  return `${dasar}/${awalan}/${kode}`;
}

export interface TautanAktif {
  id: string;
  url: string | null;
  dibuatPada: Date;
}

/** Tautan aktif penawaran; `url` null bila salinan terenkripsi tidak ada atau tidak bisa dibuka. */
export async function bacaTautanAktif(db: Db, penawaranId: string): Promise<TautanAktif | null> {
  const t = await db
    .selectFrom("tautan_pelanggan")
    .select(["id", "kode_terenkripsi", "dibuat_pada"])
    .where("penawaran_id", "=", penawaranId)
    .where("dicabut_pada", "is", null)
    .executeTakeFirst();
  if (t === undefined) return null;
  const kunci = bacaKunciTautan();
  const kode = kunci === null || t.kode_terenkripsi === null ? null : dekripsiKode(kunci, t.kode_terenkripsi);
  return { id: t.id, url: kode === null ? null : alamatTautan(kode), dibuatPada: t.dibuat_pada };
}

/** Buat tautan aktif baru untuk penawaran (pemanggil memastikan tidak ada tautan aktif lain). */
export async function buatTautanPenawaran(trx: Db, penawaranId: string, pelakuId: string, sekarang: Date): Promise<TautanAktif> {
  const kode = buatKodeTautan();
  const kunci = bacaKunciTautan();
  const baris = await trx
    .insertInto("tautan_pelanggan")
    .values({
      jenis: "PENAWARAN",
      penawaran_id: penawaranId,
      kode_hash: hashKode(kode),
      kode_terenkripsi: kunci === null ? null : enkripsiKode(kunci, kode),
      dibuat_pada: sekarang,
      diubah_pada: sekarang,
      dibuat_oleh: pelakuId,
      diubah_oleh: pelakuId,
    })
    .returning(["id", "dibuat_pada"])
    .executeTakeFirstOrThrow();
  return { id: baris.id, url: alamatTautan(kode), dibuatPada: baris.dibuat_pada };
}
