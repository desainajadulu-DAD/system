"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type {
  DetailPembayaran,
  DetailRefund,
  PermintaanAjukanRefund,
  PermintaanBalik,
  PermintaanCatatPembayaran,
  PermintaanCatatTransferRefund,
  PermintaanVerifikasi,
} from "@/kontrak/pembayaran/kontrak";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriPembayaran, type BerkasBukti, type JenisBukti } from "./_data/repositori-pembayaran";

/**
 * Aksi server layar Pembayaran (TASK-042b). Pelaku selalu dibaca dari sesi, jadi hak akses dan aturan
 * "pencatat tidak boleh memverifikasi" (R07) tidak bisa dilewati dengan memanggil aksi langsung.
 * Server tetap pemeriksa akhir: versi data, kunci idempotensi, dan transisi sah.
 */

function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/pembayaran", "layout");
    revalidatePath("/pesanan", "layout");
    // Halaman yang disimpan untuk tombol kembali ikut dibuang agar antrean tidak menampilkan status lama.
    refresh();
  }
  return hasil;
}

export async function aksiVerifikasiPembayaran(id: string, isi: PermintaanVerifikasi): Promise<HasilApi<DetailPembayaran>> {
  return segarkan(await repositoriPembayaran().verifikasi(await wajibPelaku(), id, isi));
}

export async function aksiBalikPembayaran(id: string, isi: PermintaanBalik): Promise<HasilApi<DetailPembayaran>> {
  return segarkan(await repositoriPembayaran().balik(await wajibPelaku(), id, isi));
}

export async function aksiCatatPembayaran(pesananId: string, isi: PermintaanCatatPembayaran): Promise<HasilApi<DetailPembayaran>> {
  return segarkan(await repositoriPembayaran().catat(await wajibPelaku(), pesananId, isi));
}

/**
 * Mengirim foto bukti satu per satu. Di tahap DEMO hanya keterangan berkas (tipe dan ukuran) yang dikirim;
 * isi foto disimpan server setelah penyimpanan berkas tersedia (TASK-050, keputusan N56).
 */
export async function aksiUnggahBukti(jenis: JenisBukti, id: string, berkas: readonly BerkasBukti[]): Promise<HasilApi<{ jumlahBukti: number }>> {
  const pelaku = await wajibPelaku();
  const repo = repositoriPembayaran();
  let terakhir: HasilApi<{ jumlahBukti: number }> = { ok: true, status: 200, data: { jumlahBukti: 0 } };
  for (const b of berkas) {
    terakhir = await repo.unggahBukti(pelaku, jenis, id, b);
    if (!terakhir.ok) break;
  }
  return segarkan(terakhir);
}

export async function aksiAjukanRefund(pesananId: string, isi: PermintaanAjukanRefund): Promise<HasilApi<DetailRefund>> {
  return segarkan(await repositoriPembayaran().ajukanRefund(await wajibPelaku(), pesananId, isi));
}

export async function aksiCatatTransferRefund(id: string, isi: PermintaanCatatTransferRefund): Promise<HasilApi<DetailRefund>> {
  return segarkan(await repositoriPembayaran().catatTransferRefund(await wajibPelaku(), id, isi));
}
