import { z } from "zod";
import { PESANAN_CONTOH, terlambat } from "@/app/(kelola)/pesanan/_data/pesanan-contoh";
import { DAFTAR_STATUS_PESANAN, labelStatus } from "@/komponen/status-pesanan";
import indikator from "@/kontrak/kasir/contoh/indikator-berhasil.json";
import transaksiQris from "@/kontrak/kasir/contoh/transaksi-berhasil-qris.json";
import transaksiTunai from "@/kontrak/kasir/contoh/transaksi-berhasil-tunai.json";
import tutupKasir from "@/kontrak/kasir/contoh/tutup-berhasil.json";

/**
 * Alat (tool) yang boleh dipanggil asisten. Model hanya mengajukan nama dan argumen; server memeriksa nama,
 * memvalidasi argumen dengan Zod, lalu menjalankannya. Semua alat HANYA MEMBACA. Sampai modul server terkait
 * selesai (TASK-070, modul Pesanan), alat data membaca data contoh dan menandainya `sumber: "contoh"`.
 */

/** Pencarian web memakai Search API Gateway (kuota gratis 200 per bulan, lalu kredit). */
export type PencariWeb = (kueri: string) => Promise<unknown>;

export interface KonteksAlat {
  cariWeb: PencariWeb;
  /** Tanggal hari ini `YYYY-MM-DD` zona WIB, untuk tanda terlambat. */
  hariIni: string;
}

const MAKS_BARIS = 50;

const skemaKosong = z.object({}).strict();
const skemaCariPesanan = z
  .object({
    status: z.enum(DAFTAR_STATUS_PESANAN).optional(),
    jalur: z.enum(["CETAK", "PROYEK"]).optional(),
    hanyaTerlambat: z.boolean().optional(),
    kata: z.string().trim().max(80).optional(),
  })
  .strict();
const skemaCariWeb = z.object({ kueri: z.string().trim().min(2).max(300) }).strict();

interface DefinisiAlat<S extends z.ZodType> {
  deskripsi: string;
  skema: S;
  jalankan: (argumen: z.infer<S>, konteks: KonteksAlat) => Promise<unknown>;
  /** Teks status untuk pengguna selama alat berjalan. */
  status: string;
}

function alat<S extends z.ZodType>(d: DefinisiAlat<S>): DefinisiAlat<S> {
  return d;
}

