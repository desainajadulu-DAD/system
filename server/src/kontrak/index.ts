import { kontrakAkses } from "@/kontrak/akses/kontrak";
import { kontrakJejakAudit } from "@/kontrak/jejak-audit/kontrak";
import { kontrakKatalog } from "@/kontrak/katalog/kontrak";
import type { KontrakModul } from "@/kontrak/jenis";
import { kontrakKesehatan } from "@/kontrak/kesehatan/kontrak";
import { kontrakMasterProduk } from "@/kontrak/master-produk/kontrak";
import { kontrakPengaturan } from "@/kontrak/pengaturan/kontrak";
import { kontrakPengguna } from "@/kontrak/pengguna/kontrak";
import { kontrakPersetujuan } from "@/kontrak/persetujuan/kontrak";

/**
 * Daftar semua kontrak modul. Modul baru wajib didaftarkan di sini agar ikut dites,
 * diekspor ke OpenAPI, dan datanya disalin ke Android (`npm run kontrak:ekspor`).
 */
export const DAFTAR_KONTRAK: readonly KontrakModul[] = [
  kontrakKesehatan,
  kontrakAkses,
  kontrakPengguna,
  kontrakPengaturan,
  kontrakPersetujuan,
  kontrakJejakAudit,
  kontrakKatalog,
  kontrakMasterProduk,
];
