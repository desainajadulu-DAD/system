import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import { skemaJalurPesanan } from "@/kontrak/status-pesanan/kontrak";
import { DAFTAR_STATUS_PESANAN, type StatusPesanan } from "@/komponen/status-pesanan";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBuatBelumDisetujui from "./contoh/buat-belum-disetujui.json";
import contohBuatBerhasil from "./contoh/buat-berhasil.json";
import contohBuatPermintaan from "./contoh/buat-permintaan.json";
import contohBuatSudahAda from "./contoh/buat-sudah-ada.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarDesainer from "./contoh/daftar-desainer.json";
import contohDaftarKosong from "./contoh/daftar-kosong.json";
import contohDaftarPermintaan from "./contoh/daftar-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailDesainer from "./contoh/detail-desainer.json";
import contohDetailMenungguDp from "./contoh/detail-menunggu-dp.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohTindakanBerhasil from "./contoh/tindakan-berhasil.json";
import contohTindakanDpBelum from "./contoh/tindakan-dp-belum.json";
import contohTindakanPermintaan from "./contoh/tindakan-permintaan.json";
import contohTindakanSudahDiubah from "./contoh/tindakan-sudah-diubah.json";
import contohTindakanTidakSah from "./contoh/tindakan-tidak-sah.json";
import contohUbahCatatanBerhasil from "./contoh/ubah-catatan-berhasil.json";
import contohUbahCatatanPermintaan from "./contoh/ubah-catatan-permintaan.json";

/**
 * Kontrak pesanan untuk staf (F-034; PSN-02 sampai PSN-05, PSN-09; TASK-040 frontend, dipenuhi server di TASK-034).
 *
 * Aturan yang dikunci kontrak ini:
 * - Pesanan punya satu **pekerjaan per jalur** (Cetak, Proyek); pesanan gabungan punya keduanya (PSN-03).
 *   Status pesanan dihitung server dari status pekerjaannya.
 * - Tanda **terlambat** dihitung server dari tenggat (PSN-05); aplikasi tidak menghitungnya sendiri.
 * - Data uang (`pembayaran`, harga baris) bernilai `null` untuk peran tanpa hak lihat pembayaran (BYR), misalnya
 *   Desainer dan Kepala Produksi (PRD bagian 2). Layar tidak menebak angkanya.
 * - Daftar `tindakan` hanya berisi tindakan yang **boleh** untuk peran pelaku; tindakan yang terhalang syarat
 *   (misalnya DP belum terverifikasi, PSN-04) tetap tampil dengan `boleh: false` dan alasannya. Server tetap
 *   menolak tindakan yang dipanggil di luar daftar ini.
 * - Setiap tindakan memindahkan status lewat transisi sah PRD 5.2 saja ([TINDAKAN_SAH]); penguncian optimis lewat
 *   `versiData`, dan ketukan ganda aman lewat `kunciIdempotensi`.
 */

const skemaStatusPesanan = z.enum(DAFTAR_STATUS_PESANAN);
const skemaJalurPekerjaan = z.enum(["CETAK", "PROYEK"]);
const skemaKunciIdempotensi = z.uuid();

export const DAFTAR_KODE_TINDAKAN = [
  "MULAI_DESAIN",
  "MULAI_PRODUKSI",
  "KIRIM_DRAF_DESAIN",
  "MINTA_REVISI_DESAIN",
  "SELESAI_PRODUKSI",
  "PERLU_PERBAIKAN",
  "SELESAI_PERBAIKAN",
  "LULUS_QC",
  "TUTUP_PESANAN",
  "AJUKAN_PEMBATALAN",
] as const;
export type KodeTindakanPesanan = (typeof DAFTAR_KODE_TINDAKAN)[number];
const skemaKodeTindakan = z.enum(DAFTAR_KODE_TINDAKAN);

/**
 * Status asal yang sah untuk setiap tindakan, mengikuti diagram PRD 5.2. Status tujuan ditentukan server
 * (misalnya `LULUS_QC` ke `MENUNGGU_PELUNASAN` atau `SIAP_DISERAHKAN` tergantung saldo).
 */
