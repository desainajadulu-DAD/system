import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { GalatKonfigurasi } from "@/umum/konfigurasi";

/**
 * TOTP (RFC 6238: HMAC-SHA1, 30 detik, 6 angka) dengan `node:crypto` bawaan, tanpa dependensi tambahan.
 * Cocok dengan Google Authenticator, Microsoft Authenticator, dan aplikasi autentikator lain.
 */

const PERIODE_DETIK = 30;
const DIGIT = 6;
/** Toleransi selisih jam HP: satu langkah (30 detik) sebelum dan sesudah. */
const TOLERANSI_LANGKAH = 1;
const PENERBIT = "Desain Aja Dulu";
export const PANJANG_RAHASIA = 20;

export function langkahDari(waktuMs: number): number {
  return Math.floor(waktuMs / 1000 / PERIODE_DETIK);
}

export function kodeTotp(rahasia: Buffer, langkah: number): string {
  const pesan = Buffer.alloc(8);
  pesan.writeBigUInt64BE(BigInt(langkah));
  const hmac = createHmac("sha1", rahasia).update(pesan).digest();
  const geser = hmac[hmac.length - 1] & 0x0f;
  const angka = hmac.readUInt32BE(geser) & 0x7fffffff;
  return String(angka % 10 ** DIGIT).padStart(DIGIT, "0");
}

/**
 * Langkah waktu kode yang cocok, atau `null`. Kode dengan langkah sama atau lebih lama dari
 * `langkahTerakhir` ditolak agar kode yang pernah dipakai tidak bisa dipakai lagi.
 */
export function cocokkanTotp(
  rahasia: Buffer,
  kode: string,
  waktuMs: number,
  langkahTerakhir: number | null,
): number | null {
  const sekarang = langkahDari(waktuMs);
  const masukan = Buffer.from(kode);
  let cocok: number | null = null;
  for (let selisih = -TOLERANSI_LANGKAH; selisih <= TOLERANSI_LANGKAH; selisih++) {
    const langkah = sekarang + selisih;
    const harapan = Buffer.from(kodeTotp(rahasia, langkah));
    // Semua langkah diperiksa dengan perbandingan waktu tetap, tanpa berhenti lebih awal.
    if (masukan.length === harapan.length && timingSafeEqual(masukan, harapan)) cocok ??= langkah;
  }
  if (cocok === null || (langkahTerakhir !== null && cocok <= langkahTerakhir)) return null;
  return cocok;
}

const ABJAD_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Base32 RFC 4648 tanpa `=`, bentuk rahasia yang dibaca aplikasi autentikator. */
export function base32(data: Buffer): string {
  let hasil = "";
  let nilai = 0;
  let bit = 0;
  for (const bait of data) {
    nilai = (nilai << 8) | bait;
    bit += 8;
    while (bit >= 5) {
      hasil += ABJAD_BASE32[(nilai >>> (bit - 5)) & 31];
      bit -= 5;
    }
  }
  if (bit > 0) hasil += ABJAD_BASE32[(nilai << (5 - bit)) & 31];
  return hasil;
}

/** Kebalikan {@link base32}; huruf di luar abjad base32 ditolak. */
export function dariBase32(teks: string): Buffer {
  const hasil: number[] = [];
  let nilai = 0;
  let bit = 0;
  for (const huruf of teks.toUpperCase()) {
    const indeks = ABJAD_BASE32.indexOf(huruf);
    if (indeks < 0) throw new Error("Teks base32 tidak valid.");
    nilai = ((nilai << 5) | indeks) & 0xffff;
    bit += 5;
    if (bit >= 8) {
      hasil.push((nilai >>> (bit - 8)) & 0xff);
      bit -= 8;
    }
  }
  return Buffer.from(hasil);
}

/** Isi kode QR pendaftaran. Label memakai nama akun, bukan nomor HP. */
export function uriOtpauth(rahasia: Buffer, namaAkun: string): string {
  const penerbit = encodeURIComponent(PENERBIT);
  const label = `${penerbit}:${encodeURIComponent(namaAkun)}`;
  return `otpauth://totp/${label}?secret=${base32(rahasia)}&issuer=${penerbit}&algorithm=SHA1&digits=${String(DIGIT)}&period=${String(PERIODE_DETIK)}`;
}

/** Kunci enkripsi rahasia TOTP dari `KUNCI_RAHASIA_TOTP` (32 byte acak, base64). Nilainya tidak pernah ditampilkan. */
export function bacaKunciTotp(env: Record<string, string | undefined> = process.env): Buffer {
  const nilai = env.KUNCI_RAHASIA_TOTP;
  if (nilai === undefined || nilai === "") {
    throw new GalatKonfigurasi("Konfigurasi server tidak valid: KUNCI_RAHASIA_TOTP wajib diisi.");
  }
  const kunci = Buffer.from(nilai, "base64");
  if (kunci.length !== 32)
    throw new GalatKonfigurasi("Konfigurasi server tidak valid: KUNCI_RAHASIA_TOTP harus 32 byte (base64).");
  return kunci;
}

const PANJANG_IV = 12;
const PANJANG_TAG = 16;

/** AES-256-GCM; `pemilik` (id akun) ikut diautentikasi sehingga rahasia tidak bisa dipindah ke akun lain. */
export function enkripsiRahasia(kunci: Buffer, rahasia: Buffer, pemilik: string): Buffer {
  const iv = randomBytes(PANJANG_IV);
  const sandi = createCipheriv("aes-256-gcm", kunci, iv).setAAD(Buffer.from(pemilik));
  const isi = Buffer.concat([sandi.update(rahasia), sandi.final()]);
  return Buffer.concat([iv, sandi.getAuthTag(), isi]);
}

export function dekripsiRahasia(kunci: Buffer, data: Buffer, pemilik: string): Buffer {
  const iv = data.subarray(0, PANJANG_IV);
  const tag = data.subarray(PANJANG_IV, PANJANG_IV + PANJANG_TAG);
  const buka = createDecipheriv("aes-256-gcm", kunci, iv).setAAD(Buffer.from(pemilik)).setAuthTag(tag);
  return Buffer.concat([buka.update(data.subarray(PANJANG_IV + PANJANG_TAG)), buka.final()]);
}

/** Huruf dan angka tanpa yang mudah tertukar (I, O, 0, 1). */
const ABJAD_CADANGAN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const JUMLAH_KODE_CADANGAN = 10;

export function buatKodeCadangan(): string {
  const huruf = Array.from({ length: 8 }, () => ABJAD_CADANGAN[randomInt(ABJAD_CADANGAN.length)]).join("");
  return `${huruf.slice(0, 4)}-${huruf.slice(4)}`;
}

/** Kode cadangan acak 40 bit dan sekali pakai, jadi SHA-256 cukup (tidak perlu Argon2). */
export function hashKodeCadangan(kode: string): Buffer {
  return createHash("sha256").update(kode.toUpperCase().replace(/-/g, ""), "utf8").digest();
}
