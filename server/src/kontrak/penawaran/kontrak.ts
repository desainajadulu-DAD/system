import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaSumberPelanggan } from "@/kontrak/pelanggan/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBuatInquiryBerhasil from "./contoh/buat-inquiry-berhasil.json";
import contohBuatInquiryPermintaan from "./contoh/buat-inquiry-permintaan.json";
import contohBuatPenawaranBerhasil from "./contoh/buat-penawaran-berhasil.json";
import contohBuatPenawaranPermintaan from "./contoh/buat-penawaran-permintaan.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarKosong from "./contoh/daftar-kosong.json";
import contohDaftarPermintaan from "./contoh/daftar-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailDisetujuiInternal from "./contoh/detail-disetujui-internal.json";
import contohDetailInquiryBerhasil from "./contoh/detail-inquiry-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohInquiryTidakDitemukan from "./contoh/inquiry-tidak-ditemukan.json";
import contohKirimBelumDisetujui from "./contoh/kirim-belum-disetujui.json";
import contohKirimBerhasil from "./contoh/kirim-berhasil.json";
import contohUbahBerhasil from "./contoh/ubah-berhasil.json";
import contohUbahPermintaan from "./contoh/ubah-permintaan.json";
import contohUbahSudahDiubah from "./contoh/ubah-sudah-diubah.json";
import contohUbahTerkunci from "./contoh/ubah-terkunci.json";
import contohTautanBaruBerhasil from "./contoh/tautan-baru-berhasil.json";
import contohTautanBaruPermintaan from "./contoh/tautan-baru-permintaan.json";
import contohVersiBaruBerhasil from "./contoh/versi-baru-berhasil.json";
import contohInquiryTerkunci from "./contoh/inquiry-terkunci.json";
import contohInquirySudahDiubah from "./contoh/inquiry-sudah-diubah.json";
import contohTugaskanSurveiBerhasil from "./contoh/tugaskan-survei-berhasil.json";
import contohTugaskanSurveiPermintaan from "./contoh/tugaskan-survei-permintaan.json";
import contohUbahInquiryBerhasil from "./contoh/ubah-inquiry-berhasil.json";
import contohUbahInquiryPermintaan from "./contoh/ubah-inquiry-permintaan.json";

/**
 * Kontrak inquiry dan penawaran untuk staf (F-030, F-031; PSN-10, PNW-01 sampai PNW-05, PNW-07; TASK-039 frontend).
 * Server memenuhinya di TASK-030 (inquiry dan survei) dan TASK-031 (penawaran berversi, diskon, termin).
 *
 * Aturan yang dikunci kontrak ini:
 * - Inquiry (brief) dicatat dulu: pelanggan, kanal masuk, jalur, ringkasan kebutuhan, survei lokasi (hanya Jalur
 *   Proyek, PSN-10), tenggat, dan item kebutuhan **tanpa harga**. Harga baru ditulis di penawaran.
 * - Penawaran dibuat dari satu inquiry dan boleh berisi item Jalur Cetak dan Jalur Proyek sekaligus (PNW-02).
 * - Uang bilangan bulat rupiah. Subtotal baris = harga satuan × jumlah; total = subtotal baris + biaya tambahan
 *   − diskon. Persentase dalam basis poin (5000 = 50%).
 * - Diskon hanya di penawaran (PNW-03). Diskon dan harga manual yang melewati batas pengaturan
 *   `batas_persetujuan_owner` (A5) diajukan server ke antrean persetujuan (modul `persetujuan`); selama masih
 *   menunggu, status penawaran `MENUNGGU_PERSETUJUAN_INTERNAL` dan penawaran tidak bisa dikirim. Batasnya tidak
 *   pernah dihitung di HP.
 * - Termin wajib berjumlah 100% (PNW-05). Termin Jalur Proyek punya nama tahap, syarat, dan wajib foto bukti
 *   (keputusan F2). Nominal termin dihitung server dari total.
 * - Masa berlaku diisi staf per penawaran karena lama standarnya menunggu keputusan N2; kosong berarti belum bisa
 *   dikirim.
 * - Penawaran `TERKIRIM` terkunci (PNW-04): perubahan lewat `versi-baru`, versi lama tetap bisa dibaca.
 * - Ubah memakai penguncian optimis `versiData`; bila berbeda, server menolak `PENAWARAN_SUDAH_DIUBAH`.
 * - Hak akses (matriks PNW di server): Owner dan Admin membuat dan mengubah; Manager melihat. Peran lain ditolak.
 * - Pajak belum dimuat karena status pajak usaha belum diputuskan Owner (keputusan N47).
 */