export const TINDAKAN_SAH: Record<KodeTindakanPesanan, readonly StatusPesanan[]> = {
  MULAI_DESAIN: ["MENUNGGU_DP"],
  MULAI_PRODUKSI: ["MENUNGGU_DP", "MENUNGGU_PERSETUJUAN_DESAIN"],
  KIRIM_DRAF_DESAIN: ["PROSES_DESAIN"],
  MINTA_REVISI_DESAIN: ["MENUNGGU_PERSETUJUAN_DESAIN"],
  SELESAI_PRODUKSI: ["PRODUKSI"],
  PERLU_PERBAIKAN: ["QC"],
  SELESAI_PERBAIKAN: ["PERBAIKAN"],
  LULUS_QC: ["QC"],
  TUTUP_PESANAN: ["SIAP_DISERAHKAN"],
  AJUKAN_PEMBATALAN: ["PENAWARAN_TERKIRIM", "MENUNGGU_DP", "PROSES_DESAIN", "PRODUKSI"],
};

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaPenanggungJawab = z.object({ id: z.string().min(1), nama: z.string().min(1), peran: z.string().min(1) }).strict();

/** Ringkasan uang untuk daftar; `null` bila peran tidak boleh melihat pembayaran. */
const skemaRingkasBayar = z
  .object({ totalRp: skemaRupiah, sisaRp: skemaRupiah, dpTerverifikasi: z.boolean() })
  .strict()
  .refine((b) => b.sisaRp <= b.totalRp, { error: "Sisa tagihan tidak boleh melebihi total." });

const skemaStatusPekerjaanRingkas = z.object({ jalur: skemaJalurPekerjaan, status: skemaStatusPesanan }).strict();

/** Jalur pesanan harus cocok dengan pekerjaannya: satu pekerjaan sejalur, atau gabungan Cetak dan Proyek. */
function jalurCocok(jalur: z.infer<typeof skemaJalurPesanan>, daftar: readonly { jalur: "CETAK" | "PROYEK" }[]): boolean {
  const ada = new Set(daftar.map((p) => p.jalur));
  if (ada.size !== daftar.length) return false;
  return jalur === "GABUNGAN" ? ada.size === 2 : ada.size === 1 && ada.has(jalur);
}

export const skemaRingkasPesanan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    /** `true` untuk data contoh; layar wajib memberi label DEMO. */
    demo: z.boolean(),
    jalur: skemaJalurPesanan,
    judul: z.string().min(1).max(200),
    pelanggan: skemaOrang,
    status: skemaStatusPesanan,
    pekerjaan: z.array(skemaStatusPekerjaanRingkas).min(1).max(2),
    /** Tanggal tenggat yang disepakati; `null` bila belum dijadwalkan. */
    tenggat: skemaTanggal.nullable(),
    /** Dihitung server dari tenggat (PSN-05). */
    terlambat: z.boolean(),
    penanggungJawab: skemaPenanggungJawab.nullable(),
    pembayaran: skemaRingkasBayar.nullable(),
    diubahPada: skemaWaktu,
  })
  .strict()
  .refine((p) => jalurCocok(p.jalur, p.pekerjaan), { error: "Pekerjaan harus sesuai jalur pesanan." })
  .refine((p) => !p.terlambat || p.tenggat !== null, { error: "Pesanan tanpa tenggat tidak bisa terlambat." });

// ---------------------------------------------------------------------------------------------
// Daftar (PSN-09)
// ---------------------------------------------------------------------------------------------

