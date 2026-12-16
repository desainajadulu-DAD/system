import type { StatusDesainDb, StatusVersiDesainDb } from "@/db/skema";
import type { KodeTindakanDesain, TabAntreanDesain } from "@/kontrak/desain/kontrak";

/**
 * Aturan murni pekerjaan desain (TASK-051; DSN-02 sampai DSN-05; keputusan N63 dan N71). Tanpa basis data.
 */

export type JalurDesain = "CETAK" | "PROYEK";

/**
 * Butir cek file siap cetak (DSN-05). Nama butir dari PRD; angka sasarannya (resolusi dpi, batas potong mm) belum
 * ditetapkan Owner, jadi keterangan dibiarkan kosong dan tidak dikarang (N71).
 */
export const BUTIR_CEK_SIAP_CETAK: readonly { kode: string; label: string; keterangan: string | null }[] = [
  { kode: "UKURAN", label: "Ukuran sesuai pesanan", keterangan: null },
  { kode: "RESOLUSI", label: "Resolusi cukup untuk dicetak", keterangan: null },
  { kode: "MODE_WARNA", label: "Mode warna untuk cetak", keterangan: null },
  { kode: "BATAS_POTONG", label: "Batas potong (bleed) ada", keterangan: null },
];

/** Tab antrean per status; desain final tidak masuk antrean mana pun. */
export const TAB_DESAIN: Record<StatusDesainDb, TabAntreanDesain | null> = {
  DIKERJAKAN: "DIKERJAKAN",
  MENUNGGU_PERSETUJUAN: "MENUNGGU_PELANGGAN",
  REVISI_DIMINTA: "REVISI_MASUK",
  DISETUJUI: "CEK_SIAP_CETAK",
  FINAL: null,
};

export const STATUS_UNTUK_TAB: Record<TabAntreanDesain, StatusDesainDb> = {
  DIKERJAKAN: "DIKERJAKAN",
  MENUNGGU_PELANGGAN: "MENUNGGU_PERSETUJUAN",
  REVISI_MASUK: "REVISI_DIMINTA",
  CEK_SIAP_CETAK: "DISETUJUI",
};

export interface HitungRevisi {
  dipakai: number;
  jatah: number | null;
  diAtasJatah: boolean;
  menungguBiayaTambahan: boolean;
}

/**
 * Revisi terpakai = versi yang diminta direvisi pelanggan (DSN-03). Jatah dari versi penawaran yang berlaku di pesanan;
 * biaya tambahan revisi disetujui lewat perubahan order yang menaikkan jatah itu, sehingga revisi di atas jatah
 * menunggu sampai jatahnya cukup. Jatah kosong berarti tidak ada batas yang bisa dihitung.
 */
export function hitungRevisi(statusVersi: readonly StatusVersiDesainDb[], jatah: number | null, status: StatusDesainDb): HitungRevisi {
  const dipakai = statusVersi.filter((s) => s === "REVISI_DIMINTA").length;
  const diAtasJatah = jatah !== null && dipakai > jatah;
  return { dipakai, jatah, diAtasJatah, menungguBiayaTambahan: diAtasJatah && status === "REVISI_DIMINTA" };
}

export const LABEL_TINDAKAN_DESAIN: Record<KodeTindakanDesain, string> = {
  UNGGAH_DRAF: "Unggah draf",
  KIRIM_KE_PELANGGAN: "Kirim ke pelanggan",
  MULAI_REVISI: "Mulai revisi",
  TANDAI_SIAP_CETAK: "Tandai siap cetak",
};

export interface KeadaanDesain {
  status: StatusDesainDb;
  kelola: boolean;
  /** Versi terbaru, bila ada. */
  terbaru: { status: StatusVersiDesainDb; jumlahBerkas: number; jumlahDirencanakan: number } | null;
  menungguBiayaTambahan: boolean;
  /** Pekerjaan pesanan sudah tidak di tahap desain (dibatalkan atau dipindah); semua tindakan dibekukan. */
  bekukan: boolean;
}

function tindakan(kode: KodeTindakanDesain, alasan: string | null) {
  return { kode, label: LABEL_TINDAKAN_DESAIN[kode], boleh: alasan === null, alasanTidakBoleh: alasan };
}

/** Daftar tindakan untuk peran pelaku; peran yang hanya melihat mendapat daftar kosong (N63 c). */
export function susunTindakanDesain(k: KeadaanDesain): ReturnType<typeof tindakan>[] {
  if (!k.kelola) return [];
  const beku = k.bekukan ? "Pesanan ini sudah tidak di tahap desain." : null;
  switch (k.status) {
    case "DIKERJAKAN": {
      const draf = k.terbaru?.status === "DRAF" ? k.terbaru : null;
      const unggah = draf !== null && draf.jumlahBerkas >= draf.jumlahDirencanakan ? "Semua berkas versi ini sudah terunggah." : null;
      const kirim =
        draf === null
          ? "Unggah draf dulu sebelum dikirim ke pelanggan."
          : draf.jumlahBerkas < draf.jumlahDirencanakan
            ? `Baru ${String(draf.jumlahBerkas)} dari ${String(draf.jumlahDirencanakan)} berkas terunggah.`
            : null;
      return [tindakan("UNGGAH_DRAF", beku ?? unggah), tindakan("KIRIM_KE_PELANGGAN", beku ?? kirim)];
    }
    case "REVISI_DIMINTA":
      return [
        tindakan(
          "MULAI_REVISI",
          beku ?? (k.menungguBiayaTambahan ? "Revisi ini melebihi jatah. Tunggu biaya tambahan disetujui pelanggan lewat perubahan order." : null),
        ),
      ];
    case "DISETUJUI":
      return [tindakan("TANDAI_SIAP_CETAK", beku)];
    case "MENUNGGU_PERSETUJUAN":
    case "FINAL":
      return [];
  }
}

/** Status pekerjaan pesanan yang masih termasuk tahap desain. */
export const STATUS_PEKERJAAN_DESAIN: readonly string[] = ["PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN"];

export function bacaKursor(kursor: string | undefined): number | null {
  if (kursor === undefined) return 0;
  const m = /^o(\d{1,6})$/.exec(kursor);
  return m === null ? null : Number(m[1]);
}

export const buatKursor = (posisi: number): string => `o${String(posisi)}`;
