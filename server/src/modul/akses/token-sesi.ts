import { createHash, randomBytes } from "node:crypto";

/**
 * Token sesi dan tantangan (PRD 8.2; NFR-03).
 *
 * Token = 32 byte acak dalam base64url (43 karakter). Basis data hanya menyimpan SHA-256-nya, jadi
 * bocornya isi basis data tidak memberi siapa pun token yang bisa dipakai.
 * Android mengirim token di header `Authorization: Bearer …`; web memakai cookie `httpOnly`.
 */

export const NAMA_COOKIE_SESI = "dad_sesi";

export function buatToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

/** Ambil token dari header `Authorization: Bearer` (Android) atau cookie sesi (web). */
export function ambilTokenDariPermintaan(permintaan: Request): string | null {
  const otorisasi = permintaan.headers.get("authorization");
  if (otorisasi !== null) {
    const cocok = /^Bearer\s+(\S+)$/i.exec(otorisasi.trim());
    return cocok?.[1] ?? null;
  }
  const cookie = permintaan.headers.get("cookie");
  if (cookie === null) return null;
  for (const bagian of cookie.split(";")) {
    const [nama, ...nilai] = bagian.trim().split("=");
    if (nama === NAMA_COOKIE_SESI) {
      const token = nilai.join("=");
      return token === "" ? null : token;
    }
  }
  return null;
}

/**
 * Nilai header `Set-Cookie` untuk sesi web: `httpOnly` agar tidak terbaca JavaScript, `SameSite=Lax`
 * agar tidak terkirim oleh formulir situs lain, dan `Secure` di produksi (HTTPS saja, NFR-03).
 */
export function cookieSesi(token: string, kedaluwarsa: Date, aman: boolean): string {
  const bagian = [
    `${NAMA_COOKIE_SESI}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Expires=${kedaluwarsa.toUTCString()}`,
  ];
  if (aman) bagian.push("Secure");
  return bagian.join("; ");
}

/** Hapus cookie sesi di peramban (setelah keluar). */
export function cookieHapusSesi(aman: boolean): string {
  const bagian = [`${NAMA_COOKIE_SESI}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (aman) bagian.push("Secure");
  return bagian.join("; ");
}