export const DAFTAR_ALAT = {
  ringkasan_kasir: alat({
    deskripsi:
      "Ringkasan kasir hari ini: sesi kasir (saldo awal, tunai masuk, non-tunai menunggu verifikasi, seharusnya di laci, " +
      "hasil hitung, selisih dan alasannya, status verifikasi), daftar transaksi, dan indikator pesanan siap diambil. Uang dalam rupiah bulat.",
    skema: skemaKosong,
    status: "Mengambil data kasir…",
    jalankan: () =>
      Promise.resolve({
        sumber: "contoh",
        sesi: tutupKasir.sesi,
        transaksi: [transaksiTunai.transaksi, transaksiQris.transaksi],
        indikator: indikator.indikator,
      }),
  }),
  ringkasan_pesanan: alat({
    deskripsi: "Jumlah pesanan per status dan per jalur (Cetak, Proyek), serta jumlah yang terlambat. Tanpa nilai uang.",
    skema: skemaKosong,
    status: "Menghitung pesanan…",
    jalankan: (_argumen, konteks) => {
      const perStatus = Object.fromEntries(
        DAFTAR_STATUS_PESANAN.map((s) => [labelStatus(s), PESANAN_CONTOH.filter((p) => p.status === s).length]),
      );
      return Promise.resolve({
        sumber: "contoh",
        total: PESANAN_CONTOH.length,
        perStatus,
        perJalur: {
          Cetak: PESANAN_CONTOH.filter((p) => p.jalur === "CETAK").length,
          Proyek: PESANAN_CONTOH.filter((p) => p.jalur === "PROYEK").length,
        },
        terlambat: PESANAN_CONTOH.filter((p) => terlambat(p, konteks.hariIni)).length,
      });
    },
  }),
  cari_pesanan: alat({
    deskripsi:
      `Cari pesanan (maksimal ${String(MAKS_BARIS)} baris). Saring menurut status (kode, misalnya SIAP_DISERAHKAN), ` +
      "jalur (CETAK atau PROYEK), hanyaTerlambat, atau kata (nomor, pelanggan, produk). Tanpa nilai uang.",
    skema: skemaCariPesanan,
    status: "Mencari pesanan…",
    jalankan: (a, konteks) => {
      const kata = a.kata?.toLowerCase();
      const hasil = PESANAN_CONTOH.filter(
        (p) =>
          (a.status === undefined || p.status === a.status) &&
          (a.jalur === undefined || p.jalur === a.jalur) &&
          (a.hanyaTerlambat !== true || terlambat(p, konteks.hariIni)) &&
          (kata === undefined || `${p.nomor} ${p.pelanggan} ${p.produk}`.toLowerCase().includes(kata)),
      );
      return Promise.resolve({
        sumber: "contoh",
        jumlah: hasil.length,
        baris: hasil.slice(0, MAKS_BARIS).map((p) => ({
          ...p,
          status: labelStatus(p.status),
          terlambat: terlambat(p, konteks.hariIni),
          tautan: `/pesanan/${p.nomor}`,
        })),
      });
    },
  }),
  cari_web: alat({
    deskripsi:
      "Cari informasi terbaru di internet (misalnya harga bahan di pasaran, tren desain, aturan pajak). " +
      "Kembalikan judul, alamat, dan potongan teks; selalu sebutkan alamat sumber yang dipakai.",
    skema: skemaCariWeb,
    status: "Mencari di internet…",
    jalankan: (a, konteks) => konteks.cariWeb(a.kueri),
  }),
} as const;

export type NamaAlat = keyof typeof DAFTAR_ALAT;

export function adalahNamaAlat(nama: string): nama is NamaAlat {
  return Object.hasOwn(DAFTAR_ALAT, nama);
}

/** Deklarasi alat untuk Chat Completions (`tools`). */
export const DEKLARASI_ALAT = Object.entries(DAFTAR_ALAT).map(([nama, d]) => ({
  type: "function" as const,
  function: { name: nama, description: d.deskripsi, parameters: z.toJSONSchema(d.skema) },
}));

export function statusAlat(nama: string): string {
  return adalahNamaAlat(nama) ? DAFTAR_ALAT[nama].status : "Menjalankan alat…";
}

/**
 * Jalankan satu panggilan alat dari model. Hasil (atau galat) dikembalikan sebagai teks JSON untuk pesan `tool`;
 * galat tidak dilempar agar model bisa menjelaskannya kepada pengguna.
 */
export async function jalankanAlat(nama: string, argumenJson: string, konteks: KonteksAlat): Promise<string> {
  if (!adalahNamaAlat(nama)) return JSON.stringify({ galat: `Alat "${nama}" tidak dikenal.` });
  let argumen: unknown;
  try {
    argumen = argumenJson.trim() === "" ? {} : JSON.parse(argumenJson);
  } catch {
    return JSON.stringify({ galat: "Argumen alat bukan JSON yang sah." });
  }
  const definisi = DAFTAR_ALAT[nama] as DefinisiAlat<z.ZodType>;
  const hasil = definisi.skema.safeParse(argumen);
  if (!hasil.success) return JSON.stringify({ galat: `Argumen tidak sah: ${hasil.error.issues.map((i) => i.message).join("; ")}` });
  try {
    return JSON.stringify(await definisi.jalankan(hasil.data, konteks));
  } catch (galat) {
    return JSON.stringify({ galat: galat instanceof Error ? galat.message : "Alat gagal dijalankan." });
  }
}
