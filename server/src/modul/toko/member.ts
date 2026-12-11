import type { AkunToko, PersetujuanKomunikasi } from "@/kontrak/toko/kontrak";
import { GalatToko } from "./galat";

/**
 * Aturan tampilan dan persetujuan member (TASK-131). Perhitungan poin dari transaksi tidak ada di
 * sini: poin terbit di server (TASK-137) setelah aturan program diatur admin.
 */

type ProgramMember = AkunToko["program"];
type Tier = ProgramMember["tier"][number];

/** Mengubah persetujuan promosi; hanya kanal yang nilainya berubah yang dicatat waktu dan sumbernya. */
export function ubahPersetujuan(
  akun: AkunToko,
  permintaan: { promosiWhatsapp: boolean; promosiEmail: boolean },
  waktu: Date,
): PersetujuanKomunikasi {
  if (permintaan.promosiEmail && akun.pelanggan.email === null) {
    throw new GalatToko("VALIDASI_GAGAL", "Isi alamat email dulu sebelum mengaktifkan promosi lewat email.");
  }
  const pada = waktu.toISOString();
  const ubah = (lama: PersetujuanKomunikasi["promosiWhatsapp"], aktif: boolean) =>
    lama.aktif === aktif ? lama : { aktif, diubahPada: pada, sumber: "AKUN" as const };
  return {
    promosiWhatsapp: ubah(akun.persetujuan.promosiWhatsapp, permintaan.promosiWhatsapp),
    promosiEmail: ubah(akun.persetujuan.promosiEmail, permintaan.promosiEmail),
  };
}

/** Tier berikutnya dan kekurangan belanja; `null` bila program belum aktif atau ambang belum diatur. */
export function progresTier(program: ProgramMember): { berikut: Tier | null; kurangRp: number | null } {
  if (!program.aktif) return { berikut: null, kurangRp: null };
  const berikut = program.tier
    .filter((t): t is Tier & { minimalBelanjaRp: number } => t.minimalBelanjaRp !== null)
    .filter((t) => t.minimalBelanjaRp > program.belanjaTerhitungRp)
    .sort((a, b) => a.minimalBelanjaRp - b.minimalBelanjaRp)
    .at(0);
  return berikut === undefined
    ? { berikut: null, kurangRp: null }
    : { berikut, kurangRp: berikut.minimalBelanjaRp - program.belanjaTerhitungRp };
}
