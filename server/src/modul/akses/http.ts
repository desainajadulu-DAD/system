import { bacaKonfigurasi, bacaKunciDuaLangkah } from "@/umum/konfigurasi";
import { buatGalat } from "@/umum/galat";
import type { OpsiDuaLangkah } from "./dua-langkah";
import { catatAuditSementara } from "./jejak-sementara";
import type { OpsiSesi } from "./sesi";

/** Bantuan route handler modul akses. */

/** Opsi layanan sesi untuk server yang berjalan: masa sesi dari konfigurasi, audit ke pencatat sementara. */
export function opsiServer(): OpsiSesi {
  return { masaSesiHari: bacaKonfigurasi().masaSesiHari, catatAudit: catatAuditSementara };
}

/** Opsi endpoint dua langkah: opsi sesi ditambah kunci rahasia TOTP dari `DUA_LANGKAH_KUNCI`. */
export function opsiServerDuaLangkah(): OpsiDuaLangkah {
  return { ...opsiServer(), kunciRahasia: bacaKunciDuaLangkah() };
}

/** Cookie `Secure` di produksi (HTTPS); di komputer pengembang `http://localhost` tetap bisa dipakai. */
export function cookieWajibAman(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Baca isi JSON permintaan; isi yang bukan JSON dijawab `VALIDASI_GAGAL`, tidak menjadi galat internal. */
export async function bacaJson(permintaan: Request): Promise<unknown> {
  try {
    return await permintaan.json();
  } catch (galat) {
    throw buatGalat("VALIDASI_GAGAL", "Data yang dikirim tidak valid. Isi permintaan harus JSON.", { cause: galat });
  }
}

export const HEADER_TANPA_CACHE = { "Cache-Control": "no-store" } as const;
