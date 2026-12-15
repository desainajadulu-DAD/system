import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaPembayaranToko } from "@/kontrak/toko-pengaturan/kontrak";
import { samarkanRekening } from "@/modul/toko/pengaturan-toko";

/**
 * Rekening dan akun QRIS resmi tujuan pembayaran (TASK-036; BYR-03; keputusan N59).
 *
 * Sumbernya bagian `PEMBAYARAN` di pengaturan toko yang hanya bisa diubah Owner (TASK-134): satu rekening transfer dan
 * satu akun QRIS. Kodenya tetap (`TRANSFER`, `QRIS`) karena masing-masing hanya satu; label disalin ke pembayaran saat
 * dicatat sehingga perubahan rekening kemudian tidak mengubah catatan lama. Nomor rekening hanya tampil empat angka
 * terakhir. Bila belum diatur, daftarnya kosong dan pembayaran non-tunai belum bisa dicatat.
 */

export type KodeRekeningTujuan = "TRANSFER" | "QRIS";

export interface RekeningTujuan {
  id: KodeRekeningTujuan;
  metode: KodeRekeningTujuan;
  label: string;
}

export const PESAN_REKENING_BELUM_DIATUR = "Rekening dan QRIS resmi belum diatur Owner di pengaturan toko.";
export const PESAN_TRANSFER_BELUM_DIATUR = "Rekening transfer resmi belum diatur Owner. Pembayaran transfer belum bisa dicatat.";
export const PESAN_QRIS_BELUM_DIATUR = "QRIS resmi belum diatur Owner. Pembayaran QRIS belum bisa dicatat.";

const potong = (teks: string) => (teks.length <= 100 ? teks : `${teks.slice(0, 99)}…`);

/** Rekening tujuan resmi saat ini, urut transfer lalu QRIS. */
export async function bacaRekeningTujuan(db: Kysely<Basisdata> | Transaction<Basisdata>): Promise<RekeningTujuan[]> {
  const baris = await db.selectFrom("pengaturan_toko").select("nilai").where("bagian", "=", "PEMBAYARAN").executeTakeFirst();
  if (baris === undefined) return [];
  const nilai = skemaPembayaranToko.parse(baris.nilai);
  const hasil: RekeningTujuan[] = [];
  if (nilai.transfer !== null) {
    const t = nilai.transfer;
    hasil.push({
      id: "TRANSFER",
      metode: "TRANSFER",
      label: potong(`${t.bank} ${samarkanRekening(t.nomorRekening)} a.n. ${t.atasNama}`),
    });
  }
  if (nilai.qris !== null)
    hasil.push({
      id: "QRIS",
      metode: "QRIS",
      label: potong(`QRIS ${nilai.qris.namaMerchant}`),
    });
  return hasil;
}

/** Pesan bila metode non-tunai belum punya rekening resmi. */
export const pesanBelumDiatur = (metode: KodeRekeningTujuan): string =>
  metode === "TRANSFER" ? PESAN_TRANSFER_BELUM_DIATUR : PESAN_QRIS_BELUM_DIATUR;