export const skemaJalur = z.enum(["CETAK", "PROYEK"]);
export const skemaStatusInquiry = z.enum(["INQUIRY", "DITAWARKAN", "DIBATALKAN"]);
export const skemaStatusPenawaran = z.enum([
  "DRAF",
  "MENUNGGU_PERSETUJUAN_INTERNAL",
  "TERKIRIM",
  "DISETUJUI",
  "DITOLAK",
  "KEDALUWARSA",
]);
export const skemaSumberHarga = z.enum(["KATALOG", "MANUAL"]);
export const skemaJenisDiskon = z.enum(["NOMINAL", "PERSEN"]);

const skemaKunciIdempotensi = z.uuid();
const skemaTeksOpsional = z.string().trim().min(1).max(500).nullable();
const skemaTanggal = z.iso.date();
const skemaBasisPoin = z.int().min(1).max(10_000);

/** Ukuran dalam sentimeter bulat; kosong untuk barang yang dijual per buah atau per paket. */
const skemaUkuran = z.object({ lebarCm: z.int().min(1).max(100_000), tinggiCm: z.int().min(1).max(100_000) }).strict();

const skemaRingkasPelanggan = z
  .object({ id: z.string().min(1), nama: z.string().min(1), namaUsaha: z.string().min(1).nullable() })
  .strict();

// ---------------------------------------------------------------------------------------------
// Inquiry (brief) dan survei lokasi
// ---------------------------------------------------------------------------------------------

const skemaSurveiMasukan = z
  .object({
    alamat: z.string().trim().min(5).max(300),
    tautanMaps: z.url().max(500).nullable(),
    jadwal: skemaWaktu,
    catatan: skemaTeksOpsional,
  })
  .strict();

const skemaItemInquiryMasukan = z
  .object({
    jalur: skemaJalur,
    /** Produk katalog, atau `null` untuk item custom di luar katalog. */
    kodeProduk: z.string().min(1).nullable(),
    idVarian: z.string().min(1).nullable(),
    deskripsi: z.string().trim().min(2).max(300),
    ukuran: skemaUkuran.nullable(),
    jumlah: z.int().min(1).max(100_000),
    satuan: z.string().trim().min(1).max(30),
    /** Bahan, finishing, warna, dan catatan lain dari pelanggan. */
    catatan: skemaTeksOpsional,
  })
  .strict()
  .refine((i) => (i.kodeProduk === null) === (i.idVarian === null), {
    error: "Varian hanya dan wajib diisi untuk produk katalog.",
    path: ["idVarian"],
  });

/** Isi brief yang sama untuk buat dan ubah; pelanggan tidak bisa diganti setelah inquiry tercatat. */
const isiInquiryMasukan = {
  kanal: skemaSumberPelanggan,
  jalur: z.array(skemaJalur).min(1).max(2),
  kebutuhan: z.string().trim().min(10, "Tulis kebutuhan pelanggan minimal 10 huruf.").max(2000),
  survei: skemaSurveiMasukan.nullable(),
  tenggat: skemaTanggal.nullable(),
  item: z.array(skemaItemInquiryMasukan).min(1, "Tambahkan minimal satu item.").max(50),
};

type IsiInquiryMasukan = z.infer<z.ZodObject<typeof isiInquiryMasukan>>;

const aturanJalurInquiry: [(p: IsiInquiryMasukan) => boolean, { error: string; path: string[] }][] = [
  [(p) => new Set(p.jalur).size === p.jalur.length, { error: "Jalur tidak boleh ganda.", path: ["jalur"] }],
  [(p) => p.survei === null || p.jalur.includes("PROYEK"), { error: "Survei lokasi hanya untuk Jalur Proyek.", path: ["survei"] }],
  [(p) => p.item.every((i) => p.jalur.includes(i.jalur)), { error: "Jalur item harus termasuk jalur inquiry.", path: ["item"] }],
];

