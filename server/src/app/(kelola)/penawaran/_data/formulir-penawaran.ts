import type { z } from "zod";
import type { SumberPelanggan } from "@/kontrak/pelanggan/kontrak";
import {
  type skemaInquiry,
  skemaPermintaanUbahInquiry,
  skemaPermintaanUbahPenawaran,
  type PermintaanUbahInquiry,
  type skemaPenawaran,
} from "@/kontrak/penawaran/kontrak";
import { hitungPenawaran, type HasilHitung } from "@/modul/penjualan/penawaran/hitung";

/**
 * Isian formulir inquiry dan penawaran web (TASK-042c). Murni tanpa React agar bisa diuji:
 * nilai kolom disimpan sebagai teks seperti yang diketik, lalu diubah ke isi permintaan kontrak dan
 * diperiksa dengan skema kontrak yang sama dengan server. Pesan galat per kolom berbahasa Indonesia.
 */

export type Jalur = "CETAK" | "PROYEK";
export type Inquiry = z.infer<typeof skemaInquiry>;
export type Penawaran = z.infer<typeof skemaPenawaran>;
export type IsiInquiry = Omit<PermintaanUbahInquiry, "versiData">;
export type IsiPenawaran = z.infer<typeof skemaPermintaanUbahPenawaran>["isi"];
export type SumberHarga = IsiPenawaran["baris"][number]["sumberHarga"];

/** Galat per kolom, kuncinya jalur kolom seperti `item.0.deskripsi`; `""` untuk galat umum formulir. */
export type GalatIsian = Partial<Record<string, string>>;

/** Salinan galat tanpa kunci yang cocok; dipakai saat kolom diubah agar pesannya hilang. */
export function buangGalat(galat: GalatIsian, buang: (kunci: string) => boolean): GalatIsian {
  return Object.fromEntries(Object.entries(galat).filter(([k]) => !buang(k)));
}
export type HasilPeriksa<T> = { isi: T; galat: null } | { isi: null; galat: GalatIsian };

export interface RingkasPelangganIsian {
  id: string;
  nama: string;
  namaUsaha: string | null;
}

// ---------------------------------------------------------------------------------------------------------------
// Bantuan

let nomorKunci = 0;
/** Kunci React baris formulir; bukan id data di server. */
export function kunciBaris(): string {
  nomorKunci += 1;
  return `baris-${String(nomorKunci)}`;
}

/** Bilangan bulat dari teks; kosong atau bukan angka bulat menjadi `NaN` agar skema menolaknya. */
function bulat(teks: string): number {
  const t = teks.trim().replace(/\./g, "");
  return /^\d+$/.test(t) ? Number(t) : Number.NaN;
}

const teksAtauNull = (teks: string): string | null => (teks.trim() === "" ? null : teks.trim());

/** Ukuran kosong bila lebar dan tinggi sama-sama kosong; selain itu keduanya diperiksa skema. */
function ukuran(lebar: string, tinggi: string): { lebarCm: number; tinggiCm: number } | null {
  if (lebar.trim() === "" && tinggi.trim() === "") return null;
  return { lebarCm: bulat(lebar), tinggiCm: bulat(tinggi) };
}

/** Persen seperti "50" atau "12,5" menjadi basis poin (5000, 1250); paling banyak dua angka di belakang koma. */
export function persenKeBp(teks: string): number {
  const t = teks.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return Number.NaN;
  return Math.round(Number(t) * 100);
}

