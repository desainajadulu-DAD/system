import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohCariBerhasil from "./contoh/cari-berhasil.json";
import contohCariPermintaan from "./contoh/cari-permintaan.json";
import contohCariRentangSalah from "./contoh/cari-rentang-salah.json";

/**
 * Kontrak pencarian jejak audit (F-014; TASK-014; APV-03, APV-05).
 *
 * - Hanya Owner dan Manager (APV-05); peran lain mendapat `AKSES_DITOLAK`. Server memakai hak `APV SETUJUI`
 *   dari matriks migrasi 0005, satu-satunya hak yang dipegang tepat Owner dan Manager (keputusan terbuka N25).
 * - Pencarian dikirim sebagai isi JSON `POST`, bukan parameter URL, agar id orang tidak tercatat di log alamat.
 * - Jejak audit hanya bisa dibaca; tidak ada endpoint untuk mengubah atau menghapusnya (APV-04).
 * - Hasil diurutkan terbaru dulu. `berikutnya` dipakai sebagai `sebelum` untuk halaman berikutnya;
 *   `null` berarti sudah habis.
 * - Rentang tanggal memakai tanggal WIB dan inklusif: `dari` mulai pukul 00.00, `sampai` sampai pukul 23.59.59.
 */

/** Kode tindakan, misalnya `AKUN_DIBLOKIR`. Daftarnya bertambah per task, jadi klien tidak boleh menganggapnya tetap. */
const skemaKodeTindakan = z.string().regex(/^[A-Z][A-Z0-9_]{0,99}$/);
/** Jenis objek sama dengan nama tabelnya, misalnya `pengguna`. */
const skemaJenisObjek = z.string().regex(/^[a-z][a-z0-9_]{0,99}$/, "Jenis objek tidak dikenal.");
const skemaTanggalWib = z.iso.date({ error: "Tanggal harus berformat YYYY-MM-DD." });
/** Kursor halaman: nomor urut catatan terakhir di halaman sebelumnya. */
const skemaKursor = z.string().regex(/^[1-9][0-9]{0,18}$/, "Kursor halaman tidak valid.");
const skemaDataAudit = z.record(z.string(), z.unknown()).nullable();

export const skemaPermintaanCariJejakAudit = z
  .object({
    /** Per orang: catatan yang pelakunya akun ini. */
    pelakuId: z.uuid("Id pelaku tidak valid.").optional(),
    /** Per objek: wajib diisi bersama `objekId`. */
    jenisObjek: skemaJenisObjek.optional(),
    objekId: z.uuid("Id objek tidak valid.").optional(),
    dari: skemaTanggalWib.optional(),
    sampai: skemaTanggalWib.optional(),
    /** Jumlah catatan per halaman, 1–100; bawaan 50. */
    batas: z.int().min(1).max(100).default(50),
    sebelum: skemaKursor.nullable().optional(),
  })
  .strict()
  .refine((p) => p.objekId === undefined || p.jenisObjek !== undefined, {
    error: "Isi jenis objek bila mencari per objek.",
    path: ["jenisObjek"],
  })
  .refine((p) => p.dari === undefined || p.sampai === undefined || p.dari <= p.sampai, {
    error: "Tanggal akhir tidak boleh sebelum tanggal awal.",
    path: ["sampai"],
  });

export const skemaJejakAudit = z
  .object({
    id: z.string().min(1),
    waktu: skemaWaktu,
    tindakan: skemaKodeTindakan,
    pelaku: z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict(),
    objek: z.object({ jenis: skemaJenisObjek, id: z.string().min(1) }).strict(),
    dataSebelum: skemaDataAudit,
    dataSesudah: skemaDataAudit,
    alasan: z.string().min(1).nullable(),
    namaPerangkat: z.string().min(1).nullable(),
  })
  .strict();

export const skemaResponsCariJejakAudit = z
  .object({ jejak: z.array(skemaJejakAudit), berikutnya: skemaKursor.nullable() })
  .strict();

export type PermintaanCariJejakAudit = z.input<typeof skemaPermintaanCariJejakAudit>;
export type JejakAudit = z.infer<typeof skemaJejakAudit>;
export type ResponsCariJejakAudit = z.infer<typeof skemaResponsCariJejakAudit>;

/** POST /api/v1/jejak-audit/cari — cari jejak audit per orang, objek, dan rentang tanggal (APV-05). */
export const endpointCariJejakAudit = {
  id: "cariJejakAudit",
  metode: "POST",
  jalur: "/api/v1/jejak-audit/cari",
  ringkasan: "Cari jejak audit per orang, objek, dan rentang tanggal",
  permintaan: skemaPermintaanCariJejakAudit,
  respons: { status: 200, deskripsi: "Catatan audit, terbaru di atas", skema: skemaResponsCariJejakAudit },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "cari-permintaan.json", data: contohCariPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "cari-berhasil.json", data: contohCariBerhasil },
    { nama: "rentang-salah", jenis: "galat", berkas: "cari-rentang-salah.json", data: contohCariRentangSalah },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsCariJejakAudit>;

export const kontrakJejakAudit: KontrakModul = {
  modul: "jejak-audit",
  endpoint: [endpointCariJejakAudit],
};