export const skemaPermintaanBuatInquiry = aturanJalurInquiry.reduce<z.ZodType<IsiInquiryMasukan & { kunciIdempotensi: string; pelangganId: string }>>(
  (skema, [cek, pesan]) => skema.refine(cek, pesan),
  z.object({ kunciIdempotensi: skemaKunciIdempotensi, pelangganId: z.string().min(1), ...isiInquiryMasukan }).strict(),
);

/** Ubah inquiry yang belum ditawarkan; `versiData` dari rincian terakhir (penguncian optimis). */
export const skemaPermintaanUbahInquiry = aturanJalurInquiry.reduce<z.ZodType<IsiInquiryMasukan & { versiData: number }>>(
  (skema, [cek, pesan]) => skema.refine(cek, pesan),
  z.object({ versiData: z.int().min(1), ...isiInquiryMasukan }).strict(),
);

/** Tugaskan (atau ganti) petugas survei lokasi; petugas harus akun aktif berperan Kepala Produksi. */
export const skemaPermintaanTugaskanSurvei = z
  .object({ versiData: z.int().min(1), petugasId: z.string().min(1) })
  .strict();

export type PermintaanBuatInquiry = z.infer<typeof skemaPermintaanBuatInquiry>;
export type PermintaanUbahInquiry = z.infer<typeof skemaPermintaanUbahInquiry>;

const skemaItemInquiry = z
  .object({
    id: z.string().min(1),
    jalur: skemaJalur,
    kodeProduk: z.string().min(1).nullable(),
    idVarian: z.string().min(1).nullable(),
    deskripsi: z.string().min(1),
    ukuran: skemaUkuran.nullable(),
    jumlah: z.int().min(1),
    satuan: z.string().min(1),
    catatan: z.string().min(1).nullable(),
  })
  .strict();

export const skemaInquiry = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    status: skemaStatusInquiry,
    pelanggan: skemaRingkasPelanggan,
    kanal: skemaSumberPelanggan,
    jalur: z.array(skemaJalur).min(1).max(2),
    kebutuhan: z.string().min(1),
    survei: z
      .object({
        alamat: z.string().min(1),
        tautanMaps: z.string().min(1).nullable(),
        jadwal: skemaWaktu,
        catatan: z.string().min(1).nullable(),
        /** `TERJADWAL` belum ada petugas; `DITUGASKAN` sudah; `SELESAI` hasil ukur tercatat. */
        status: z.enum(["TERJADWAL", "DITUGASKAN", "SELESAI"]),
        petugas: z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict().nullable(),
      })
      .strict()
      .refine((s) => (s.status === "TERJADWAL") === (s.petugas === null), {
        error: "Survei berpetugas bila dan hanya bila statusnya bukan TERJADWAL.",
      })
      .nullable(),
    tenggat: skemaTanggal.nullable(),
    item: z.array(skemaItemInquiry).min(1),
    /** Penawaran terakhir yang dibuat dari inquiry ini. */
    penawaranId: z.string().min(1).nullable(),
    dibuatPada: skemaWaktu,
    /** Versi data untuk penguncian optimis saat mengubah atau menugaskan survei. */
    versi: z.int().min(1),
  })
  .strict()
  .refine((i) => (i.status === "DITAWARKAN") === (i.penawaranId !== null), {
    error: "Inquiry berstatus DITAWARKAN bila dan hanya bila sudah punya penawaran.",
  });

const skemaResponsInquiry = z.object({ inquiry: skemaInquiry }).strict();

// ---------------------------------------------------------------------------------------------
// Penawaran
// ---------------------------------------------------------------------------------------------

