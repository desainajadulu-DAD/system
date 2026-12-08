import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * TOTP (Time-based One-Time Password, RFC 6238) untuk verifikasi dua langkah Owner dan Manager
 * (TASK-012; AKS-03). Parameter mengikuti bawaan aplikasi autentikator umum (Google Authenticator,
 * Microsoft Authenticator): HMAC-SHA1, 6 angka, langkah 30 detik.
 */

const DIGIT = 6;
const LAMA_LANGKAH_DETIK = 30;
/**
 * Toleransi selisih jam HP: satu langkah (30 detik) ke belakang dan ke depan, sesuai saran RFC 6238 bagian 5.2.
 * Bukan angka bisnis; nilai teknis standar TOTP.
 */
const TOLERANSI_LANGKAH = 1;
/** Nama penerbit yang tampil di aplikasi autentikator. */
const PENERBIT = "Desain Aja Dulu";

const ABJAD_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Rahasia TOTP baru: 20 byte acak (160 bit, panjang yang disarankan RFC 4226). */
export function buatRahasiaTotp(): Buffer {
  return randomBytes(20);
}

/** Base32 (RFC 4648) tanpa `=`, bentuk rahasia yang dibaca aplikasi autentikator. */
export function enkodeBase32(data: Buffer): string {
  let hasil = "";
  let bit = 0;
  let nilai = 0;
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

/** Kebalikan `enkodeBase32`; spasi, `=`, dan huruf kecil diterima karena kunci manual ditampilkan berkelompok. */
export function dekodeBase32(teks: string): Buffer {
  const bersih = teks.replace(/[\s=]/g, "").toUpperCase();
  const hasil: number[] = [];
  let bit = 0;
  let nilai = 0;
  for (const huruf of bersih) {
    const indeks = ABJAD_BASE32.indexOf(huruf);
    if (indeks === -1) throw new Error("Teks base32 memuat karakter yang tidak sah.");
    nilai = ((nilai << 5) | indeks) & 0xffff;
    bit += 5;
    if (bit >= 8) {
      hasil.push((nilai >>> (bit - 8)) & 0xff);
      bit -= 8;
    }
  }
  return Buffer.from(hasil);
}

/** Nomor langkah waktu TOTP untuk suatu saat (jumlah 30 detik sejak 1 Januari 1970 UTC). */
export function langkahWaktu(waktu: Date): number {
  return Math.floor(waktu.getTime() / 1000 / LAMA_LANGKAH_DETIK);
}

/** Kode 6 angka untuk satu langkah waktu (HOTP RFC 4226 dengan penghitung = langkah waktu). */
export function kodeTotp(rahasia: Buffer, langkah: number): string {
  const penghitung = Buffer.alloc(8);
  penghitung.writeBigUInt64BE(BigInt(langkah));
  const hmac = createHmac("sha1", rahasia).update(penghitung).digest();
  const geser = hmac[hmac.length - 1] & 0x0f;
  const angka = (hmac.readUInt32BE(geser) & 0x7fffffff) % 10 ** DIGIT;
  return angka.toString().padStart(DIGIT, "0");
}

/**
 * Cari langkah waktu yang kodenya sama dengan `kode` di sekitar `sekarang`.
 * Langkah yang tidak lebih baru dari `langkahTerakhir` dilewati, sehingga satu kode tidak bisa dipakai dua kali.
 * Mengembalikan nomor langkah yang cocok (untuk disimpan sebagai langkah terakhir), atau `null`.
 */
export function cariLangkahCocok(
  rahasia: Buffer,
  kode: string,
  sekarang: Date,
  langkahTerakhir: number | null,
): number | null {
  if (!/^\d{6}$/.test(kode)) return null;
  const masukan = Buffer.from(kode, "utf8");
  const tengah = langkahWaktu(sekarang);
  let cocok: number | null = null;
  // Semua langkah di jendela selalu dihitung (tanpa berhenti lebih awal) agar lama jawaban tidak membocorkan apa pun.
  for (let langkah = tengah - TOLERANSI_LANGKAH; langkah <= tengah + TOLERANSI_LANGKAH; langkah++) {
    const sama = timingSafeEqual(Buffer.from(kodeTotp(rahasia, langkah), "utf8"), masukan);
    if (sama && cocok === null && (langkahTerakhir === null || langkah > langkahTerakhir)) cocok = langkah;
  }
  return cocok;
}

/**
 * URI `otpauth://` (format Key URI Google Authenticator) yang dijadikan kode QR oleh layar pendaftaran.
 * `namaAkun` memakai nama pengguna agar mudah dikenali di aplikasi autentikator.
 */
export function uriOtpauth({ rahasia, namaAkun }: { rahasia: Buffer; namaAkun: string }): string {
  const label = `${encodeURIComponent(PENERBIT)}:${encodeURIComponent(namaAkun)}`;
  const parameter = new URLSearchParams({
    secret: enkodeBase32(rahasia),
    issuer: PENERBIT,
    algorithm: "SHA1",
    digits: String(DIGIT),
    period: String(LAMA_LANGKAH_DETIK),
  });
  // URLSearchParams mengubah spasi menjadi `+`; aplikasi autentikator mengharapkan `%20`.
  return `otpauth://totp/${label}?${parameter.toString().replace(/\+/g, "%20")}`;
}
