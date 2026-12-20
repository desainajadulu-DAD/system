import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaNomorWhatsApp, skemaSumberPersetujuan } from "@/kontrak/toko/kontrak";
import { tautanMapsBolehDisimpan } from "@/umum/titik-maps";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohAnonimkanBerhasil from "./contoh/anonimkan-berhasil.json";
import contohAnonimkanPermintaan from "./contoh/anonimkan-permintaan.json";
import contohBuatBerhasil from "./contoh/buat-berhasil.json";
import contohBuatNomorTerdaftar from "./contoh/buat-nomor-terdaftar.json";
import contohBuatPermintaan from "./contoh/buat-permintaan.json";
import contohCekWhatsappKosong from "./contoh/cek-whatsapp-kosong.json";
import contohCekWhatsappPermintaan from "./contoh/cek-whatsapp-permintaan.json";
import contohCekWhatsappTerdaftar from "./contoh/cek-whatsapp-terdaftar.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarPermintaan from "./contoh/daftar-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohUbahBerhasil from "./contoh/ubah-berhasil.json";
import contohUbahPermintaan from "./contoh/ubah-permintaan.json";

/**
 * Kontrak data pelanggan (F-021; PLG-01 sampai PLG-04; TASK-025a). Layar web dan Android dibangun dengan
 * data contoh ini; server memenuhinya di TASK-024.
 *
 * Aturan yang dikunci kontrak ini:
 * - Satu nomor WhatsApp untuk satu pelanggan. Layar memeriksa lebih dulu lewat `cekWhatsappPelanggan` dan
 *   menawarkan membuka data lama (PLG-02); server tetap menolak nomor ganda dengan `NOMOR_WA_SUDAH_TERDAFTAR`.
 * - Izin promosi WhatsApp dan izin memakai foto pesanan sebagai portofolio terpisah, masing-masing tercatat
 *   waktu dan sumber perubahannya (PLG-03).
 * - Titik lokasi dibaca server dari tautan Google Maps (`src/umum/titik-maps.ts`); layar tidak mengirim titik.
 * - Riwayat dan saldo hanya dibaca di sini; isinya dibuat modul penawaran, pesanan, dan pembayaran (PLG-04).
 *   Uang dalam bilangan bulat rupiah.
 * - Hak akses mengikuti matriks migrasi 0005: Owner dan Admin mengelola, Manager hanya melihat; peran lain
 *   ditolak karena nomor HP dan alamat pelanggan hanya untuk peran yang membutuhkan (PLG-06).
 * - Permintaan hapus data dianonimkan, tidak dihapus (PLG-05): data pribadi hilang, transaksi tetap utuh, dan
 *   pelanggan itu tidak muncul lagi di daftar maupun rincian. Owner dan Manager (keputusan Owner N34).
 */

export const skemaJenisPelanggan = z.enum(["PERORANGAN", "UMKM", "KORPORAT"]);

/**
 * Asal pelanggan (kode kanal, `docs/kanal-digital.md` bagian 4). Kode kanal daring mengikuti contoh di
 * dokumen itu; `WA`, `DATANG_LANGSUNG`, `REKOMENDASI`, dan `LAINNYA` ditambahkan Claude (keputusan N32).
 */
export const skemaSumberPelanggan = z.enum([
  "DATANG_LANGSUNG",
  "WA",
  "GMAPS",
  "IG",
  "TT",
  "FB",
  "YT",
  "SITUS",
  "TOKOPEDIA",
  "REKOMENDASI",
  "LAINNYA",
]);

export const skemaLabelAlamat = z.enum(["KIRIM", "PASANG"]);
export const skemaJenisRiwayat = z.enum(["PENAWARAN", "PESANAN", "PEMBAYARAN", "KOMPLAIN"]);

const skemaRupiah = z.int().min(0);
const MAKS_ALAMAT = 5;

export const skemaTitikLokasi = z
  .object({ lintang: z.number().min(-90).max(90), bujur: z.number().min(-180).max(180) })
  .strict();