const skemaBarisMasukan = z
  .object({
    itemInquiryId: z.string().min(1).nullable(),
    jalur: skemaJalur,
    kodeProduk: z.string().min(1).nullable(),
    idVarian: z.string().min(1).nullable(),
    deskripsi: z.string().trim().min(2).max(300),
    spesifikasi: skemaTeksOpsional,
    ukuran: skemaUkuran.nullable(),
    jumlah: z.int().min(1).max(100_000),
    satuan: z.string().trim().min(1).max(30),
    hargaSatuanRp: z.int().min(1),
    /** `KATALOG` bila harga sama dengan harga berlaku di katalog; selain itu `MANUAL` dan bisa butuh persetujuan. */
    sumberHarga: skemaSumberHarga,
  })
  .strict();

const skemaBiayaTambahan = z
  .object({ deskripsi: z.string().trim().min(2).max(150), nominalRp: z.int().min(1) })
  .strict();

const skemaDiskonMasukan = z
  .object({
    jenis: skemaJenisDiskon,
    /** Diisi bila `PERSEN`. */
    nilaiBp: skemaBasisPoin.nullable(),
    /** Diisi bila `NOMINAL`. */
    nominalRp: z.int().min(1).nullable(),
    alasan: z.string().trim().min(3, "Tulis alasan diskon.").max(300),
  })
  .strict()
  .refine((d) => (d.jenis === "PERSEN" ? d.nilaiBp !== null && d.nominalRp === null : d.nominalRp !== null && d.nilaiBp === null), {
    error: "Isi persen atau nominal sesuai jenis diskon.",
  });

const skemaTerminMasukan = z
  .object({
    nama: z.string().trim().min(2).max(60),
    persenBp: skemaBasisPoin,
    syarat: skemaTeksOpsional,
    wajibFotoBukti: z.boolean(),
  })
  .strict();

const skemaKetentuan = z
  .object({
    estimasiPengerjaan: skemaTeksOpsional,
    /** Jatah revisi gratis; bawaan dari pengaturan per jalur (E4). */
    jatahRevisi: z.int().min(0).max(20).nullable(),
    pengecualian: skemaTeksOpsional,
    garansi: skemaTeksOpsional,
    ketentuanPembatalan: skemaTeksOpsional,
  })
  .strict();

const totalPersen = (termin: readonly { persenBp: number }[]) => termin.reduce((t, x) => t + x.persenBp, 0);

const skemaIsiPenawaranMasukan = z
  .object({
    baris: z.array(skemaBarisMasukan).min(1, "Tambahkan minimal satu item.").max(50),
    biayaTambahan: z.array(skemaBiayaTambahan).max(10),
    diskon: skemaDiskonMasukan.nullable(),
    termin: z.array(skemaTerminMasukan).min(1).max(10),
    berlakuSampai: skemaTanggal.nullable(),
    ketentuan: skemaKetentuan,
    catatan: skemaTeksOpsional,
  })
  .strict()
  .refine((p) => totalPersen(p.termin) === 10_000, { error: "Total termin harus 100%.", path: ["termin"] });

export const skemaPermintaanBuatPenawaran = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, inquiryId: z.string().min(1), isi: skemaIsiPenawaranMasukan })
  .strict();

export const skemaPermintaanUbahPenawaran = z
  .object({ versiData: z.int().min(1), isi: skemaIsiPenawaranMasukan })
  .strict();

export const skemaPermintaanTanpaIsi = z.object({ kunciIdempotensi: skemaKunciIdempotensi }).strict();

const skemaBaris = z
  .object({
    id: z.string().min(1),
    itemInquiryId: z.string().min(1).nullable(),
    jalur: skemaJalur,
    kodeProduk: z.string().min(1).nullable(),
    idVarian: z.string().min(1).nullable(),
    deskripsi: z.string().min(1),
    spesifikasi: z.string().min(1).nullable(),
    ukuran: skemaUkuran.nullable(),
    jumlah: z.int().min(1),
    satuan: z.string().min(1),
    hargaSatuanRp: z.int().min(1),
    subtotalRp: skemaRupiah,
    sumberHarga: skemaSumberHarga,
  })
  .strict()
  .refine((b) => b.subtotalRp === b.hargaSatuanRp * b.jumlah, { error: "Subtotal harus harga × jumlah." });

