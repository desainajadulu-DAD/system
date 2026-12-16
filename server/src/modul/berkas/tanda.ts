import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * URL unduh bertanda tangan berumur pendek (TASK-050; keputusan N69).
 *
 * Token `idBerkas.kedaluwarsa.tanda` dengan tanda HMAC-SHA256 atas `idBerkas.kedaluwarsa`. Kunci dari `KUNCI_URL_BERKAS`
 * (32 byte, base64). Tanpa kunci itu server memakai kunci acak per proses: URL lama tidak berlaku setelah server
 * dimulai ulang, yang aman karena umurnya memang pendek. Siapa pun yang memegang URL bisa mengunduh sampai kedaluwarsa,
 * jadi URL hanya diberikan sesudah hak akses atau tautan pelanggan diperiksa.
 */

export const UMUR_URL_UNDUH_DETIK = 5 * 60;
const JALUR_UNDUH = "/api/v1/berkas/unduh";
const POLA_TOKEN = /^([0-9a-f-]{36})\.([0-9]{10})\.([A-Za-z0-9_-]{43})$/;
const WADAH = "dad:kunci-url-berkas";

function kunciTanda(env: Record<string, string | undefined> = process.env): Buffer {
  const nilai = env.KUNCI_URL_BERKAS?.trim();
  if (nilai !== undefined && nilai !== "") {
    const kunci = Buffer.from(nilai, "base64");
    if (kunci.length === 32) return kunci;
  }
  const wadah = globalThis as unknown as Record<typeof WADAH, Buffer | undefined>;
  wadah[WADAH] ??= randomBytes(32);
  return wadah[WADAH];
}

function tanda(isi: string): string {
  return createHmac("sha256", kunciTanda()).update(isi, "utf8").digest("base64url");
}

export function buatTokenUnduh(berkasId: string, sekarang: Date = new Date()): string {
  const kedaluwarsa = Math.floor(sekarang.getTime() / 1000) + UMUR_URL_UNDUH_DETIK;
  const isi = `${berkasId}.${String(kedaluwarsa)}`;
  return `${isi}.${tanda(isi)}`;
}

/** Alamat relatif unduhan; sama bentuknya dengan `url` berkas di kontrak (diawali `/api/v1/`). */
export function buatUrlUnduh(berkasId: string, sekarang: Date = new Date()): string {
  return `${JALUR_UNDUH}?t=${buatTokenUnduh(berkasId, sekarang)}`;
}

/** Id berkas bila token sah dan belum kedaluwarsa; `null` untuk token rusak, palsu, atau kedaluwarsa. */
export function periksaTokenUnduh(token: string, sekarang: Date = new Date()): string | null {
  const cocok = POLA_TOKEN.exec(token);
  if (cocok === null) return null;
  const [, id, kedaluwarsa, tandaKlien] = cocok;
  const harapan = Buffer.from(tanda(`${id}.${kedaluwarsa}`));
  const diberi = Buffer.from(tandaKlien);
  if (harapan.length !== diberi.length || !timingSafeEqual(harapan, diberi)) return null;
  return Number(kedaluwarsa) * 1000 > sekarang.getTime() ? id : null;
}
