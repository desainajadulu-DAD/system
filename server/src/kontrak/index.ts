import { kontrakAkses } from "@/kontrak/akses/kontrak";
import type { KontrakModul } from "@/kontrak/jenis";
import { kontrakKesehatan } from "@/kontrak/kesehatan/kontrak";

/**
 * Daftar semua kontrak modul. Modul baru wajib didaftarkan di sini agar ikut dites,
 * diekspor ke OpenAPI, dan datanya disalin ke Android (`npm run kontrak:ekspor`).
 */
export const DAFTAR_KONTRAK: readonly KontrakModul[] = [kontrakKesehatan, kontrakAkses];