const skemaPersetujuanPenawaran = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    jenis: z.enum(["DISKON", "PERUBAHAN_HARGA"]),
    status: z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"]),
    /** Peran yang sedang ditunggu; `null` bila sudah diputuskan. */
    menungguPeran: z.enum(["MANAGER", "OWNER"]).nullable(),
    alasanDitolak: z.string().min(1).nullable(),
  })
  .strict()
  .refine((p) => (p.status === "MENUNGGU") === (p.menungguPeran !== null), {
    error: "Peran yang ditunggu hanya ada saat persetujuan menunggu.",
  })
  .refine((p) => (p.status === "DITOLAK") === (p.alasanDitolak !== null), {
    error: "Alasan wajib ada untuk persetujuan yang ditolak.",
  });

const skemaTermin = z
  .object({
    urutan: z.int().min(1),
    nama: z.string().min(1),
    persenBp: skemaBasisPoin,
    nominalRp: skemaRupiah,
    syarat: z.string().min(1).nullable(),
    wajibFotoBukti: z.boolean(),
  })
  .strict();

export const skemaPenawaran = z
  .object({
    /** Id versi penawaran: dipakai untuk membuka, mengubah, mengirim, dan membuat versi baru. */
    id: z.string().min(1),
    /** Id penawaran (bukan id versi), sama untuk semua versi: dipakai `POST /penawaran/{id}/pesanan` dan `/penawaran/{id}/invoice`. */
    penawaranId: z.string().min(1),
    nomor: z.string().min(1),
    versi: z.int().min(1),
    /** Penanda penguncian optimis; naik setiap kali disimpan. */
    versiData: z.int().min(1),
    status: skemaStatusPenawaran,
    inquiry: z.object({ id: z.string().min(1), nomor: z.string().min(1) }).strict(),
    pelanggan: skemaRingkasPelanggan,
    baris: z.array(skemaBaris).min(1),
    biayaTambahan: z.array(skemaBiayaTambahan),
    subtotalRp: skemaRupiah,
    diskon: z
      .object({
        jenis: skemaJenisDiskon,
        nilaiBp: skemaBasisPoin.nullable(),
        nominalRp: z.int().min(1),
        alasan: z.string().min(1),
      })
      .strict()
      .nullable(),
    totalRp: skemaRupiah,
    termin: z.array(skemaTermin).min(1),
    berlakuSampai: skemaTanggal.nullable(),
    ketentuan: skemaKetentuan,
    catatan: z.string().min(1).nullable(),
    persetujuan: z.array(skemaPersetujuanPenawaran),
    /** Tautan pelanggan; ada sejak penawaran dikirim. */
    tautan: z.object({ url: z.url(), dibuatPada: skemaWaktu }).strict().nullable(),
    bolehDikirim: z.boolean(),
    /** Alasan tombol kirim nonaktif, dalam bahasa Indonesia untuk ditampilkan apa adanya. */
    alasanTidakBisaDikirim: z.string().min(1).nullable(),
    dibuatPada: skemaWaktu,
    diubahPada: skemaWaktu,
  })
  .strict()
  .refine((p) => p.subtotalRp === p.baris.reduce((t, b) => t + b.subtotalRp, 0) + p.biayaTambahan.reduce((t, b) => t + b.nominalRp, 0), {
    error: "Subtotal harus jumlah subtotal baris dan biaya tambahan.",
  })
  .refine((p) => p.totalRp === p.subtotalRp - (p.diskon?.nominalRp ?? 0), { error: "Total harus subtotal dikurangi diskon." })
  .refine((p) => totalPersen(p.termin) === 10_000, { error: "Total termin harus 100%." })
  .refine((p) => p.termin.reduce((t, x) => t + x.nominalRp, 0) === p.totalRp, { error: "Jumlah nominal termin harus sama dengan total." })
  .refine((p) => (p.status === "MENUNGGU_PERSETUJUAN_INTERNAL") === p.persetujuan.some((x) => x.status === "MENUNGGU"), {
    error: "Status menunggu persetujuan internal harus sesuai antrean persetujuan.",
  })
  // Setelah dikirim tautan bisa null: dicabut, atau salinan kodenya tidak bisa dibuka lagi (keputusan N51).
  .refine((p) => !["DRAF", "MENUNGGU_PERSETUJUAN_INTERNAL"].includes(p.status) || p.tautan === null, {
    error: "Tautan hanya ada setelah penawaran dikirim.",
  })
  .refine((p) => p.bolehDikirim === (p.alasanTidakBisaDikirim === null), {
    error: "Alasan wajib ada bila dan hanya bila penawaran belum bisa dikirim.",
  })
  .refine((p) => !p.bolehDikirim || (p.status === "DRAF" && p.berlakuSampai !== null && p.persetujuan.every((x) => x.status === "DISETUJUI")), {
    error: "Penawaran hanya bisa dikirim dari DRAF dengan masa berlaku dan semua persetujuan disetujui.",
  });