export const skemaKueriDaftarPesanan = z
  .object({
    /** Tanpa status: semua pesanan yang belum `SELESAI` atau `DIBATALKAN`. */
    status: skemaStatusPesanan.optional(),
    /** `CETAK` atau `PROYEK` ikut mencakup pesanan gabungan yang punya pekerjaan di jalur itu. */
    jalur: skemaJalurPesanan.optional(),
    /** Id pengguna, atau `SAYA` untuk pesanan yang menjadi tanggung jawab pelaku. */
    penanggungJawab: z.string().min(1).max(64).optional(),
    tenggat: z.enum(["HARI_INI", "TUJUH_HARI"]).optional(),
    terlambat: z.literal("ya").optional(),
    cari: z.string().trim().min(1).max(100).optional(),
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsDaftarPesanan = z
  .object({
    pesanan: z.array(skemaRingkasPesanan),
    /** Kursor halaman berikutnya; `null` bila sudah habis. */
    kursorBerikutnya: z.string().min(1).nullable(),
    /** Staf yang bisa dipilih di saringan penanggung jawab. */
    pilihanPenanggungJawab: z.array(skemaPenanggungJawab),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------------------------

const skemaItemPekerjaan = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1),
    /** Salinan spesifikasi saat pesanan dibuat (ukuran, bahan, finishing). */
    spesifikasi: z.string().min(1).nullable(),
    jumlah: z.string().min(1),
    /** `null` bila peran tidak boleh melihat harga. */
    subtotalRp: skemaRupiah.nullable(),
  })
  .strict();

const skemaPekerjaan = z
  .object({
    id: z.string().min(1),
    jalur: skemaJalurPekerjaan,
    status: skemaStatusPesanan,
    penanggungJawab: skemaPenanggungJawab.nullable(),
    item: z.array(skemaItemPekerjaan).min(1),
  })
  .strict();

const skemaRiwayatStatus = z
  .object({
    status: skemaStatusPesanan,
    /** Jalur pekerjaan yang berpindah; `null` untuk perpindahan status pesanan secara keseluruhan. */
    jalur: skemaJalurPekerjaan.nullable(),
    pada: skemaWaktu,
    oleh: skemaOrang.nullable(),
    catatan: z.string().min(1).nullable(),
  })
  .strict();

const skemaPembayaranPesanan = z
  .object({
    id: z.string().min(1),
    jenis: z.enum(["DP", "TERMIN", "PELUNASAN"]),
    nominalRp: z.int().min(1),
    metode: z.enum(["TUNAI", "QRIS", "TRANSFER"]),
    status: z.enum(["MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITOLAK"]),
    dicatatPada: skemaWaktu,
  })
  .strict();

const jumlahStatus = (daftar: readonly z.infer<typeof skemaPembayaranPesanan>[], status: string) =>
  daftar.filter((b) => b.status === status).reduce((t, b) => t + b.nominalRp, 0);

const skemaRincianBayar = z
  .object({
    /** Total tagihan: jumlah harga baris + biaya tambahan - diskon, salinan dari versi penawaran yang disetujui. */
    totalRp: skemaRupiah,
    /** Biaya tambahan penawaran (misalnya ongkos pasang) yang tidak menjadi baris pekerjaan. */
    biayaTambahanRp: skemaRupiah,
    diskonRp: skemaRupiah,
    /** Hanya dana yang sudah diverifikasi Manager; bukti yang belum dicocokkan tidak dihitung. */
    terverifikasiRp: skemaRupiah,
    menungguVerifikasiRp: skemaRupiah,
    sisaRp: skemaRupiah,
    /** DP minimal sebelum desain atau produksi (persen DP dari pengaturan, atau termin pertama Jalur Proyek). */
    dpSyaratRp: skemaRupiah,
    dpTerverifikasi: z.boolean(),
    riwayat: z.array(skemaPembayaranPesanan),
  })
  .strict()
  .refine((b) => b.terverifikasiRp === jumlahStatus(b.riwayat, "TERVERIFIKASI"), {
    error: "Dana terverifikasi harus jumlah pembayaran berstatus TERVERIFIKASI.",
  })
  .refine((b) => b.menungguVerifikasiRp === jumlahStatus(b.riwayat, "MENUNGGU_VERIFIKASI"), {
    error: "Dana menunggu harus jumlah pembayaran berstatus MENUNGGU_VERIFIKASI.",
  })
  .refine((b) => b.sisaRp === Math.max(0, b.totalRp - b.terverifikasiRp), { error: "Sisa harus total dikurangi dana terverifikasi." })
  .refine((b) => b.dpTerverifikasi === (b.terverifikasiRp >= b.dpSyaratRp), {
    error: "Tanda DP terverifikasi harus sesuai dana terverifikasi.",
  });

const skemaTindakan = z
  .object({
    kode: skemaKodeTindakan,
    label: z.string().min(1),
    /** Pekerjaan yang dipindahkan; `null` untuk tindakan atas pesanan keseluruhan. */
    pekerjaanId: z.string().min(1).nullable(),
    butuhAlasan: z.boolean(),
    boleh: z.boolean(),
    /** Alasan tombol nonaktif, ditampilkan apa adanya. */
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib ada bila dan hanya bila tindakan belum boleh." });

export const skemaDetailPesanan = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    demo: z.boolean(),
    /** Penanda penguncian optimis; naik setiap kali pesanan berubah. */
    versiData: z.int().min(1),
    jalur: skemaJalurPesanan,
    judul: z.string().min(1).max(200),
    asal: z.enum(["PENAWARAN", "KASIR"]),
    penawaran: z.object({ id: z.string().min(1), nomor: z.string().min(1), versi: z.int().min(1) }).strict().nullable(),
    pelanggan: skemaOrang,
    status: skemaStatusPesanan,
    tenggat: skemaTanggal.nullable(),
    terlambat: z.boolean(),
    penanggungJawab: skemaPenanggungJawab.nullable(),
    pekerjaan: z.array(skemaPekerjaan).min(1).max(2),
    riwayat: z.array(skemaRiwayatStatus).min(1),
    pembayaran: skemaRincianBayar.nullable(),
    tindakan: z.array(skemaTindakan),
    catatan: z.string().min(1).nullable(),
    /** `true` bila peran pelaku boleh mengubah catatan internal pesanan (PSN KELOLA). */
    bolehUbahCatatan: z.boolean(),
    dibuatPada: skemaWaktu,
    diubahPada: skemaWaktu,
  })
  .strict()
  .refine((p) => jalurCocok(p.jalur, p.pekerjaan), { error: "Pekerjaan harus sesuai jalur pesanan." })
  .refine((p) => !p.terlambat || p.tenggat !== null, { error: "Pesanan tanpa tenggat tidak bisa terlambat." })
  .refine((p) => (p.asal === "PENAWARAN") === (p.penawaran !== null), { error: "Pesanan dari penawaran wajib merujuk penawarannya." })
  .refine((p) => p.riwayat.every((r, i) => i === 0 || r.pada >= p.riwayat[i - 1].pada), { error: "Riwayat harus urut waktu." })
  .refine((p) => p.pekerjaan.flatMap((k) => k.item).every((i) => (i.subtotalRp === null) === (p.pembayaran === null)), {
    error: "Harga baris disembunyikan bila dan hanya bila pembayaran disembunyikan.",
  })
  .refine(
    (p) =>
      p.pembayaran === null ||
      p.pembayaran.totalRp ===
        p.pekerjaan.flatMap((k) => k.item).reduce((t, i) => t + (i.subtotalRp ?? 0), 0) + p.pembayaran.biayaTambahanRp - p.pembayaran.diskonRp,
    { error: "Total pembayaran harus jumlah subtotal item ditambah biaya tambahan dikurangi diskon." },
  )
  .refine(
    (p) =>
      p.tindakan.every((t) => {
        const asal = t.pekerjaanId === null ? p.status : p.pekerjaan.find((k) => k.id === t.pekerjaanId)?.status;
        return asal !== undefined && TINDAKAN_SAH[t.kode].includes(asal);
      }),
    { error: "Setiap tindakan harus transisi sah dari status pesanan atau pekerjaannya (PRD 5.2)." },
  );

export const skemaResponsPesanan = z.object({ pesanan: skemaDetailPesanan }).strict();

export const skemaPermintaanTindakanPesanan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    kode: skemaKodeTindakan,
    pekerjaanId: z.string().min(1).nullable(),
    alasan: z.string().trim().min(5, "Tulis alasan minimal 5 huruf.").max(300, "Alasan paling banyak 300 huruf.").nullable(),
  })
  .strict();