const skemaTautanMaps = z
  .string()
  .trim()
  .max(2000)
  .refine(tautanMapsBolehDisimpan, { error: "Tautan lokasi harus dari Google Maps." });

/** Izin yang dicatat waktu dan sumbernya. Izin yang belum pernah diubah: tidak aktif, tanpa waktu. */
export const skemaIzin = z
  .object({ aktif: z.boolean(), diubahPada: skemaWaktu.nullable(), sumber: skemaSumberPersetujuan.nullable() })
  .strict()
  .refine((i) => (i.diubahPada === null) === (i.sumber === null), {
    error: "Waktu dan sumber perubahan izin harus diisi bersama.",
  })
  .refine((i) => !i.aktif || i.diubahPada !== null, { error: "Izin yang aktif wajib tercatat waktunya." });

export const skemaAlamatPelanggan = z
  .object({
    id: z.string().min(1),
    label: skemaLabelAlamat,
    alamat: z.string().min(1).max(300),
    tautanMaps: z.string().min(1).nullable(),
    titik: skemaTitikLokasi.nullable(),
  })
  .strict()
  .refine((a) => a.titik === null || a.tautanMaps !== null, {
    error: "Titik lokasi hanya ada bila tautan Google Maps ada.",
    path: ["titik"],
  });

export const skemaRiwayatPelanggan = z
  .object({
    jenis: skemaJenisRiwayat,
    nomor: z.string().min(1),
    waktu: skemaWaktu,
    ringkasan: z.string().min(1).max(200),
    /** Nilai dokumen dalam rupiah; `null` untuk komplain. */
    nilaiRp: skemaRupiah.nullable(),
    /** Label status dari modul asal, siap ditampilkan. */
    status: z.string().min(1).max(60),
  })
  .strict();

/** Satu baris di daftar pelanggan. */
export const skemaRingkasanPelanggan = z
  .object({
    segmenPos: z.enum(["Reseller", "Grosir"]).optional(),
    tarifPos: z.array(z.object({ varian: z.string(), minimum: z.int(), harga: z.int() })).optional(),
    id: z.string().min(1),
    nama: z.string().min(1).max(100),
    namaUsaha: z.string().min(1).max(100).nullable(),
    whatsapp: skemaNomorWhatsApp,
    jenis: skemaJenisPelanggan,
    sumber: skemaSumberPelanggan,
    jumlahPesanan: z.int().min(0),
    /** Kelebihan bayar yang tersimpan sebagai saldo pelanggan (PLG-04). */
    saldoRp: skemaRupiah,
    terakhirTransaksi: skemaWaktu.nullable(),
  })
  .strict();

export const skemaDetailPelanggan = skemaRingkasanPelanggan
  .extend({
    dibuat: skemaWaktu,
    diubah: skemaWaktu,
    alamat: z.array(skemaAlamatPelanggan).max(MAKS_ALAMAT),
    izin: z.object({ promosiWhatsapp: skemaIzin, portofolio: skemaIzin }).strict(),
    /** Penawaran, pesanan, pembayaran, dan komplain, terbaru lebih dulu (PLG-04). */
    riwayat: z.array(skemaRiwayatPelanggan),
  })
  .strict();

const skemaIsianAlamat = z
  .object({
    label: skemaLabelAlamat,
    alamat: z.string().trim().min(1, "Alamat wajib diisi.").max(300),
    tautanMaps: skemaTautanMaps.nullable(),
  })
  .strict();

const isianPelanggan = {
  nama: z.string().trim().min(1, "Nama wajib diisi.").max(100),
  namaUsaha: z.string().trim().min(1).max(100).nullable(),
  whatsapp: skemaNomorWhatsApp,
  jenis: skemaJenisPelanggan,
  sumber: skemaSumberPelanggan,
  alamat: z.array(skemaIsianAlamat).max(MAKS_ALAMAT, `Paling banyak ${String(MAKS_ALAMAT)} alamat.`),
  /** Persetujuan yang disampaikan pelanggan ke staf; perubahan dicatat dengan sumber `STAF`. */
  izin: z.object({ promosiWhatsapp: z.boolean(), portofolio: z.boolean() }).strict(),
};