const skemaResponsPenawaran = z.object({ penawaran: skemaPenawaran }).strict();

// ---------------------------------------------------------------------------------------------
// Daftar penawaran (web manajemen, TASK-042a)
// ---------------------------------------------------------------------------------------------

/** Satu baris daftar: versi terbaru tiap penawaran. `id` adalah id versi, sama dengan yang dibuka `detailPenawaran`. */
export const skemaRingkasPenawaran = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    versi: z.int().min(1),
    status: skemaStatusPenawaran,
    inquiry: z.object({ id: z.string().min(1), nomor: z.string().min(1) }).strict(),
    pelanggan: skemaRingkasPelanggan,
    /** Jalur yang dimuat baris penawaran; dua jalur berarti penawaran gabungan. */
    jalur: z.array(skemaJalur).min(1).max(2),
    totalRp: skemaRupiah,
    berlakuSampai: skemaTanggal.nullable(),
    /** Pesanan yang sudah dibuat dari penawaran ini; `null` bila belum. */
    pesanan: z.object({ id: z.string().min(1), nomor: z.string().min(1) }).strict().nullable(),
    diubahPada: skemaWaktu,
  })
  .strict()
  .refine((p) => new Set(p.jalur).size === p.jalur.length, { error: "Jalur tidak boleh ganda." })
  .refine((p) => p.pesanan === null || p.status === "DISETUJUI", { error: "Pesanan hanya ada untuk penawaran yang disetujui." });

