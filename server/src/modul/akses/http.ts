import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { buatGalat } from "@/umum/galat";
import { periksaSesi, type SesiAktif } from "./sesi";

/**
 * Pembantu HTTP untuk sesi (TASK-011; PRD 8.2):
 * Android mengirim token di header `Authorization: Bearer <token>`, web memakai cookie `httpOnly`.
 */

export const NAMA_COOKIE_SESI = "dad_sesi";

/** Token dari header Bearer (Android) atau cookie sesi (web); `null` bila tidak ada. */
export function ambilToken(permintaan: Request): string | null {
  const otorisasi = permintaan.headers.get("authorization");
  const bearer = otorisasi ? /^Bearer\s+(\S+)$/i.exec(otorisasi.trim()) : null;
  if (bearer) return bearer[1];

  const cookie = permintaan.headers.get("cookie") ?? "";
  for (const bagian of cookie.split(";")) {
    const [nama, ...nilai] = bagian.trim().split("=");
    if (nama === NAMA_COOKIE_SESI && nilai.length > 0) {
      const token = nilai.join("=");
      return token === "" ? null : token;
    }
  }
  return null;
}

const atributCookie = (): string =>
  `Path=/; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

/** Header `Set-Cookie` untuk sesi baru; berlaku sampai sesi kedaluwarsa. */
export function cookieSesi(token: string, kedaluwarsa: string): string {
  return `${NAMA_COOKIE_SESI}=${token}; Expires=${new Date(kedaluwarsa).toUTCString()}; ${atributCookie()}`;
}

/** Header `Set-Cookie` yang menghapus cookie sesi. */
export function hapusCookieSesi(): string {
  return `${NAMA_COOKIE_SESI}=; Max-Age=0; ${atributCookie()}`;
}

/** Wajib login; tanpa token dianggap sesi berakhir. */
export async function wajibSesi(db: Kysely<Basisdata>, permintaan: Request): Promise<SesiAktif> {
  const token = ambilToken(permintaan);
  if (token === null) throw buatGalat("SESI_KEDALUWARSA");
  return periksaSesi(db, token);
}

/**
 * Hanya Owner (keputusan N16: kelola akun hanya Owner).
 * Pemeriksa hak akses umum per endpoint dibuat di TASK-013 dan menggantikan fungsi ini.
 */
export async function wajibOwner(db: Kysely<Basisdata>, permintaan: Request): Promise<SesiAktif> {
  const sesi = await wajibSesi(db, permintaan);
  if (sesi.respons.pengguna.peran !== "OWNER") throw buatGalat("AKSES_DITOLAK");
  return sesi;
}

/** Isi JSON permintaan; isi kosong dibaca sebagai `{}` agar skema yang memberi pesan galatnya. */
export async function bacaJson(permintaan: Request): Promise<unknown> {
  const teks = await permintaan.text();
  if (teks.trim() === "") return {};
  try {
    return JSON.parse(teks) as unknown;
  } catch (galat) {
    throw buatGalat("VALIDASI_GAGAL", "Isi permintaan harus JSON.", {
      cause: galat,
    });
  }
}

export const TANPA_CACHE = { "Cache-Control": "no-store" } as const;