export const skemaPermintaanUbahCatatan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    /** `null` atau kosong menghapus catatan. */
    catatan: z.string().trim().max(500, "Catatan paling banyak 500 huruf.").nullable(),
  })
  .strict();

/** Permintaan membuat pesanan dari penawaran yang disetujui pelanggan (PSN-01). */
export const skemaPermintaanBuatPesanan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    judul: z.string().trim().min(2, "Judul pesanan minimal 2 huruf.").max(200, "Judul pesanan paling banyak 200 huruf."),
    /** Tanggal tenggat yang disepakati dengan pelanggan; `null` bila belum dijadwalkan. */
    tenggat: skemaTanggal.nullable(),
    /** Id staf penanggung jawab; `null` berarti pembuat pesanan. */
    penanggungJawabId: z.uuid().nullable(),
    catatan: z.string().trim().max(500, "Catatan paling banyak 500 huruf.").nullable(),
  })
  .strict();

export type PermintaanBuatPesanan = z.infer<typeof skemaPermintaanBuatPesanan>;
export type RingkasPesanan = z.infer<typeof skemaRingkasPesanan>;
export type KueriDaftarPesanan = z.infer<typeof skemaKueriDaftarPesanan>;
export type ResponsDaftarPesanan = z.infer<typeof skemaResponsDaftarPesanan>;
export type DetailPesanan = z.infer<typeof skemaDetailPesanan>;
export type PermintaanTindakanPesanan = z.infer<typeof skemaPermintaanTindakanPesanan>;
export type PermintaanUbahCatatan = z.infer<typeof skemaPermintaanUbahCatatan>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
};

