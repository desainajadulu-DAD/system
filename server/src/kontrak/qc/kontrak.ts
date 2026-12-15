import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohAntreanBerhasil from "./contoh/antrean-berhasil.json";
import contohAntreanKosong from "./contoh/antrean-kosong.json";
import contohAntreanPermintaan from "./contoh/antrean-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailCetak from "./contoh/detail-cetak.json";
import contohDetailLihatSaja from "./contoh/detail-lihat-saja.json";
import contohDetailPerbaikan from "./contoh/detail-perbaikan.json";
import contohDetailTanpaFoto from "./contoh/detail-tanpa-foto.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohFotoBerhasil from "./contoh/foto-berhasil.json";
import contohFotoTerlaluBesar from "./contoh/foto-terlalu-besar.json";
import contohHasilFotoWajib from "./contoh/hasil-foto-wajib.json";
import contohHasilLulus from "./contoh/hasil-lulus.json";
import contohHasilPerbaikan from "./contoh/hasil-perbaikan.json";
import contohHasilPermintaanLulus from "./contoh/hasil-permintaan-lulus.json";
import contohHasilPermintaanPerbaikan from "./contoh/hasil-permintaan-perbaikan.json";
import contohHasilPermintaanTolak from "./contoh/hasil-permintaan-tolak.json";
import contohHasilSudahDiubah from "./contoh/hasil-sudah-diubah.json";
import contohHasilTolak from "./contoh/hasil-tolak.json";

/**
 * Kontrak QC (quality control, pemeriksaan mutu) untuk HP (F-053; QC-01 sampai QC-04; TASK-057 frontend Android,
 * dipenuhi server di TASK-053).
 *
 * Aturan yang dikunci kontrak ini:
 * - Checklist QC berasal dari **templat produk** (QC-01) dengan kelompok SOP bagian 10: ukuran, bahan, warna,
 *   finishing, konstruksi, fungsi, jumlah, kebersihan dan kemasan. Butir dan acuannya dikirim server; aplikasi tidak
 *   menulis angka ukuran atau toleransi sendiri.
 * - Pemeriksa: Ayura untuk Jalur Cetak, Heru untuk Jalur Proyek (QC-02). Antrean hanya memuat jalur peran pelaku.
 * - Hasil `LULUS` (semua butir sesuai), `PERBAIKAN` (alasan dan penanggung jawab wajib), atau `TOLAK` (alasan wajib,
 *   lalu **menunggu keputusan Manager**, dan Owner bila ada biaya) (QC-03). Keputusan Manager ada di modul
 *   persetujuan, bukan di layar ini.
 * - **Foto bukti wajib** untuk Jalur Proyek dan pesanan custom; hasil tanpa foto ditolak `QC_FOTO_WAJIB` (QC-04).
 *   Foto dikirim langsung, bukan lewat antrean unggah, karena hasil QC baru bisa disimpan setelah foto diterima.
 * - QC lulus memicu invoice pelunasan di server (QC-05); layar ini **tidak menampilkan data uang**.
 * - Pekerjaan yang dikembalikan untuk perbaikan kembali ke antrean `MENUNGGU` setelah perbaikan selesai; setiap
 *   pemeriksaan tercatat sebagai putaran di riwayat dan tidak diubah.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaId = z.string().min(1);
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();

export const DAFTAR_STATUS_QC = ["MENUNGGU", "PERBAIKAN", "MENUNGGU_KEPUTUSAN", "LULUS", "DITOLAK"] as const;
const skemaStatusQc = z.enum(DAFTAR_STATUS_QC);
export type StatusQc = (typeof DAFTAR_STATUS_QC)[number];

/** Status yang masih tampil di antrean QC. */
export const STATUS_ANTREAN_QC: readonly StatusQc[] = ["MENUNGGU", "PERBAIKAN", "MENUNGGU_KEPUTUSAN"];

export const DAFTAR_HASIL_QC = ["LULUS", "PERBAIKAN", "TOLAK"] as const;
const skemaHasilQc = z.enum(DAFTAR_HASIL_QC);

/** Kelompok butir QC sesuai SOP bagian 10. */
export const DAFTAR_KELOMPOK_QC = ["UKURAN", "BAHAN", "WARNA", "FINISHING", "KONSTRUKSI", "FUNGSI", "JUMLAH", "KEBERSIHAN_KEMASAN"] as const;

export const TIPE_FOTO_QC = ["image/jpeg", "image/png", "image/webp"] as const;

const skemaJalur = z.enum(["CETAK", "PROYEK"]);

const skemaPesananQc = z
  .object({
    id: skemaId,
    nomor: z.string().min(1),
    judul: z.string().min(1).max(200),
    pelanggan: skemaOrang,
  })
  .strict();