export const skemaPermintaanBuatPelanggan = z.object({ kunciIdempotensi: z.uuid(), ...isianPelanggan }).strict();
export const skemaPermintaanUbahPelanggan = z.object(isianPelanggan).strict();

/** Anonimisasi tidak bisa dibatalkan, jadi alasannya wajib ditulis dan tercatat di jejak audit. */
export const skemaPermintaanAnonimkanPelanggan = z
  .object({
    kunciIdempotensi: z.uuid(),
    alasan: z.string().trim().min(10, "Tulis alasan minimal 10 huruf.").max(500, "Alasan paling panjang 500 huruf."),
  })
  .strict();
export const skemaResponsAnonimkanPelanggan = z.object({ id: z.string().min(1), dianonimkanPada: skemaWaktu }).strict();

export const skemaKueriDaftarPelanggan = z
  .object({ cari: z.string().trim().max(100).optional(), jenis: skemaJenisPelanggan.optional() })
  .strict();
export const skemaKueriCekWhatsapp = z.object({ nomor: skemaNomorWhatsApp }).strict();

export const skemaResponsDaftarPelanggan = z.object({ pelanggan: z.array(skemaRingkasanPelanggan) }).strict();
export const skemaResponsPelanggan = z.object({ pelanggan: skemaDetailPelanggan }).strict();
export const skemaResponsCekWhatsapp = z
  .object({
    /** Pelanggan pemilik nomor itu, atau `null` bila nomor belum terdaftar. */
    terdaftar: z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict().nullable(),
  })
  .strict();

export type JenisPelanggan = z.infer<typeof skemaJenisPelanggan>;
export type SumberPelanggan = z.infer<typeof skemaSumberPelanggan>;
export type LabelAlamat = z.infer<typeof skemaLabelAlamat>;
export type JenisRiwayat = z.infer<typeof skemaJenisRiwayat>;
export type Izin = z.infer<typeof skemaIzin>;
export type AlamatPelanggan = z.infer<typeof skemaAlamatPelanggan>;
export type RiwayatPelanggan = z.infer<typeof skemaRiwayatPelanggan>;
export type RingkasanPelanggan = z.infer<typeof skemaRingkasanPelanggan>;
export type DetailPelanggan = z.infer<typeof skemaDetailPelanggan>;
export type PermintaanBuatPelanggan = z.infer<typeof skemaPermintaanBuatPelanggan>;
export type PermintaanUbahPelanggan = z.infer<typeof skemaPermintaanUbahPelanggan>;
export type KueriDaftarPelanggan = z.infer<typeof skemaKueriDaftarPelanggan>;
export type PermintaanAnonimkanPelanggan = z.infer<typeof skemaPermintaanAnonimkanPelanggan>;
export type ResponsAnonimkanPelanggan = z.infer<typeof skemaResponsAnonimkanPelanggan>;

const contohAksesDitolakEndpoint: ContohEndpoint = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
};

