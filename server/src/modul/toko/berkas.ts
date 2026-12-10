import type { ProfilToko } from "@/kontrak/toko/kontrak";

/**
 * Validasi berkas referensi dan bukti bayar di sisi pelanggan (TASK-130). Server tetap memeriksa
 * ulang isi berkas saat diunggah (TASK-050, NFR-03); pemeriksaan di sini hanya agar pelanggan
 * cepat tahu kesalahannya.
 */

/** Batas teknis keamanan server bila Owner belum mengatur batas ukuran (keputusan Claude, T-catatan). */
export const BATAS_TEKNIS_BYTE = 20 * 1024 * 1024;

const EKSTENSI_PER_TIPE: Partial<Record<string, readonly string[]>> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

export interface InfoBerkas {
  nama: string;
  tipe: string;
  ukuranByte: number;
}

export function teksUkuran(byte: number): string {
  if (byte >= 1024 * 1024) return `${String(Math.round((byte / (1024 * 1024)) * 10) / 10).replace(".", ",")} MB`;
  return `${String(Math.max(1, Math.round(byte / 1024)))} KB`;
}

export function periksaBerkas(
  daftar: readonly InfoBerkas[],
  batas: ProfilToko["batasUnggah"],
): { nama: string; pesan: string }[] {
  if (daftar.length > batas.jumlahMaksimal) {
    return [{ nama: "", pesan: `Maksimal ${String(batas.jumlahMaksimal)} berkas.` }];
  }
  const maks = Math.min(batas.ukuranMaksimalByte ?? BATAS_TEKNIS_BYTE, BATAS_TEKNIS_BYTE);
  const galat: { nama: string; pesan: string }[] = [];
  for (const b of daftar) {
    const ekstensi = b.nama.includes(".") ? (b.nama.split(".").pop() ?? "").toLowerCase() : "";
    const ekstensiSah = EKSTENSI_PER_TIPE[b.tipe];
    if (!batas.tipeDiizinkan.includes(b.tipe) || ekstensiSah === undefined || !ekstensiSah.includes(ekstensi)) {
      galat.push({ nama: b.nama, pesan: `${b.nama}: jenis berkas tidak diterima. Gunakan JPG, PNG, WEBP, atau PDF.` });
    } else if (b.ukuranByte <= 0) {
      galat.push({ nama: b.nama, pesan: `${b.nama}: berkas kosong.` });
    } else if (b.ukuranByte > maks) {
      galat.push({ nama: b.nama, pesan: `${b.nama}: berkas terlalu besar (maksimal ${teksUkuran(maks)}).` });
    }
  }
  return galat;
}