export function bpKePersen(bp: number): string {
  return (bp / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

/** "2026-12-16T10:00" (kolom tanggal-jam browser) dianggap jam WIB. */
export function jadwalKeWaktu(teks: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(teks) ? `${teks}:00+07:00` : teks;
}

/** Waktu ISO dengan offset menjadi isi kolom tanggal-jam dalam WIB. */
export function waktuKeJadwal(waktu: string): string {
  const ms = Date.parse(waktu);
  if (Number.isNaN(ms)) return "";
  return new Date(ms + 7 * 3_600_000).toISOString().slice(0, 16);
}

/** Pesan per nama kolom terakhir di jalur galat; pesan buatan kontrak (refine) dipakai apa adanya. */
const PESAN_KOLOM: Record<string, string> = {
  kanal: "Pilih kanal masuk.",
  jalur: "Pilih minimal satu jalur.",
  kebutuhan: "Tulis kebutuhan pelanggan minimal 10 huruf.",
  tenggat: "Tanggal tenggat tidak valid.",
  alamat: "Tulis alamat lokasi minimal 5 huruf.",
  tautanMaps: "Tautan Google Maps tidak valid.",
  jadwal: "Isi tanggal dan jam survei.",
  deskripsi: "Tulis deskripsi minimal 2 huruf.",
  lebarCm: "Lebar bilangan bulat cm.",
  tinggiCm: "Tinggi bilangan bulat cm.",
  jumlah: "Jumlah bilangan bulat 1–100.000.",
  satuan: "Isi satuan.",
  catatan: "Catatan paling banyak 500 huruf.",
  spesifikasi: "Spesifikasi paling banyak 500 huruf.",
  hargaSatuanRp: "Isi harga satuan.",
  nominalRp: "Isi nominal.",
  nilaiBp: "Persen 0,01–100.",
  persenBp: "Persen 0,01–100.",
  nama: "Nama termin minimal 2 huruf.",
  syarat: "Syarat paling banyak 500 huruf.",
  alasan: "Tulis alasan diskon.",
  berlakuSampai: "Tanggal berlaku tidak valid.",
  jatahRevisi: "Jatah revisi bilangan bulat 0–20.",
};

function petaGalat(isu: readonly z.core.$ZodIssue[], buangAwalan: number): GalatIsian {
  const galat: GalatIsian = {};
  for (const i of isu) {
    const jalur = i.path.slice(buangAwalan).map(String);
    const kunci = jalur.join(".");
    const terakhir = jalur.findLast((p) => !/^\d+$/.test(p)) ?? "";
    const pesan = i.code === "custom" ? i.message : (PESAN_KOLOM[terakhir] ?? i.message);
    galat[kunci] ??= pesan;
  }
  return galat;
}

// ---------------------------------------------------------------------------------------------------------------
// Inquiry

export interface IsianItemInquiry {
  kunci: string;
  jalur: Jalur;
  /** Produk katalog dari Android tetap dibawa saat diubah di web; item baru di web selalu custom. */
  kodeProduk: string | null;
  idVarian: string | null;
  deskripsi: string;
  lebar: string;
  tinggi: string;
  jumlah: string;
  satuan: string;
  catatan: string;
}

export interface IsianInquiry {
  pelanggan: RingkasPelangganIsian | null;
  kanal: SumberPelanggan | "";
  jalur: Jalur[];
  kebutuhan: string;
  tenggat: string;
  item: IsianItemInquiry[];
  survei: { alamat: string; tautanMaps: string; jadwal: string; catatan: string };
}

export function itemInquiryKosong(jalur: Jalur): IsianItemInquiry {
  return { kunci: kunciBaris(), jalur, kodeProduk: null, idVarian: null, deskripsi: "", lebar: "", tinggi: "", jumlah: "1", satuan: "", catatan: "" };
}

export function isianInquiryAwal(inq: Inquiry | null): IsianInquiry {
  if (inq === null) {
    return {
      pelanggan: null,
      kanal: "",
      jalur: ["CETAK"],
      kebutuhan: "",
      tenggat: "",
      item: [itemInquiryKosong("CETAK")],
      survei: { alamat: "", tautanMaps: "", jadwal: "", catatan: "" },
    };
  }
  return {
    pelanggan: inq.pelanggan,
    kanal: inq.kanal,
    jalur: [...inq.jalur],
    kebutuhan: inq.kebutuhan,
    tenggat: inq.tenggat ?? "",
    item: inq.item.map((i) => ({
      kunci: i.id,
      jalur: i.jalur,
      kodeProduk: i.kodeProduk,
      idVarian: i.idVarian,
      deskripsi: i.deskripsi,
      lebar: i.ukuran === null ? "" : String(i.ukuran.lebarCm),
      tinggi: i.ukuran === null ? "" : String(i.ukuran.tinggiCm),
      jumlah: String(i.jumlah),
      satuan: i.satuan,
      catatan: i.catatan ?? "",
    })),
    survei: {
      alamat: inq.survei?.alamat ?? "",
      tautanMaps: inq.survei?.tautanMaps ?? "",
      jadwal: inq.survei === null ? "" : waktuKeJadwal(inq.survei.jadwal),
      catatan: inq.survei?.catatan ?? "",
    },
  };
}

/** Survei hanya dikirim untuk Jalur Proyek dan bila salah satu kolomnya diisi. */
function surveiIsian(isian: IsianInquiry): IsiInquiry["survei"] {
  const s = isian.survei;
  if (!isian.jalur.includes("PROYEK")) return null;
  if ([s.alamat, s.tautanMaps, s.jadwal, s.catatan].every((t) => t.trim() === "")) return null;
  return { alamat: s.alamat.trim(), tautanMaps: teksAtauNull(s.tautanMaps), jadwal: jadwalKeWaktu(s.jadwal), catatan: teksAtauNull(s.catatan) };
}

export function periksaInquiry(isian: IsianInquiry): HasilPeriksa<IsiInquiry> {
  const calon = {
    versiData: 1,
    kanal: isian.kanal,
    jalur: isian.jalur,
    kebutuhan: isian.kebutuhan,
    survei: surveiIsian(isian),
    tenggat: teksAtauNull(isian.tenggat),
    item: isian.item.map((i) => ({
      jalur: i.jalur,
      kodeProduk: i.kodeProduk,
      idVarian: i.idVarian,
      deskripsi: i.deskripsi,
      ukuran: ukuran(i.lebar, i.tinggi),
      jumlah: bulat(i.jumlah),
      satuan: i.satuan,
      catatan: teksAtauNull(i.catatan),
    })),
  };
  const hasil = skemaPermintaanUbahInquiry.safeParse(calon);
  const galat = hasil.success ? {} : petaGalat(hasil.error.issues, 0);
  if (isian.pelanggan === null) galat.pelanggan = "Pilih pelanggan dulu.";
  if (!hasil.success || Object.keys(galat).length > 0) return { isi: null, galat };
  const { kanal, jalur, kebutuhan, survei, tenggat, item } = hasil.data;
  return { isi: { kanal, jalur, kebutuhan, survei, tenggat, item }, galat: null };
}

// ---------------------------------------------------------------------------------------------------------------
// Penawaran

/** Status yang masih boleh diubah: draf, termasuk draf yang menunggu persetujuan diskon (server memeriksa lagi). */
export const bolehUbahDraf = (status: Penawaran["status"]): boolean => status === "DRAF" || status === "MENUNGGU_PERSETUJUAN_INTERNAL";

export interface IsianBaris {
  kunci: string;
  itemInquiryId: string | null;
  jalur: Jalur;
  kodeProduk: string | null;
  idVarian: string | null;
  deskripsi: string;
  spesifikasi: string;
  lebar: string;
  tinggi: string;
  jumlah: string;
  satuan: string;
  harga: number | null;
  /** Harga awal baris dan sumbernya; harga yang diubah di web selalu `MANUAL`. */
  hargaAwal: number | null;
  sumberAwal: SumberHarga;
}

export interface IsianBiaya {
  kunci: string;
  deskripsi: string;
  nominal: number | null;
}

export interface IsianTermin {
  kunci: string;
  nama: string;
  persen: string;
  syarat: string;
  wajibFotoBukti: boolean;
}

export type JenisDiskonIsian = "TIDAK" | "PERSEN" | "NOMINAL";

export interface IsianPenawaran {
  baris: IsianBaris[];
  biaya: IsianBiaya[];
  diskon: { jenis: JenisDiskonIsian; persen: string; nominal: number | null; alasan: string };
  termin: IsianTermin[];
  berlakuSampai: string;
  ketentuan: { estimasi: string; jatahRevisi: string; pengecualian: string; garansi: string; pembatalan: string };
  catatan: string;
}

export function barisKosong(jalur: Jalur): IsianBaris {
  return {
    kunci: kunciBaris(),
    itemInquiryId: null,
    jalur,
    kodeProduk: null,
    idVarian: null,
    deskripsi: "",
    spesifikasi: "",
    lebar: "",
    tinggi: "",
    jumlah: "1",
    satuan: "",
    harga: null,
    hargaAwal: null,
    sumberAwal: "MANUAL",
  };
}

export const terminKosong = (): IsianTermin => ({ kunci: kunciBaris(), nama: "", persen: "", syarat: "", wajibFotoBukti: false });

/**
 * Isian awal dari inquiry: satu baris per item kebutuhan, harga dikosongkan. Termin bawaan DP 50% dan
 * pelunasan 50% mengikuti aturan DP 50% sebelum produksi (CLAUDE.md bagian 6); bisa diubah.
 */
export function isianPenawaranDariInquiry(inq: Inquiry): IsianPenawaran {
  return {
    baris: inq.item.map((i) => ({
      kunci: i.id,
      itemInquiryId: i.id,
      jalur: i.jalur,
      kodeProduk: i.kodeProduk,
      idVarian: i.idVarian,
      deskripsi: i.deskripsi,
      spesifikasi: i.catatan ?? "",
      lebar: i.ukuran === null ? "" : String(i.ukuran.lebarCm),
      tinggi: i.ukuran === null ? "" : String(i.ukuran.tinggiCm),
      jumlah: String(i.jumlah),
      satuan: i.satuan,
      harga: null,
      hargaAwal: null,
      sumberAwal: "MANUAL",
    })),
    biaya: [],
    diskon: { jenis: "TIDAK", persen: "", nominal: null, alasan: "" },
    termin: [
      { kunci: kunciBaris(), nama: "DP", persen: "50", syarat: "Penawaran disetujui pelanggan", wajibFotoBukti: false },
      { kunci: kunciBaris(), nama: "Pelunasan", persen: "50", syarat: "Sebelum barang diserahkan", wajibFotoBukti: false },
    ],
    berlakuSampai: "",
    ketentuan: { estimasi: "", jatahRevisi: "", pengecualian: "", garansi: "", pembatalan: "" },
    catatan: "",
  };
}

export function isianPenawaranDari(p: Penawaran): IsianPenawaran {
  return {
    baris: p.baris.map((b) => ({
      kunci: b.id,
      itemInquiryId: b.itemInquiryId,
      jalur: b.jalur,
      kodeProduk: b.kodeProduk,
      idVarian: b.idVarian,
      deskripsi: b.deskripsi,
      spesifikasi: b.spesifikasi ?? "",
      lebar: b.ukuran === null ? "" : String(b.ukuran.lebarCm),
      tinggi: b.ukuran === null ? "" : String(b.ukuran.tinggiCm),
      jumlah: String(b.jumlah),
      satuan: b.satuan,
      harga: b.hargaSatuanRp,
      hargaAwal: b.hargaSatuanRp,
      sumberAwal: b.sumberHarga,
    })),
    biaya: p.biayaTambahan.map((b) => ({ kunci: kunciBaris(), deskripsi: b.deskripsi, nominal: b.nominalRp })),
    diskon:
      p.diskon === null
        ? { jenis: "TIDAK", persen: "", nominal: null, alasan: "" }
        : {
            jenis: p.diskon.jenis,
            persen: p.diskon.nilaiBp === null ? "" : bpKePersen(p.diskon.nilaiBp),
            nominal: p.diskon.jenis === "NOMINAL" ? p.diskon.nominalRp : null,
            alasan: p.diskon.alasan,
          },
    termin: p.termin.map((t) => ({ kunci: kunciBaris(), nama: t.nama, persen: bpKePersen(t.persenBp), syarat: t.syarat ?? "", wajibFotoBukti: t.wajibFotoBukti })),
    berlakuSampai: p.berlakuSampai ?? "",
    ketentuan: {
      estimasi: p.ketentuan.estimasiPengerjaan ?? "",
      jatahRevisi: p.ketentuan.jatahRevisi === null ? "" : String(p.ketentuan.jatahRevisi),
      pengecualian: p.ketentuan.pengecualian ?? "",
      garansi: p.ketentuan.garansi ?? "",
      pembatalan: p.ketentuan.ketentuanPembatalan ?? "",
    },
    catatan: p.catatan ?? "",
  };
}

function calonIsi(isian: IsianPenawaran): unknown {
  const d = isian.diskon;
  return {
    baris: isian.baris.map((b) => ({
      itemInquiryId: b.itemInquiryId,
      jalur: b.jalur,
      kodeProduk: b.kodeProduk,
      idVarian: b.idVarian,
      deskripsi: b.deskripsi,
      spesifikasi: teksAtauNull(b.spesifikasi),
      ukuran: ukuran(b.lebar, b.tinggi),
      jumlah: bulat(b.jumlah),
      satuan: b.satuan,
      hargaSatuanRp: b.harga ?? Number.NaN,
      sumberHarga: b.harga !== null && b.harga === b.hargaAwal ? b.sumberAwal : "MANUAL",
    })),
    biayaTambahan: isian.biaya.map((b) => ({ deskripsi: b.deskripsi, nominalRp: b.nominal ?? Number.NaN })),
    diskon:
      d.jenis === "TIDAK"
        ? null
        : {
            jenis: d.jenis,
            nilaiBp: d.jenis === "PERSEN" ? persenKeBp(d.persen) : null,
            nominalRp: d.jenis === "NOMINAL" ? (d.nominal ?? Number.NaN) : null,
            alasan: d.alasan,
          },
    termin: isian.termin.map((t) => ({ nama: t.nama, persenBp: persenKeBp(t.persen), syarat: teksAtauNull(t.syarat), wajibFotoBukti: t.wajibFotoBukti })),
    berlakuSampai: teksAtauNull(isian.berlakuSampai),
    ketentuan: {
      estimasiPengerjaan: teksAtauNull(isian.ketentuan.estimasi),
      jatahRevisi: isian.ketentuan.jatahRevisi.trim() === "" ? null : bulat(isian.ketentuan.jatahRevisi),
      pengecualian: teksAtauNull(isian.ketentuan.pengecualian),
      garansi: teksAtauNull(isian.ketentuan.garansi),
      ketentuanPembatalan: teksAtauNull(isian.ketentuan.pembatalan),
    },
    catatan: teksAtauNull(isian.catatan),
  };
}

export function periksaPenawaran(isian: IsianPenawaran): HasilPeriksa<IsiPenawaran> {
  const hasil = skemaPermintaanUbahPenawaran.safeParse({ versiData: 1, isi: calonIsi(isian) });
  if (!hasil.success) return { isi: null, galat: petaGalat(hasil.error.issues, 1) };
  const hitung = hitungPenawaran(hasil.data.isi);
  if (hasil.data.isi.diskon !== null && hitung.diskonRp >= hitung.subtotalRp) {
    return { isi: null, galat: { diskon: "Diskon harus lebih kecil dari subtotal." } };
  }
  return { isi: hasil.data.isi, galat: null };
}

/** Total persen termin dalam basis poin; kolom yang belum valid dihitung nol. */
export function totalPersenBp(termin: readonly IsianTermin[]): number {
  return termin.reduce((t, x) => t + (Number.isNaN(persenKeBp(x.persen)) ? 0 : persenKeBp(x.persen)), 0);
}

/** Pratinjau hitungan dengan rumus server; kolom yang belum valid dihitung nol. */
export function pratinjauHitung(isian: IsianPenawaran): HasilHitung & { biayaRp: number } {
  const angka = (n: number): number => (Number.isFinite(n) ? n : 0);
  const persenDiskon = persenKeBp(isian.diskon.persen);
  const isi = {
    baris: isian.baris.map((b) => ({ hargaSatuanRp: b.harga ?? 0, jumlah: angka(bulat(b.jumlah)) })),
    biayaTambahan: isian.biaya.map((b) => ({ nominalRp: b.nominal ?? 0 })),
    diskon:
      isian.diskon.jenis === "TIDAK"
        ? null
        : isian.diskon.jenis === "PERSEN"
          ? { jenis: "PERSEN" as const, nilaiBp: Math.min(angka(persenDiskon), 10_000), nominalRp: null }
          : { jenis: "NOMINAL" as const, nilaiBp: null, nominalRp: isian.diskon.nominal ?? 0 },
    termin: isian.termin.map((t) => ({ persenBp: angka(persenKeBp(t.persen)) })),
  };
  return { ...hitungPenawaran(isi), biayaRp: isi.biayaTambahan.reduce((t, b) => t + b.nominalRp, 0) };
}