const bidangRingkas = {
  id: skemaId,
  /** `true` untuk data contoh; layar wajib memberi label DEMO. */
  demo: z.boolean(),
  pesanan: skemaPesananQc,
  /** SPK yang selesai dan masuk QC. */
  spk: z.object({ id: skemaId, nomor: z.string().min(1) }).strict(),
  jalur: skemaJalur,
  status: skemaStatusQc,
  /** Pemeriksaan ke berapa; naik setiap kali pekerjaan kembali dari perbaikan. */
  putaran: z.int().min(1),
  /** Foto bukti wajib untuk Jalur Proyek dan pesanan custom (QC-04). */
  fotoWajib: z.boolean(),
  /** Ayura untuk cetak, Heru untuk proyek (QC-02). */
  pemeriksa: skemaOrang,
  tenggat: skemaTanggal.nullable(),
  terlambat: z.boolean(),
  diubahPada: skemaWaktu,
};

export const skemaRingkasQc = z
  .object(bidangRingkas)
  .strict()
  .refine((q) => q.jalur === "CETAK" || q.fotoWajib, { error: "Foto bukti selalu wajib untuk Jalur Proyek." });

const skemaButir = z
  .object({
    id: skemaId,
    kelompok: z.enum(DAFTAR_KELOMPOK_QC),
    nama: z.string().min(1).max(100),
    /** Acuan dari salinan spesifikasi SPK, misalnya ukuran atau bahan yang dipesan. */
    acuan: z.string().min(1).max(300),
  })
  .strict();

const skemaFoto = z
  .object({
    id: skemaId,
    tipe: z.enum(TIPE_FOTO_QC),
    ukuranByte: z.int().min(1),
    url: z.string().startsWith("/api/v1/"),
    /** Putaran QC saat foto diambil. */
    putaran: z.int().min(1),
    oleh: skemaOrang,
    pada: skemaWaktu,
  })
  .strict();

const skemaCatatanButir = z.object({ butirId: skemaId, catatan: z.string().min(1).max(300) }).strict();

const skemaRiwayat = z
  .object({
    putaran: z.int().min(1),
    hasil: skemaHasilQc,
    alasan: z.string().min(1).max(500).nullable(),
    /** Penanggung jawab perbaikan; hanya untuk hasil `PERBAIKAN`. */
    penanggungJawab: skemaOrang.nullable(),
    /** Butir yang tidak sesuai beserta catatannya. */
    butirTidakSesuai: z.array(skemaCatatanButir),
    oleh: skemaOrang,
    pada: skemaWaktu,
  })
  .strict()
  .refine((r) => (r.hasil === "LULUS") === (r.alasan === null), { error: "Alasan wajib untuk hasil perbaikan atau tolak." })
  .refine((r) => (r.hasil === "PERBAIKAN") === (r.penanggungJawab !== null), { error: "Penanggung jawab hanya dan wajib untuk hasil perbaikan." })
  .refine((r) => r.hasil !== "LULUS" || r.butirTidakSesuai.length === 0, { error: "Hasil lulus berarti semua butir sesuai." });

const KODE_TINDAKAN_QC = ["SIMPAN_HASIL", "UNGGAH_FOTO"] as const;
export type KodeTindakanQc = (typeof KODE_TINDAKAN_QC)[number];

