import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohCariAksesDitolak from "./contoh/cari-akses-ditolak.json";
import contohCariBerhasil from "./contoh/cari-berhasil.json";
import contohCariPermintaan from "./contoh/cari-permintaan.json";

/**
 * Kontrak jejak audit (TASK-014; F-014; APV-03, APV-04, APV-05).
 * Jejak audit hanya bisa ditambah server di dalam transaksi tindakannya; tidak ada endpoint untuk mengubah atau
 * menghapusnya. Owner dan Manager mencarinya per orang, objek, dan rentang tanggal.
 */

const POLA_KODE = /^[A-Z][A-Z0-9_]*$/;

/** Filter pencarian. Tanggal dalam WIB, `dari` dan `sampai` ikut dihitung. Urutan terbaru dulu. */
export const skemaKueriCariAudit = z
  .object({
    /** Id akun pelaku. */
    pelaku: z.uuid().optional(),
    /** Jenis objek, misalnya `PENGGUNA` atau `SESI`. */
    jenisObjek: z.string().regex(POLA_KODE).max(60).optional(),
    objekId: z.string().min(1).max(100).optional(),
    dari: z.iso.date().optional(),
    sampai: z.iso.date().optional(),
    /** Kursor dari `kursorBerikutnya` untuk halaman berikutnya. */
    sebelum: z.string().min(1).max(200).optional(),
    batas: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict()
  .refine((k) => k.dari === undefined || k.sampai === undefined || k.dari <= k.sampai, {
    error: "Tanggal dari tidak boleh setelah tanggal sampai.",
    path: ["dari"],
  });

const skemaData = z.record(z.string(), z.unknown()).nullable();

export const skemaEntriAudit = z
  .object({
    id: z.string().min(1),
    waktu: skemaWaktu,
    /** Kosong untuk percobaan tanpa akun, misalnya login dengan nomor yang tidak terdaftar. */
    pelaku: z
      .object({ id: z.string().min(1), nama: z.string().min(1) })
      .strict()
      .nullable(),
    tindakan: z.string().regex(POLA_KODE),
    jenisObjek: z.string().regex(POLA_KODE),
    objekId: z.string().nullable(),
    dataSebelum: skemaData,
    dataSesudah: skemaData,
    alasan: z.string().nullable(),
    perangkat: z.string().nullable(),
  })
  .strict();

export const skemaResponsCariAudit = z
  .object({
    entri: z.array(skemaEntriAudit),
    /** Isi ke `sebelum` untuk halaman berikutnya; kosong bila sudah habis. */
    kursorBerikutnya: z.string().nullable(),
  })
  .strict();

export type EntriAudit = z.infer<typeof skemaEntriAudit>;
export type KueriCariAudit = z.infer<typeof skemaKueriCariAudit>;

/** GET /api/v1/audit — cari jejak audit (Owner dan Manager, APV-05). */
export const endpointCariAudit = {
  id: "cariAudit",
  metode: "GET",
  jalur: "/api/v1/audit",
  ringkasan: "Cari jejak audit per orang, objek, dan rentang tanggal",
  kueri: skemaKueriCariAudit,
  respons: { status: 200, deskripsi: "Entri jejak audit, terbaru dulu", skema: skemaResponsCariAudit },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "cari-permintaan.json", data: contohCariPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "cari-berhasil.json", data: contohCariBerhasil },
    { nama: "akses-ditolak", jenis: "galat", berkas: "cari-akses-ditolak.json", data: contohCariAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsCariAudit>;

export const kontrakAudit: KontrakModul = { modul: "audit", endpoint: [endpointCariAudit] };