export const skemaKueriDaftarPenawaran = z
  .object({
    /** Tanpa status: semua penawaran. */
    status: skemaStatusPenawaran.optional(),
    /** Penawaran yang punya baris di jalur ini, termasuk penawaran gabungan. */
    jalur: skemaJalur.optional(),
    cari: z.string().trim().min(1).max(100).optional(),
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsDaftarPenawaran = z
  .object({
    penawaran: z.array(skemaRingkasPenawaran),
    /** Kursor halaman berikutnya; `null` bila sudah habis. */
    kursorBerikutnya: z.string().min(1).nullable(),
  })
  .strict();

export type RingkasPenawaran = z.infer<typeof skemaRingkasPenawaran>;
export type KueriDaftarPenawaran = z.infer<typeof skemaKueriDaftarPenawaran>;
export type ResponsDaftarPenawaran = z.infer<typeof skemaResponsDaftarPenawaran>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
};

/** POST /api/v1/inquiry — catat brief pelanggan beserta survei dan item kebutuhan (PSN-10, PNW-01). */
export const endpointBuatInquiry = {
  id: "buatInquiry",
  metode: "POST",
  jalur: "/api/v1/inquiry",
  ringkasan: "Catat inquiry (brief) pelanggan",
  permintaan: skemaPermintaanBuatInquiry,
  respons: { status: 201, deskripsi: "Inquiry tercatat", skema: skemaResponsInquiry },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-inquiry-permintaan.json", data: contohBuatInquiryPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-inquiry-berhasil.json", data: contohBuatInquiryBerhasil },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInquiry>;

/** GET /api/v1/inquiry/{id} — rincian inquiry untuk menyusun penawaran. */
export const endpointDetailInquiry = {
  id: "detailInquiry",
  metode: "GET",
  jalur: "/api/v1/inquiry/{id}",
  ringkasan: "Rincian inquiry",
  respons: { status: 200, deskripsi: "Rincian inquiry", skema: skemaResponsInquiry },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-inquiry-berhasil.json", data: contohDetailInquiryBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "inquiry-tidak-ditemukan.json", data: contohInquiryTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInquiry>;

/** PUT /api/v1/inquiry/{id} — ubah brief yang belum ditawarkan; item diganti seluruhnya. */
export const endpointUbahInquiry = {
  id: "ubahInquiry",
  metode: "PUT",
  jalur: "/api/v1/inquiry/{id}",
  ringkasan: "Ubah inquiry yang belum ditawarkan",
  permintaan: skemaPermintaanUbahInquiry,
  respons: { status: 200, deskripsi: "Inquiry tersimpan", skema: skemaResponsInquiry },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "INQUIRY_TERKUNCI", "INQUIRY_SUDAH_DIUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-inquiry-permintaan.json", data: contohUbahInquiryPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-inquiry-berhasil.json", data: contohUbahInquiryBerhasil },
    { nama: "terkunci", jenis: "galat", berkas: "inquiry-terkunci.json", data: contohInquiryTerkunci },
    { nama: "sudah-diubah", jenis: "galat", berkas: "inquiry-sudah-diubah.json", data: contohInquirySudahDiubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInquiry>;

/** POST /api/v1/inquiry/{id}/survei/petugas — tugaskan survei lokasi ke Kepala Produksi (PSN-10). */
export const endpointTugaskanSurvei = {
  id: "tugaskanSurvei",
  metode: "POST",
  jalur: "/api/v1/inquiry/{id}/survei/petugas",
  ringkasan: "Tugaskan petugas survei lokasi",
  permintaan: skemaPermintaanTugaskanSurvei,
  respons: { status: 200, deskripsi: "Petugas survei tercatat", skema: skemaResponsInquiry },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "INQUIRY_TERKUNCI", "INQUIRY_SUDAH_DIUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tugaskan-survei-permintaan.json", data: contohTugaskanSurveiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tugaskan-survei-berhasil.json", data: contohTugaskanSurveiBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInquiry>;

/** POST /api/v1/penawaran — susun penawaran dari inquiry; diskon atau harga manual di atas batas diajukan. */
export const endpointBuatPenawaran = {
  id: "buatPenawaran",
  metode: "POST",
  jalur: "/api/v1/penawaran",
  ringkasan: "Buat penawaran dari inquiry",
  permintaan: skemaPermintaanBuatPenawaran,
  respons: { status: 201, deskripsi: "Penawaran dibuat", skema: skemaResponsPenawaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-penawaran-permintaan.json", data: contohBuatPenawaranPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-penawaran-berhasil.json", data: contohBuatPenawaranBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPenawaran>;

/** GET /api/v1/penawaran — daftar penawaran (versi terbaru), terbaru diubah lebih dulu, dengan saringan dan kursor. */
export const endpointDaftarPenawaran = {
  id: "daftarPenawaran",
  metode: "GET",
  jalur: "/api/v1/penawaran",
  ringkasan: "Daftar penawaran dengan saringan",
  kueri: skemaKueriDaftarPenawaran,
  respons: { status: 200, deskripsi: "Penawaran sesuai saringan, terbaru diubah lebih dulu", skema: skemaResponsDaftarPenawaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "daftar-permintaan.json", data: contohDaftarPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "daftar-kosong.json", data: contohDaftarKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPenawaran>;

/** GET /api/v1/penawaran/{id} — rincian satu versi penawaran. */
export const endpointDetailPenawaran = {
  id: "detailPenawaran",
  metode: "GET",
  jalur: "/api/v1/penawaran/{id}",
  ringkasan: "Rincian penawaran",
  respons: { status: 200, deskripsi: "Rincian penawaran", skema: skemaResponsPenawaran },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "disetujui-internal", jenis: "berhasil", berkas: "detail-disetujui-internal.json", data: contohDetailDisetujuiInternal },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPenawaran>;

/** PUT /api/v1/penawaran/{id} — simpan ulang penawaran yang belum terkirim. */
export const endpointUbahPenawaran = {
  id: "ubahPenawaran",
  metode: "PUT",
  jalur: "/api/v1/penawaran/{id}",
  ringkasan: "Ubah penawaran yang belum terkirim",
  permintaan: skemaPermintaanUbahPenawaran,
  respons: { status: 200, deskripsi: "Penawaran tersimpan", skema: skemaResponsPenawaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PENAWARAN_TERKUNCI", "PENAWARAN_SUDAH_DIUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-permintaan.json", data: contohUbahPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-berhasil.json", data: contohUbahBerhasil },
    { nama: "terkunci", jenis: "galat", berkas: "ubah-terkunci.json", data: contohUbahTerkunci },
    { nama: "sudah-diubah", jenis: "galat", berkas: "ubah-sudah-diubah.json", data: contohUbahSudahDiubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPenawaran>;

/**
 * POST /api/v1/penawaran/{id}/kirim — kunci penawaran dan buat tautan pelanggan. Untuk sementara staf menyalin
 * tautannya; kirim WhatsApp satu ketuk di TASK-059. Mengirim ulang mengembalikan tautan yang sama.
 */
export const endpointKirimPenawaran = {
  id: "kirimPenawaran",
  metode: "POST",
  jalur: "/api/v1/penawaran/{id}/kirim",
  ringkasan: "Kirim penawaran dan buat tautan pelanggan",
  permintaan: skemaPermintaanTanpaIsi,
  respons: { status: 200, deskripsi: "Penawaran terkirim", skema: skemaResponsPenawaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PERSETUJUAN_BELUM_DISETUJUI"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "kirim-berhasil.json", data: contohKirimBerhasil },
    { nama: "belum-disetujui", jenis: "galat", berkas: "kirim-belum-disetujui.json", data: contohKirimBelumDisetujui },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPenawaran>;

/** POST /api/v1/penawaran/{id}/versi-baru — salin penawaran terkirim menjadi versi DRAF berikutnya (PNW-04). */
export const endpointVersiBaruPenawaran = {
  id: "versiBaruPenawaran",
  metode: "POST",
  jalur: "/api/v1/penawaran/{id}/versi-baru",
  ringkasan: "Buat versi baru dari penawaran terkirim",
  permintaan: skemaPermintaanTanpaIsi,
  respons: { status: 201, deskripsi: "Versi baru dibuat", skema: skemaResponsPenawaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "versi-baru-berhasil.json", data: contohVersiBaruBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsPenawaran>;

export const skemaPermintaanTautanBaru = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    alasan: z.string().trim().min(5, "Tulis alasan minimal 5 huruf.").max(300, "Alasan paling banyak 300 huruf."),
  })
  .strict();

/**
 * POST /api/v1/penawaran/{id}/tautan-baru — cabut tautan pelanggan yang aktif dan buat tautan baru (TASK-033;
 * TTS-01). Dipakai bila tautan bocor ke orang lain atau salinannya tidak bisa ditampilkan lagi (keputusan N51).
 */
export const endpointTautanBaruPenawaran = {
  id: "tautanBaruPenawaran",
  metode: "POST",
  jalur: "/api/v1/penawaran/{id}/tautan-baru",
  ringkasan: "Cabut tautan pelanggan lama dan buat tautan baru",
  permintaan: skemaPermintaanTautanBaru,
  respons: { status: 200, deskripsi: "Tautan baru dibuat", skema: skemaResponsPenawaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tautan-baru-permintaan.json", data: contohTautanBaruPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tautan-baru-berhasil.json", data: contohTautanBaruBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPenawaran>;

export const kontrakPenawaran: KontrakModul = {
  modul: "penawaran",
  endpoint: [
    endpointBuatInquiry,
    endpointDetailInquiry,
    endpointUbahInquiry,
    endpointTugaskanSurvei,
    endpointBuatPenawaran,
    endpointDaftarPenawaran,
    endpointDetailPenawaran,
    endpointUbahPenawaran,
    endpointKirimPenawaran,
    endpointVersiBaruPenawaran,
    endpointTautanBaruPenawaran,
  ],
};
