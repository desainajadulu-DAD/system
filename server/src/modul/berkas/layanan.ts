import { createHash, randomUUID } from "node:crypto";
import type { Kysely, Selectable, Transaction } from "kysely";
import type { Basisdata, TabelBerkas, TipeBerkasDb } from "@/db/skema";
import type { BatasUnggah, Berkas } from "@/kontrak/berkas/kontrak";
import { bacaDataPengaturanToko } from "@/modul/toko/layanan-pengaturan-toko";
import { BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";
import { buatGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { deteksiTipe, ekstensiCocok, rapikanNama, teksUkuranBerkas, TIPE_BERKAS } from "./jenis";
import { buatKunciSimpan, penyimpananBerkas, type PenyimpananBerkas } from "./penyimpanan";
import { buatUrlUnduh } from "./tanda";

/**
 * Layanan penyimpanan berkas (TASK-050; F-050; keputusan N68).
 *
 * - Batas jumlah, ukuran, dan jenis diambil dari pengaturan toko bagian Unggahan. Ukuran yang belum diatur Owner
 *   memakai batas teknis 20 MB; nilai pengaturan tidak pernah bisa melewati batas tertinggi 50 MB di kontrak toko.
 * - Isi berkas ditulis dulu ke penyimpanan, lalu metadatanya dicatat di transaksi pemanggil. Bila transaksi gagal,
 *   pemanggil menghapus isi yang sudah tertulis lewat `hapusIsiYatim`.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;
export type BarisBerkas = Selectable<TabelBerkas>;

const PESAN_JENIS = "Gunakan JPG, PNG, WEBP, atau PDF.";

export async function bacaBatasUnggah(db: Kysely<Basisdata>): Promise<BatasUnggah> {
  const { unggahan } = (await bacaDataPengaturanToko(db)).pengaturan;
  return {
    ukuranMaksimalByte: Math.min(unggahan.ukuranMaksimalByte ?? BATAS_TEKNIS_BYTE, 50_000_000),
    jumlahMaksimal: unggahan.jumlahMaksimal,
    tipeDiizinkan: unggahan.tipeDiizinkan.filter((t): t is TipeBerkasDb => (TIPE_BERKAS as readonly string[]).includes(t)),
  };
}

/** Nama berkas dari kepala `X-Nama-Berkas` (dikodekan URI agar huruf non-ASCII aman di kepala HTTP). */
export function namaDariKepala(h: Headers): string {
  const mentah = h.get("x-nama-berkas");
  let nama: string | null = null;
  if (mentah !== null) {
    try {
      nama = rapikanNama(decodeURIComponent(mentah));
    } catch {
      nama = null;
    }
  }
  if (nama === null) throw buatGalat("VALIDASI_GAGAL", "Nama berkas wajib dikirim di kepala X-Nama-Berkas.");
  return nama;
}

/**
 * Baca isi permintaan tanpa melewati batas: `Content-Length` yang terlalu besar ditolak sebelum dibaca, dan aliran
 * dihentikan begitu melewati batas, agar unggahan raksasa tidak memenuhi memori server.
 */
export async function bacaIsiTerbatas(permintaan: Request, nama: string, maks: number): Promise<Uint8Array> {
  const terlaluBesar = () =>
    buatGalat("BERKAS_TERLALU_BESAR", `${nama}: berkas terlalu besar (maksimal ${teksUkuranBerkas(maks)}).`);
  const panjang = Number(permintaan.headers.get("content-length") ?? "NaN");
  if (Number.isFinite(panjang) && panjang > maks) throw terlaluBesar();
  if (permintaan.body === null) throw buatGalat("VALIDASI_GAGAL", `${nama}: berkas kosong.`);
  const potongan: Uint8Array[] = [];
  let total = 0;
  const pembaca = permintaan.body.getReader();
  for (;;) {
    const { done, value } = await pembaca.read();
    if (done) break;
    total += value.byteLength;
    if (total > maks) {
      await pembaca.cancel();
      throw terlaluBesar();
    }
    potongan.push(value);
  }
  if (total === 0) throw buatGalat("VALIDASI_GAGAL", `${nama}: berkas kosong.`);
  const isi = new Uint8Array(total);
  let posisi = 0;
  for (const p of potongan) {
    isi.set(p, posisi);
    posisi += p.byteLength;
  }
  return isi;
}

/** Periksa isi terhadap batas: jenis dari isi, ekstensi nama cocok, dan ukuran. */
export function periksaIsiBerkas(nama: string, isi: Uint8Array, batas: BatasUnggah): TipeBerkasDb {
  if (isi.byteLength > batas.ukuranMaksimalByte) {
    throw buatGalat("BERKAS_TERLALU_BESAR", `${nama}: berkas terlalu besar (maksimal ${teksUkuranBerkas(batas.ukuranMaksimalByte)}).`);
  }
  const tipe = deteksiTipe(isi);
  if (tipe === null || !batas.tipeDiizinkan.includes(tipe) || !ekstensiCocok(nama, tipe)) {
    throw buatGalat("BERKAS_TIDAK_DIDUKUNG", `${nama}: jenis berkas tidak diterima. ${PESAN_JENIS}`);
  }
  return tipe;
}

export interface MasukanBerkas {
  jenis: TabelBerkas["jenis"];
  pesananId: string;
  nama: string;
  tipe: TipeBerkasDb;
  isi: Uint8Array;
  sekarang: Date;
  pengunggah: { stafId: string } | { tautanId: string; ip: string; perangkat: string | null };
}

/** Tulis isi berkas ke penyimpanan. Dipanggil sebelum transaksi agar transaksi tidak menunggu disk. */
export async function tulisIsi(
  isi: Uint8Array,
  sekarang: Date,
  penyimpanan: PenyimpananBerkas = penyimpananBerkas(),
): Promise<{ id: string; kunci: string; hash: Buffer }> {
  const id = randomUUID();
  const kunci = buatKunciSimpan(id, sekarang);
  await penyimpanan.simpan(kunci, isi);
  return { id, kunci, hash: createHash("sha256").update(isi).digest() };
}

/** Hapus isi yang sudah tertulis bila metadatanya gagal dicatat. */
export async function hapusIsiYatim(kunci: string, penyimpanan: PenyimpananBerkas = penyimpananBerkas()): Promise<void> {
  await penyimpanan.hapus(kunci).catch(() => undefined);
}

export async function catatBerkas(
  trx: Transaction<Basisdata>,
  m: MasukanBerkas,
  tertulis: { id: string; kunci: string; hash: Buffer },
): Promise<BarisBerkas> {
  const staf = "stafId" in m.pengunggah ? m.pengunggah.stafId : null;
  const tautan = "tautanId" in m.pengunggah ? m.pengunggah : null;
  return trx
    .insertInto("berkas")
    .values({
      id: tertulis.id,
      jenis: m.jenis,
      pesanan_id: m.pesananId,
      nama_asli: m.nama,
      tipe: m.tipe,
      ukuran_byte: m.isi.byteLength,
      hash_sha256: tertulis.hash,
      kunci_simpan: tertulis.kunci,
      tautan_id: tautan?.tautanId ?? null,
      alamat_ip: tautan?.ip ?? null,
      perangkat: tautan?.perangkat ?? null,
      dibuat_pada: m.sekarang,
      diubah_pada: m.sekarang,
      dibuat_oleh: staf,
      diubah_oleh: staf,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function daftarBerkasPesanan(db: Db, pesananId: string): Promise<BarisBerkas[]> {
  return db
    .selectFrom("berkas")
    .selectAll()
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "FILE_PELANGGAN")
    .orderBy("dibuat_pada", "desc")
    .orderBy("id", "desc")
    .execute();
}

/** Bentuk kontrak; `url` bertanda tangan untuk pelanggan, atau alamat sesi staf. */
export function keKontrak(b: BarisBerkas, url: "staf" | "bertanda", sekarang: Date = new Date()): Berkas {
  return {
    id: b.id,
    nama: b.nama_asli,
    tipe: b.tipe,
    ukuranByte: Number(b.ukuran_byte),
    url: url === "staf" ? `/api/v1/berkas/${b.id}` : buatUrlUnduh(b.id, sekarang),
    diunggahPada: waktuWib(b.dibuat_pada),
    sumber: b.tautan_id === null ? "STAF" : "PELANGGAN",
  };
}

export async function bacaBerkas(db: Db, id: string): Promise<BarisBerkas | undefined> {
  return db.selectFrom("berkas").selectAll().where("id", "=", id).executeTakeFirst();
}

/** Respons biner berkas dengan kepala aman: tidak ditebak tipenya, tidak dijalankan sebagai halaman, tidak di-cache. */
export async function responsIsiBerkas(
  b: BarisBerkas,
  penyimpanan: PenyimpananBerkas = penyimpananBerkas(),
): Promise<Response> {
  const isi = await penyimpanan.baca(b.kunci_simpan);
  const namaAscii = b.nama_asli.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(new Blob([isi as Uint8Array<ArrayBuffer>], { type: b.tipe }), {
    headers: {
      "Content-Type": b.tipe,
      "Content-Length": String(isi.byteLength),
      "Content-Disposition": `inline; filename="${namaAscii}"; filename*=UTF-8''${encodeURIComponent(b.nama_asli)}`,
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}
