import { kontrakAbsensi } from "@/kontrak/absensi/kontrak";
import { kontrakAkses } from "@/kontrak/akses/kontrak";
import { kontrakAudit } from "@/kontrak/audit/kontrak";
import { kontrakBerkas } from "@/kontrak/berkas/kontrak";
import { kontrakDesain } from "@/kontrak/desain/kontrak";
import { kontrakDesainPelanggan } from "@/kontrak/desain-pelanggan/kontrak";
import { kontrakSpk } from "@/kontrak/spk/kontrak";
import { kontrakQc } from "@/kontrak/qc/kontrak";
import { kontrakSerahTerima } from "@/kontrak/serah-terima/kontrak";
import { kontrakDanaBelumTeridentifikasi } from "@/kontrak/dana-belum-teridentifikasi/kontrak";
import type { KontrakModul } from "@/kontrak/jenis";
import { kontrakKasir } from "@/kontrak/kasir/kontrak";
import { kontrakKasirLaporan } from "@/kontrak/kasir-laporan/kontrak";
import { kontrakKasirPelunasan } from "@/kontrak/kasir-pelunasan/kontrak";
import { kontrakKasirVoid } from "@/kontrak/kasir-void/kontrak";
import { kontrakInvoice } from "@/kontrak/invoice/kontrak";
import { kontrakKesehatan } from "@/kontrak/kesehatan/kontrak";
import { kontrakPengaturan } from "@/kontrak/pengaturan/kontrak";
import { kontrakPelanggan } from "@/kontrak/pelanggan/kontrak";
import { kontrakPenawaran } from "@/kontrak/penawaran/kontrak";
import { kontrakPengguna } from "@/kontrak/pengguna/kontrak";
import { kontrakPembayaran } from "@/kontrak/pembayaran/kontrak";
import { kontrakPesanan } from "@/kontrak/pesanan/kontrak";
import { kontrakPembatalanPesanan } from "@/kontrak/pembatalan-pesanan/kontrak";
import { kontrakPerubahanOrder } from "@/kontrak/perubahan-order/kontrak";
import { kontrakPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { kontrakMaster } from "@/kontrak/master/kontrak";
import { kontrakStatusPesanan } from "@/kontrak/status-pesanan/kontrak";
import { kontrakTautanPenawaran } from "@/kontrak/tautan-penawaran/kontrak";
import { kontrakToko } from "@/kontrak/toko/kontrak";
import { kontrakTokoStaf } from "@/kontrak/toko-staf/kontrak";
import { kontrakTokoPengaturan } from "@/kontrak/toko-pengaturan/kontrak";
import { kontrakMemberCrm } from "@/kontrak/member-crm/kontrak";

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
  kontrakKasir,
  kontrakKasirVoid,
  kontrakKasirLaporan,
  kontrakKasirPelunasan,
  kontrakAudit,
  kontrakToko,
  kontrakTokoStaf,
  kontrakTokoPengaturan,
  kontrakMemberCrm,
  kontrakStatusPesanan,
  kontrakMaster,
  kontrakPelanggan,
  kontrakPenawaran,
  kontrakTautanPenawaran,
  kontrakBerkas,
  kontrakPesanan,
  kontrakPembatalanPesanan,
  kontrakPerubahanOrder,
  kontrakPembayaran,
  kontrakDesain,
  kontrakDesainPelanggan,
  kontrakSpk,
  kontrakQc,
  kontrakSerahTerima,
  kontrakAbsensi,
  kontrakDanaBelumTeridentifikasi,
  kontrakInvoice,
];
