import { createCipheriv, createDecipheriv, randomBytes, randomInt } from "node:crypto";
import { hashToken } from "./token-sesi";

/**
 * Penyimpanan rahasia verifikasi dua langkah (TASK-012; AKS-03; NFR-03).
 *
 * - Rahasia TOTP harus bisa dibaca lagi untuk menghitung kode, jadi tidak bisa di-hash. Rahasia disimpan
 *   terenkripsi AES-256-GCM dengan kunci dari variabel lingkungan `DUA_LANGKAH_KUNCI`, sehingga bocornya isi
 *   basis data saja tidak cukup untuk membuat kode.
 * - Kode cadangan sekali pakai hanya disimpan sebagai hash SHA-256, sama seperti token sesi.
 */

const PANJANG_KUNCI = 32;
const PANJANG_IV = 12;
const PANJANG_TAG = 16;

/**
 * Jumlah kode cadangan per pendaftaran. PRD belum menyebut angkanya; 10 adalah nilai sementara
 * yang menunggu konfirmasi Owner (keputusan terbuka N22).
 */
export const JUMLAH_KODE_CADANGAN = 10;

/** Abjad kode cadangan (32 karakter) tanpa 0, 1, I, dan O yang mudah tertukar saat dibaca. */
const ABJAD_KODE_CADANGAN = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const PANJANG_KELOMPOK = 5;

/** Uraikan `DUA_LANGKAH_KUNCI` (32 byte dalam base64). Pesan galat tidak memuat nilai kuncinya. */
export function uraikanKunciDuaLangkah(nilai: string): Buffer {
  const kunci = Buffer.from(nilai.trim(), "base64");
  if (kunci.length !== PANJANG_KUNCI) {
    throw new Error("DUA_LANGKAH_KUNCI harus 32 byte acak dalam base64 (contoh: `openssl rand -base64 32`).");
  }
  return kunci;
}

/** Enkripsi rahasia TOTP. Hasil = IV (12 byte) + tag (16 byte) + data terenkripsi. */
export function enkripsiRahasia(kunci: Buffer, rahasia: Buffer): Buffer {
  const iv = randomBytes(PANJANG_IV);
  const sandi = createCipheriv("aes-256-gcm", kunci, iv);
  const isi = Buffer.concat([sandi.update(rahasia), sandi.final()]);
  return Buffer.concat([iv, sandi.getAuthTag(), isi]);
}

/** Buka rahasia TOTP. Melempar galat bila kunci salah atau data sudah diubah (tag GCM tidak cocok). */
export function dekripsiRahasia(kunci: Buffer, data: Buffer): Buffer {
  const iv = data.subarray(0, PANJANG_IV);
  const tag = data.subarray(PANJANG_IV, PANJANG_IV + PANJANG_TAG);
  const isi = data.subarray(PANJANG_IV + PANJANG_TAG);
  const buka = createDecipheriv("aes-256-gcm", kunci, iv);
  buka.setAuthTag(tag);
  return Buffer.concat([buka.update(isi), buka.final()]);
}

function kelompokAcak(): string {
  let hasil = "";
  for (let i = 0; i < PANJANG_KELOMPOK; i++) hasil += ABJAD_KODE_CADANGAN[randomInt(ABJAD_KODE_CADANGAN.length)];
  return hasil;
}

/** Kode cadangan baru berbentuk `XXXXX-XXXXX` (50 bit acak per kode), semuanya berbeda. */
export function buatKodeCadangan(): string[] {
  const kode = new Set<string>();
  while (kode.size < JUMLAH_KODE_CADANGAN) kode.add(`${kelompokAcak()}-${kelompokAcak()}`);
  return [...kode];
}

/** Hash kode cadangan setelah dinormalkan: huruf besar, tanpa spasi dan tanda hubung. */
export function hashKodeCadangan(kode: string): Buffer {
  return hashToken(kode.replace(/[\s-]/g, "").toUpperCase());
}