const skemaTindakan = z
  .object({
    kode: z.enum(KODE_TINDAKAN_QC),
    label: z.string().min(1),
    boleh: z.boolean(),
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib ada bila dan hanya bila tindakan belum boleh." });

export const skemaDetailQc = z
  .object({
    ...bidangRingkas,
    /** Penanda penguncian optimis; naik setiap kali QC berubah. */
    versiData: z.int().min(1),
    /** Salinan spesifikasi final dari SPK; tidak berubah walau katalog berubah. */
    spesifikasi: z.array(z.object({ label: z.string().min(1).max(100), nilai: z.string().min(1).max(500) }).strict()).min(1),
    /** Checklist dari templat produk (QC-01), urut kelompok SOP. */
    butir: z.array(skemaButir).min(1),
    /** Terbaru lebih dulu; foto semua putaran. */
    foto: z.array(skemaFoto),
    /** Terbaru lebih dulu; satu baris per putaran yang sudah diputuskan. */
    riwayat: z.array(skemaRiwayat),
    /** Pilihan penanggung jawab perbaikan, dari tim jalur pesanan. */
    pilihanPenanggungJawab: z.array(skemaOrang),
    tindakan: z.array(skemaTindakan),
  })
  .strict()
  .refine((q) => q.jalur === "CETAK" || q.fotoWajib, { error: "Foto bukti selalu wajib untuk Jalur Proyek." })
  .refine((q) => new Set(q.butir.map((b) => b.id)).size === q.butir.length, { error: "Id butir tidak boleh berulang." })
  .refine((q) => q.foto.every((f) => f.putaran <= q.putaran), { error: "Foto tidak boleh dari putaran yang belum ada." })
  .refine((q) => q.riwayat.every((r) => r.butirTidakSesuai.every((c) => q.butir.some((b) => b.id === c.butirId))), {
    error: "Catatan riwayat hanya untuk butir QC ini.",
  })
  .refine((q) => q.riwayat.every((r, i) => r.putaran === q.riwayat.length - i), { error: "Riwayat harus urut putaran terbaru lebih dulu." })
  .refine(
    (q) => {
      // Putaran berjalan belum diputuskan saat MENUNGGU; status lain mengikuti hasil putaran terakhir.
      const terakhir = q.riwayat.at(0);
      switch (q.status) {
        case "MENUNGGU":
          return q.riwayat.length === q.putaran - 1 && (terakhir === undefined || terakhir.hasil === "PERBAIKAN");
        case "PERBAIKAN":
          return q.riwayat.length === q.putaran && terakhir?.hasil === "PERBAIKAN";
        case "MENUNGGU_KEPUTUSAN":
        case "DITOLAK":
          return q.riwayat.length === q.putaran && terakhir?.hasil === "TOLAK";
        case "LULUS":
          return q.riwayat.length === q.putaran && terakhir?.hasil === "LULUS";
      }
    },
    { error: "Status QC harus sesuai riwayat putaran." },
  )
  .refine((q) => q.tindakan.every((t) => q.status === "MENUNGGU" || !t.boleh), { error: "Tindakan hanya boleh saat QC menunggu pemeriksaan." })
  .refine(
    (q) => {
      // Simpan hasil tidak boleh selama foto wajib belum ada di putaran berjalan.
      const simpan = q.tindakan.find((t) => t.kode === "SIMPAN_HASIL");
      const adaFoto = q.foto.some((f) => f.putaran === q.putaran);
      return simpan === undefined || !simpan.boleh || !q.fotoWajib || adaFoto;
    },
    { error: "Simpan hasil belum boleh sebelum foto bukti wajib diambil." },
  )
  .refine((q) => new Set(q.tindakan.map((t) => t.kode)).size === q.tindakan.length, { error: "Kode tindakan tidak boleh berulang." });

export const skemaResponsQc = z.object({ qc: skemaDetailQc }).strict();

export const skemaKueriAntreanQc = z
  .object({
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsAntreanQc = z
  .object({
    /** Menunggu pemeriksaan lebih dulu (urut tenggat), lalu sedang diperbaiki, lalu menunggu keputusan Manager. */
    qc: z.array(skemaRingkasQc),
    kursorBerikutnya: z.string().min(1).nullable(),
  })
  .strict()
  .refine((a) => a.qc.every((q) => STATUS_ANTREAN_QC.includes(q.status)), { error: "Antrean hanya memuat QC yang belum selesai." });

const skemaTeksAlasan = (nama: string) =>
  z
    .string()
    .trim()
    .min(5, `${nama} minimal 5 huruf.`)
    .max(500, `${nama} paling banyak 500 huruf.`);

export const skemaPermintaanHasilQc = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    /** Satu baris untuk setiap butir checklist. */
    butir: z
      .array(
        z
          .object({
            butirId: skemaId,
            sesuai: z.boolean(),
            catatan: z.string().trim().min(1, "Catatan butir tidak sesuai wajib diisi.").max(300).nullable(),
          })
          .strict()
          .refine((b) => b.sesuai || b.catatan !== null, { error: "Catatan wajib untuk butir yang tidak sesuai." }),
      )
      .min(1),
    hasil: skemaHasilQc,
    alasan: skemaTeksAlasan("Alasan").nullable(),
    penanggungJawabId: skemaId.nullable(),
  })
  .strict()
  .refine((p) => new Set(p.butir.map((b) => b.butirId)).size === p.butir.length, { error: "Butir tidak boleh berulang." })
  .refine((p) => p.hasil !== "LULUS" || p.butir.every((b) => b.sesuai), { error: "QC lulus hanya bila semua butir sesuai." })
  .refine((p) => (p.hasil === "LULUS") === (p.alasan === null), { error: "Alasan wajib untuk perbaikan atau tolak, dan kosong untuk lulus." })
  .refine((p) => (p.hasil === "PERBAIKAN") === (p.penanggungJawabId !== null), { error: "Penanggung jawab wajib untuk perbaikan saja." })
  .refine((p) => p.hasil === "LULUS" || p.butir.some((b) => !b.sesuai), { error: "Tandai minimal satu butir yang tidak sesuai." });

export type RingkasQc = z.infer<typeof skemaRingkasQc>;
export type DetailQc = z.infer<typeof skemaDetailQc>;
export type ResponsAntreanQc = z.infer<typeof skemaResponsAntreanQc>;
export type PermintaanHasilQc = z.infer<typeof skemaPermintaanHasilQc>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak };

/** GET /api/v1/qc — antrean QC jalur pelaku. */
export const endpointAntreanQc = {
  id: "antreanQc",
  metode: "GET",
  jalur: "/api/v1/qc",
  ringkasan: "Antrean QC",
  kueri: skemaKueriAntreanQc,
  respons: { status: 200, deskripsi: "QC yang belum selesai untuk jalur pelaku", skema: skemaResponsAntreanQc },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "antrean-permintaan.json", data: contohAntreanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "antrean-berhasil.json", data: contohAntreanBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "antrean-kosong.json", data: contohAntreanKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAntreanQc>;

/** GET /api/v1/qc/{id} — checklist, foto, riwayat putaran, dan tindakan. */
export const endpointDetailQc = {
  id: "detailQc",
  metode: "GET",
  jalur: "/api/v1/qc/{id}",
  ringkasan: "Rincian QC",
  respons: { status: 200, deskripsi: "Rincian QC dan tindakan untuk peran pelaku", skema: skemaResponsQc },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "tanpa-foto", jenis: "berhasil", berkas: "detail-tanpa-foto.json", data: contohDetailTanpaFoto },
    { nama: "cetak", jenis: "berhasil", berkas: "detail-cetak.json", data: contohDetailCetak },
    { nama: "perbaikan", jenis: "berhasil", berkas: "detail-perbaikan.json", data: contohDetailPerbaikan },
    { nama: "lihat-saja", jenis: "berhasil", berkas: "detail-lihat-saja.json", data: contohDetailLihatSaja },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsQc>;

/** POST /api/v1/qc/{id}/foto — unggah satu foto bukti QC untuk putaran berjalan (QC-04). */
export const endpointFotoQc = {
  id: "fotoQc",
  metode: "POST",
  jalur: "/api/v1/qc/{id}/foto",
  ringkasan: "Unggah foto bukti QC",
  permintaanBerkas: {
    tipe: TIPE_FOTO_QC,
    keterangan: "Satu foto bukti QC, isi permintaan berupa berkas biner. Foto sama (hash sama) tidak berlipat.",
  },
  respons: { status: 200, deskripsi: "QC dengan foto baru", skema: skemaResponsQc },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_TIDAK_SAH", "BERKAS_TIDAK_DIDUKUNG", "BERKAS_TERLALU_BESAR"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "foto-berhasil.json", data: contohFotoBerhasil },
    { nama: "terlalu-besar", jenis: "galat", berkas: "foto-terlalu-besar.json", data: contohFotoTerlaluBesar },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsQc>;

/** POST /api/v1/qc/{id}/hasil — simpan hasil QC putaran berjalan (QC-03). */
export const endpointHasilQc = {
  id: "hasilQc",
  metode: "POST",
  jalur: "/api/v1/qc/{id}/hasil",
  ringkasan: "Simpan hasil QC",
  permintaan: skemaPermintaanHasilQc,
  respons: { status: 200, deskripsi: "QC sesudah hasil disimpan", skema: skemaResponsQc },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "QC_SUDAH_DIUBAH", "QC_FOTO_WAJIB", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan-lulus", jenis: "permintaan", berkas: "hasil-permintaan-lulus.json", data: contohHasilPermintaanLulus },
    { nama: "lulus", jenis: "berhasil", berkas: "hasil-lulus.json", data: contohHasilLulus },
    { nama: "permintaan-perbaikan", jenis: "permintaan", berkas: "hasil-permintaan-perbaikan.json", data: contohHasilPermintaanPerbaikan },
    { nama: "perbaikan", jenis: "berhasil", berkas: "hasil-perbaikan.json", data: contohHasilPerbaikan },
    { nama: "permintaan-tolak", jenis: "permintaan", berkas: "hasil-permintaan-tolak.json", data: contohHasilPermintaanTolak },
    { nama: "tolak", jenis: "berhasil", berkas: "hasil-tolak.json", data: contohHasilTolak },
    { nama: "foto-wajib", jenis: "galat", berkas: "hasil-foto-wajib.json", data: contohHasilFotoWajib },
    { nama: "sudah-diubah", jenis: "galat", berkas: "hasil-sudah-diubah.json", data: contohHasilSudahDiubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsQc>;

export const kontrakQc: KontrakModul = {
  modul: "qc",
  endpoint: [endpointAntreanQc, endpointDetailQc, endpointFotoQc, endpointHasilQc],
};
