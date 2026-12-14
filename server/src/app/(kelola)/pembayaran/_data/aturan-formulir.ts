import { TIPE_BERKAS_BUKTI, type KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";

/**
 * Aturan formulir pembayaran web (TASK-042b), sama dengan `AturanPembayaran.kt` Android TASK-041.
 * Hanya membantu staf mengisi dengan benar; server tetap pemeriksa akhir (BYR-03 sampai BYR-10).
 */
export const FOTO_MAKSIMAL = 5;
export const PANJANG_ALASAN = 5;

export type Metode = KeuanganPesanan["metode"][number]["kode"];

/** Keterangan satu foto yang dipilih; isi foto tidak ikut diperiksa di sini. */
export interface FotoDipilih {
  tipe: string;
  ukuranByte: number;
}

export interface FormulirCatat {
  metode: Metode | null;
  nominalRp: number | null;
  /** `YYYY-MM-DD`; kosong bila belum diisi. */
  tanggalBayar: string;
  rekeningTujuanId: string | null;
  foto: readonly FotoDipilih[];
}

export interface GalatFormulir<K extends string> {
  kolom: K;
  pesan: string;
}

const PESAN = {
  metodeKosong: "Pilih metode bayar.",
  metodeTidakTersedia: "Metode ini belum bisa dipakai.",
  nominal: "Isi nominal lebih dari Rp 0.",
  tanggal: "Tanggal tidak boleh setelah hari ini.",
  tanggalKosong: "Isi tanggal.",
  rekening: "Pilih rekening atau QRIS tujuan.",
  fotoKosong: "Tambahkan minimal 1 foto bukti.",
  fotoBanyak: `Maksimal ${String(FOTO_MAKSIMAL)} foto.`,
  fotoTipe: "Foto harus JPG, PNG, atau WebP.",
} as const;

function adalahFotoSah(f: FotoDipilih): boolean {
  return (TIPE_BERKAS_BUKTI as readonly string[]).includes(f.tipe) && f.ukuranByte > 0;
}

function periksaFoto(foto: readonly FotoDipilih[], wajib: boolean): GalatFormulir<"foto"> | null {
  if (wajib && foto.length === 0) return { kolom: "foto", pesan: PESAN.fotoKosong };
  if (foto.length > FOTO_MAKSIMAL) return { kolom: "foto", pesan: PESAN.fotoBanyak };
  if (!foto.every(adalahFotoSah)) return { kolom: "foto", pesan: PESAN.fotoTipe };
  return null;
}

function periksaTanggal(tanggal: string, hariIni: string): GalatFormulir<"tanggal"> | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return { kolom: "tanggal", pesan: PESAN.tanggalKosong };
  // Bentuk `YYYY-MM-DD` bisa dibandingkan sebagai teks.
  return tanggal > hariIni ? { kolom: "tanggal", pesan: PESAN.tanggal } : null;
}

export type KolomCatat = "metode" | "nominal" | "tanggal" | "rekening" | "foto";

/** Galat pertama formulir catat pembayaran, atau `null` bila siap dikirim. */
export function periksaCatat(f: FormulirCatat, k: KeuanganPesanan, hariIni: string): GalatFormulir<KolomCatat> | null {
  if (f.metode === null) return { kolom: "metode", pesan: PESAN.metodeKosong };
  const metode = k.metode.find((m) => m.kode === f.metode);
  if (metode?.tersedia !== true) return { kolom: "metode", pesan: PESAN.metodeTidakTersedia };
  if (f.nominalRp === null || f.nominalRp <= 0) return { kolom: "nominal", pesan: PESAN.nominal };
  const galatTanggal = periksaTanggal(f.tanggalBayar, hariIni);
  if (galatTanggal !== null) return galatTanggal;
  const bukanTunai = f.metode !== "TUNAI";
  if (bukanTunai && !k.rekeningTujuan.some((r) => r.id === f.rekeningTujuanId)) return { kolom: "rekening", pesan: PESAN.rekening };
  return periksaFoto(f.foto, bukanTunai);
}

/** Catat transfer refund: tanggal tidak di masa depan dan 1 sampai 5 foto bukti transfer. */
export function periksaTransfer(tanggal: string, foto: readonly FotoDipilih[], hariIni: string): GalatFormulir<"tanggal" | "foto"> | null {
  return periksaTanggal(tanggal, hariIni) ?? periksaFoto(foto, true);
}

/** Ajukan refund: nominal 1 sampai batas refund, alasan minimal 5 huruf. */
export function periksaRefund(nominalRp: number | null, alasan: string, batasRp: number): GalatFormulir<"nominal" | "alasan"> | null {
  if (nominalRp === null || nominalRp <= 0) return { kolom: "nominal", pesan: PESAN.nominal };
  if (nominalRp > batasRp) return { kolom: "nominal", pesan: "Nominal melebihi batas refund." };
  if (alasan.trim().length < PANJANG_ALASAN) return { kolom: "alasan", pesan: `Tulis alasan minimal ${String(PANJANG_ALASAN)} huruf.` };
  return null;
}

/** Nominal cepat: sisa tagihan, dan kekurangan DP bila DP belum terpenuhi. Nol tidak ditawarkan. */
export function nominalCepat(k: KeuanganPesanan): { label: string; nominalRp: number }[] {
  const pilihan: { label: string; nominalRp: number }[] = [];
  if (k.sisaRp > 0) pilihan.push({ label: "Sisa tagihan", nominalRp: k.sisaRp });
  const kurangDp = k.dpSyaratRp - (k.terverifikasiRp - k.direfundRp) - k.menungguVerifikasiRp;
  if (!k.dpTerverifikasi && kurangDp > 0) pilihan.push({ label: "Kekurangan DP", nominalRp: kurangDp });
  return pilihan;
}

/** Rekening tujuan hanya ditawarkan untuk transfer dan QRIS; tunai tidak memakai rekening. */
export function rekeningUntuk(k: KeuanganPesanan, metode: Metode | null): KeuanganPesanan["rekeningTujuan"] {
  return metode === null || metode === "TUNAI" ? [] : k.rekeningTujuan;
}
