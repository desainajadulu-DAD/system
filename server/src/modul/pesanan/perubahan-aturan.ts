import { labelStatus, type StatusPesanan } from "@/komponen/status-pesanan";
import type { StatusPerubahan, TindakanPerubahan } from "@/kontrak/perubahan-order/kontrak";

/**
 * Aturan murni permintaan perubahan order (TASK-043b; PSN-06; SOP 03 bagian 12; keputusan N66), dipakai server dan
 * sumber data contoh web.
 *
 * - Perubahan hanya untuk pesanan yang sudah disetujui dan belum lewat produksi: `MENUNGGU_DP`, `PROSES_DESAIN`,
 *   `PRODUKSI`. Sesudah itu (QC, serah terima, selesai) barang sudah jadi; perubahan menjadi pesanan baru.
 * - Status dibaca dari kolom permintaan, status versi revisi, dan status persetujuannya; tidak disimpan dua kali.
 * - N66: setiap perubahan order butuh keputusan Owner. Owner yang menerapkan sendiri dianggap memutuskan (N29);
 *   peran lain mengajukan ke antrean persetujuan lalu menerapkan setelah disetujui.
 */

type JalurPekerjaan = "CETAK" | "PROYEK";
type StatusVersi = "DRAF" | "TERKIRIM" | "DISETUJUI" | "DITOLAK" | "KEDALUWARSA";
type StatusPersetujuan = "MENUNGGU" | "DISETUJUI" | "DITOLAK";

const NAMA_JALUR: Record<JalurPekerjaan, string> = { CETAK: "Cetak", PROYEK: "Proyek" };
export const STATUS_BOLEH_UBAH: readonly StatusPesanan[] = ["MENUNGGU_DP", "PROSES_DESAIN", "PRODUKSI"];
export const STATUS_PERUBAHAN_TUTUP: readonly StatusPerubahan[] = ["DITERAPKAN", "DIBATALKAN"];

export interface KeadaanPerubahan {
  dibatalkan: boolean;
  diterapkan: boolean;
  dinilai: boolean;
  /** Status versi revisi; `TERKIRIM` yang sudah lewat masa berlaku dikirim sebagai `KEDALUWARSA`. */
  statusVersi: StatusVersi | null;
  statusPersetujuan: StatusPersetujuan | null;
}

export function statusPerubahan(k: KeadaanPerubahan): StatusPerubahan {
  if (k.dibatalkan) return "DIBATALKAN";
  if (k.diterapkan) return "DITERAPKAN";
  if (k.statusPersetujuan !== null) {
    return { MENUNGGU: "MENUNGGU_OWNER", DISETUJUI: "SIAP_DITERAPKAN", DITOLAK: "DITOLAK_OWNER" }[k.statusPersetujuan] as StatusPerubahan;
  }
  if (k.statusVersi !== null) {
    const peta: Record<StatusVersi, StatusPerubahan> = {
      DRAF: "MENYIAPKAN_REVISI",
      TERKIRIM: "MENUNGGU_PELANGGAN",
      DISETUJUI: "DISETUJUI_PELANGGAN",
      DITOLAK: "DITOLAK_PELANGGAN",
      KEDALUWARSA: "KEDALUWARSA",
    };
    return peta[k.statusVersi];
  }
  return k.dinilai ? "DINILAI" : "DICATAT";
}

/** Alasan pesanan tidak bisa diubah lagi, atau `null` bila masih bisa. */
export function alasanPesananTidakBolehUbah(status: StatusPesanan, pekerjaan: readonly { jalur: JalurPekerjaan; status: StatusPesanan }[]): string | null {
  if (!STATUS_BOLEH_UBAH.includes(status)) {
    return `Pesanan berstatus ${labelStatus(status)} tidak bisa diubah. Perubahan order hanya sampai tahap produksi.`;
  }
  const lewat = pekerjaan.find((p) => p.status !== "DIBATALKAN" && !STATUS_BOLEH_UBAH.includes(p.status));
  if (lewat !== undefined) {
    return `Pekerjaan ${NAMA_JALUR[lewat.jalur]} sudah di tahap ${labelStatus(lewat.status)}. Perubahan order hanya sampai tahap produksi.`;
  }
  return null;
}

export interface HakPerubahan {
  /** Mencatat, membuat revisi, mengajukan, menerapkan, membatalkan (hak kelola pesanan: Owner, Manager, Admin). */
  kelola: boolean;
  /** Menilai dampak: hak kelola pesanan, atau Desainer untuk Jalur Cetak dan tim produksi untuk Jalur Proyek. */
  menilai: boolean;
  owner: boolean;
}

export interface DaftarTindakan {
  tindakan: TindakanPerubahan[];
  tindakanTertahan: { tindakan: TindakanPerubahan; alasan: string }[];
}

/** Tindakan untuk pelaku pada permintaan dengan `status`; `alasanPesanan` dari {@link alasanPesananTidakBolehUbah}. */
export function tindakanPerubahan(status: StatusPerubahan, hak: HakPerubahan, alasanPesanan: string | null): DaftarTindakan {
  const hasil: DaftarTindakan = { tindakan: [], tindakanTertahan: [] };
  if (STATUS_PERUBAHAN_TUTUP.includes(status)) return hasil;
  const boleh = (t: TindakanPerubahan) => {
    if (alasanPesanan !== null && t !== "BATALKAN") hasil.tindakanTertahan.push({ tindakan: t, alasan: alasanPesanan });
    else hasil.tindakan.push(t);
  };
  const tahan = (t: TindakanPerubahan, alasan: string) => hasil.tindakanTertahan.push({ tindakan: t, alasan });

  if (status === "DICATAT" && hak.menilai) boleh("NILAI_DAMPAK");
  if (hak.kelola) {
    if (status === "DINILAI" || status === "DITOLAK_PELANGGAN" || status === "KEDALUWARSA") boleh("BUAT_REVISI");
    if (status === "DISETUJUI_PELANGGAN") {
      if (hak.owner) boleh("TERAPKAN");
      else {
        boleh("AJUKAN_OWNER");
        tahan("TERAPKAN", "Ajukan ke Owner dulu. Setiap perubahan order butuh persetujuan Owner.");
      }
    }
    if (status === "SIAP_DITERAPKAN") boleh("TERAPKAN");
    if (status === "MENUNGGU_OWNER") {
      tahan("TERAPKAN", "Tunggu keputusan Owner di antrean persetujuan.");
      tahan("BATALKAN", "Permintaan sedang diputuskan Owner. Tunggu keputusannya dulu.");
    } else {
      boleh("BATALKAN");
    }
  }
  return hasil;
}

/**
 * Nominal invoice termin `urutan` dari versi berlaku setelah perubahan order: kumulatif termin versi ini sampai
 * `urutan`, dikurangi semua invoice versi sebelumnya dan invoice versi ini untuk termin sebelumnya (tidak di-void).
 * Harga naik menghasilkan invoice selisih; harga turun menghasilkan nol (kelebihan bayar lewat refund dan nota kredit).
 */
export function nominalTerminSetelahPerubahan(d: {
  terminRp: readonly number[];
  urutan: number;
  invoiceVersiLamaRp: number;
  invoiceTerminSebelumnyaRp: number;
}): { nominalRp: number; sebelumnyaRp: number } {
  const kumulatif = d.terminRp.slice(0, d.urutan).reduce((n, x) => n + x, 0);
  const sebelumnyaRp = d.invoiceVersiLamaRp + d.invoiceTerminSebelumnyaRp;
  return { nominalRp: Math.max(0, kumulatif - sebelumnyaRp), sebelumnyaRp };
}