/** GET /api/v1/pelanggan — daftar pelanggan dengan pencarian nama, nama usaha, atau nomor. */
export const endpointDaftarPelanggan = {
  id: "daftarPelanggan",
  metode: "GET",
  jalur: "/api/v1/pelanggan",
  ringkasan: "Daftar pelanggan dengan pencarian",
  kueri: skemaKueriDaftarPelanggan,
  respons: { status: 200, deskripsi: "Daftar pelanggan", skema: skemaResponsDaftarPelanggan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "daftar-permintaan.json", data: contohDaftarPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPelanggan>;

/** GET /api/v1/pelanggan/cek-whatsapp — apakah nomor sudah dipakai pelanggan lain (PLG-02). */
export const endpointCekWhatsappPelanggan = {
  id: "cekWhatsappPelanggan",
  metode: "GET",
  jalur: "/api/v1/pelanggan/cek-whatsapp",
  ringkasan: "Periksa nomor WhatsApp sebelum menyimpan pelanggan",
  kueri: skemaKueriCekWhatsapp,
  respons: { status: 200, deskripsi: "Pemilik nomor, atau null", skema: skemaResponsCekWhatsapp },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "cek-whatsapp-permintaan.json",
      data: contohCekWhatsappPermintaan,
    },
    { nama: "terdaftar", jenis: "berhasil", berkas: "cek-whatsapp-terdaftar.json", data: contohCekWhatsappTerdaftar },
    { nama: "belum-terdaftar", jenis: "berhasil", berkas: "cek-whatsapp-kosong.json", data: contohCekWhatsappKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsCekWhatsapp>;

/** GET /api/v1/pelanggan/{id} — rincian, alamat, izin, dan riwayat. */
export const endpointDetailPelanggan = {
  id: "detailPelanggan",
  metode: "GET",
  jalur: "/api/v1/pelanggan/{id}",
  ringkasan: "Rincian pelanggan beserta riwayatnya",
  respons: { status: 200, deskripsi: "Rincian pelanggan", skema: skemaResponsPelanggan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    {
      nama: "tidak-ditemukan",
      jenis: "galat",
      berkas: "detail-tidak-ditemukan.json",
      data: contohDetailTidakDitemukan,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPelanggan>;

/** POST /api/v1/pelanggan — pelanggan baru; kunci idempotensi mencegah data ganda saat dikirim ulang. */
export const endpointBuatPelanggan = {
  id: "buatPelanggan",
  metode: "POST",
  jalur: "/api/v1/pelanggan",
  ringkasan: "Tambah pelanggan baru",
  permintaan: skemaPermintaanBuatPelanggan,
  respons: { status: 201, deskripsi: "Pelanggan dibuat", skema: skemaResponsPelanggan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "NOMOR_WA_SUDAH_TERDAFTAR"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-permintaan.json", data: contohBuatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-berhasil.json", data: contohBuatBerhasil },
    {
      nama: "nomor-terdaftar",
      jenis: "galat",
      berkas: "buat-nomor-terdaftar.json",
      data: contohBuatNomorTerdaftar,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPelanggan>;

/** PUT /api/v1/pelanggan/{id} — simpan ulang isian formulir pelanggan. */
export const endpointUbahPelanggan = {
  id: "ubahPelanggan",
  metode: "PUT",
  jalur: "/api/v1/pelanggan/{id}",
  ringkasan: "Ubah data pelanggan",
  permintaan: skemaPermintaanUbahPelanggan,
  respons: { status: 200, deskripsi: "Pelanggan diperbarui", skema: skemaResponsPelanggan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "NOMOR_WA_SUDAH_TERDAFTAR"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "ubah-permintaan.json", data: contohUbahPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "ubah-berhasil.json", data: contohUbahBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPelanggan>;

/** POST /api/v1/pelanggan/{id}/anonimkan — permintaan hapus data pelanggan (PLG-05); Owner dan Manager. */
export const endpointAnonimkanPelanggan = {
  id: "anonimkanPelanggan",
  metode: "POST",
  jalur: "/api/v1/pelanggan/{id}/anonimkan",
  ringkasan: "Anonimkan data pribadi pelanggan atas permintaannya",
  permintaan: skemaPermintaanAnonimkanPelanggan,
  respons: { status: 200, deskripsi: "Data pribadi pelanggan sudah dianonimkan", skema: skemaResponsAnonimkanPelanggan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "anonimkan-permintaan.json", data: contohAnonimkanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "anonimkan-berhasil.json", data: contohAnonimkanBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAnonimkanPelanggan>;

export const kontrakPelanggan: KontrakModul = {
  modul: "pelanggan",
  endpoint: [
    endpointDaftarPelanggan,
    endpointCekWhatsappPelanggan,
    endpointDetailPelanggan,
    endpointBuatPelanggan,
    endpointUbahPelanggan,
    endpointAnonimkanPelanggan,
  ],
};