/** GET /api/v1/pesanan — daftar pesanan yang menjadi bagian peran pelaku, dengan saringan PSN-09. */
export const endpointDaftarPesanan = {
  id: "daftarPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan",
  ringkasan: "Daftar pesanan dengan saringan",
  kueri: skemaKueriDaftarPesanan,
  respons: { status: 200, deskripsi: "Pesanan sesuai saringan, terbaru diubah lebih dulu", skema: skemaResponsDaftarPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "daftar-permintaan.json", data: contohDaftarPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "desainer", jenis: "berhasil", berkas: "daftar-desainer.json", data: contohDaftarDesainer },
    { nama: "kosong", jenis: "berhasil", berkas: "daftar-kosong.json", data: contohDaftarKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPesanan>;

/** GET /api/v1/pesanan/{id} — rincian pesanan: garis waktu, item per jalur, pembayaran, dan tindakan peran. */
export const endpointDetailPesanan = {
  id: "detailPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}",
  ringkasan: "Rincian pesanan",
  respons: { status: 200, deskripsi: "Rincian pesanan", skema: skemaResponsPesanan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "desainer", jenis: "berhasil", berkas: "detail-desainer.json", data: contohDetailDesainer },
    { nama: "menunggu-dp", jenis: "berhasil", berkas: "detail-menunggu-dp.json", data: contohDetailMenungguDp },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

/** POST /api/v1/pesanan/{id}/tindakan — jalankan satu tindakan yang memindahkan status (PSN-02, PSN-04). */
export const endpointTindakanPesanan = {
  id: "tindakanPesanan",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/tindakan",
  ringkasan: "Jalankan tindakan pesanan",
  permintaan: skemaPermintaanTindakanPesanan,
  respons: { status: 200, deskripsi: "Status pesanan sesudah tindakan", skema: skemaResponsPesanan },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "PESANAN_SUDAH_DIUBAH",
    "TRANSISI_TIDAK_SAH",
    "DP_BELUM_TERVERIFIKASI",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tindakan-permintaan.json", data: contohTindakanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tindakan-berhasil.json", data: contohTindakanBerhasil },
    { nama: "dp-belum", jenis: "galat", berkas: "tindakan-dp-belum.json", data: contohTindakanDpBelum },
    { nama: "tidak-sah", jenis: "galat", berkas: "tindakan-tidak-sah.json", data: contohTindakanTidakSah },
    { nama: "sudah-diubah", jenis: "galat", berkas: "tindakan-sudah-diubah.json", data: contohTindakanSudahDiubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

/** PUT /api/v1/pesanan/{id}/catatan — ubah catatan internal pesanan; tidak mengubah status. */
export const endpointUbahCatatanPesanan = {
  id: "ubahCatatanPesanan",
  metode: "PUT",
  jalur: "/api/v1/pesanan/{id}/catatan",
  ringkasan: "Ubah catatan internal pesanan",
  permintaan: skemaPermintaanUbahCatatan,
  respons: { status: 200, deskripsi: "Pesanan dengan catatan baru", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PESANAN_SUDAH_DIUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-catatan-permintaan.json", data: contohUbahCatatanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-catatan-berhasil.json", data: contohUbahCatatanBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

/**
 * POST /api/v1/penawaran/{id}/pesanan — buat pesanan dari versi penawaran yang disetujui pelanggan (PSN-01, TASK-034).
 * Baris, spesifikasi, harga, biaya, diskon, dan syarat DP (termin pertama) disalin dari versi itu. Satu penawaran
 * hanya menjadi satu pesanan; pesanan mulai di `MENUNGGU_DP`.
 */
export const endpointBuatPesanan = {
  id: "buatPesananDariPenawaran",
  metode: "POST",
  jalur: "/api/v1/penawaran/{id}/pesanan",
  ringkasan: "Buat pesanan dari penawaran yang disetujui",
  permintaan: skemaPermintaanBuatPesanan,
  respons: { status: 201, deskripsi: "Pesanan baru", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PENAWARAN_BELUM_DISETUJUI", "PESANAN_SUDAH_ADA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-permintaan.json", data: contohBuatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-berhasil.json", data: contohBuatBerhasil },
    { nama: "belum-disetujui", jenis: "galat", berkas: "buat-belum-disetujui.json", data: contohBuatBelumDisetujui },
    { nama: "sudah-ada", jenis: "galat", berkas: "buat-sudah-ada.json", data: contohBuatSudahAda },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPesanan>;

export const kontrakPesanan: KontrakModul = {
  modul: "pesanan",
  endpoint: [endpointDaftarPesanan, endpointDetailPesanan, endpointTindakanPesanan, endpointUbahCatatanPesanan, endpointBuatPesanan],
};
