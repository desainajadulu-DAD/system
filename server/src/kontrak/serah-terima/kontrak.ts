import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohAntreanBerhasil from "./contoh/antrean-berhasil.json";
import contohAntreanKosong from "./contoh/antrean-kosong.json";
import contohAntreanPermintaan from "./contoh/antrean-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailInstalasi from "./contoh/detail-instalasi.json";
import contohDetailLihatSaja from "./contoh/detail-lihat-saja.json";
import contohDetailTempo from "./contoh/detail-tempo.json";
import contohDetailTerkunci from "./contoh/detail-terkunci.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohFotoBerhasil from "./contoh/foto-berhasil.json";
import contohFotoTerlaluBesar from "./contoh/foto-terlalu-besar.json";
import contohSerahkanBerhasil from "./contoh/serahkan-berhasil.json";
import contohSerahkanInstalasi from "./contoh/serahkan-instalasi.json";
import contohSerahkanPermintaan from "./contoh/serahkan-permintaan.json";
import contohSerahkanPermintaanInstalasi from "./contoh/serahkan-permintaan-instalasi.json";
import contohSerahkanSudahDiubah from "./contoh/serahkan-sudah-diubah.json";
import contohSerahkanTerkunci from "./contoh/serahkan-terkunci.json";

/**
 * Kontrak serah terima, pengiriman, dan instalasi untuk HP (F-054; SRT-01 sampai SRT-05; TASK-057 frontend Android,
 * dipenuhi server di TASK-054).
 *
 * Aturan yang dikunci kontrak ini:
 * - Tombol serah terima **terkunci selama saldo pesanan belum nol**, kecuali tempo yang disetujui Owner (SRT-01,
 *   `docs/alur-pembayaran.md` aturan 8). Layar hanya menerima status `lunas` dan `tempoDisetujui`, **tanpa nominal**;
 *   petugas serah terima tidak perlu melihat angka pembayaran. Server tetap menolak dengan `SERAH_TERIMA_TERKUNCI`.
 * - Serah terima mencatat cara (ambil di toko, ekspedisi dengan nomor resi, atau instalasi), jumlah per item, kondisi,
 *   foto, nama penerima, dan **tanda tangan pelanggan di layar** (SRT-02).
 * - Instalasi hanya untuk Jalur Proyek: jadwal, lokasi untuk tombol **Buka di Google Maps**, foto sebelum dan sesudah
 *   (foto sesudah wajib), dan persetujuan pelanggan lewat tanda tangan; masa garansi mulai dicatat server (SRT-03).
 * - Penyerahan boleh **bertahap per item** (SRT-04): status `SEBAGIAN` sampai semua jumlah diserahkan.
 * - Penanggung jawab: Ayura untuk Jalur Cetak, Heru untuk Jalur Proyek (SRT-05). Antrean hanya memuat jalur pelaku.
 * - Setiap penyerahan tercatat di riwayat dan tidak diubah; koreksi lewat komplain atau retur.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaId = z.string().min(1);
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();

export const DAFTAR_STATUS_SERAH_TERIMA = ["MENUNGGU", "SEBAGIAN", "SELESAI"] as const;
const skemaStatus = z.enum(DAFTAR_STATUS_SERAH_TERIMA);
export type StatusSerahTerima = (typeof DAFTAR_STATUS_SERAH_TERIMA)[number];

export const DAFTAR_CARA_SERAH_TERIMA = ["AMBIL_DI_TOKO", "EKSPEDISI", "INSTALASI"] as const;
const skemaCara = z.enum(DAFTAR_CARA_SERAH_TERIMA);
export type CaraSerahTerima = (typeof DAFTAR_CARA_SERAH_TERIMA)[number];

export const DAFTAR_JENIS_FOTO_SERAH_TERIMA = ["BARANG", "SEBELUM", "SESUDAH"] as const;
const skemaJenisFoto = z.enum(DAFTAR_JENIS_FOTO_SERAH_TERIMA);

export const TIPE_FOTO_SERAH_TERIMA = ["image/jpeg", "image/png", "image/webp"] as const;

/** Batas teknis ukuran gambar tanda tangan (PNG, base64): cukup untuk coretan 1000×400 piksel. */
export const PANJANG_MAKS_TANDA_TANGAN = 400_000;

const skemaJalur = z.enum(["CETAK", "PROYEK"]);

/** Cara yang boleh dipilih untuk jalur pesanan; instalasi hanya Jalur Proyek. */
export function caraUntukJalur(jalur: z.infer<typeof skemaJalur>): CaraSerahTerima[] {
  return jalur === "PROYEK" ? ["AMBIL_DI_TOKO", "EKSPEDISI", "INSTALASI"] : ["AMBIL_DI_TOKO", "EKSPEDISI"];
}

const skemaPesanan = z
  .object({
    id: skemaId,
    nomor: z.string().min(1),
    judul: z.string().min(1).max(200),
    pelanggan: skemaOrang,
  })
  .strict();

/** Status pembayaran tanpa nominal: cukup untuk memutuskan kunci serah terima (SRT-01). */
const skemaPembayaran = z
  .object({
    /** Saldo pesanan nol (semua pembayaran terverifikasi). */
    lunas: z.boolean(),
    /** Termin tempo disetujui Owner untuk pesanan ini (F3, G5); hanya berarti bila belum lunas. */
    tempoDisetujui: z.boolean(),
  })
  .strict();

const bidangRingkas = {
  id: skemaId,
  /** `true` untuk data contoh; layar wajib memberi label DEMO. */
  demo: z.boolean(),
  pesanan: skemaPesanan,
  jalur: skemaJalur,
  status: skemaStatus,
  /** Dihitung server dari status pembayaran: belum lunas dan tanpa tempo disetujui. */
  terkunci: z.boolean(),
  /** Jadwal instalasi Jalur Proyek; `null` bila diambil atau dikirim. */
  jadwalInstalasi: skemaWaktu.nullable(),
  /** Ayura untuk cetak, Heru untuk proyek (SRT-05). */
  penanggungJawab: skemaOrang,
  tenggat: skemaTanggal.nullable(),
  diubahPada: skemaWaktu,
};

export const skemaRingkasSerahTerima = z
  .object(bidangRingkas)
  .strict()
  .refine((s) => s.jalur === "PROYEK" || s.jadwalInstalasi === null, { error: "Jadwal instalasi hanya untuk Jalur Proyek." });

const skemaItem = z
  .object({
    id: skemaId,
    nama: z.string().min(1).max(200),
    satuan: z.string().min(1).max(30),
    jumlahPesanan: z.int().min(1),
    /** Jumlah yang sudah diserahkan pada penyerahan sebelumnya (SRT-04). */
    jumlahDiserahkan: z.int().min(0),
  })
  .strict()
  .refine((i) => i.jumlahDiserahkan <= i.jumlahPesanan, { error: "Jumlah diserahkan tidak boleh melebihi jumlah pesanan." });

const skemaLokasi = z
  .object({
    alamat: z.string().min(1).max(500),
    /** Titik dari data pelanggan; `null` bila belum ditandai, tombol Maps memakai alamat. */
    lintang: z.number().min(-90).max(90).nullable(),
    bujur: z.number().min(-180).max(180).nullable(),
  })
  .strict()
  .refine((l) => (l.lintang === null) === (l.bujur === null), { error: "Lintang dan bujur diisi bersamaan." });

const skemaFoto = z
  .object({
    id: skemaId,
    jenis: skemaJenisFoto,
    tipe: z.enum(TIPE_FOTO_SERAH_TERIMA),
    ukuranByte: z.int().min(1),
    url: z.string().startsWith("/api/v1/"),
    /** Penyerahan yang memakai foto ini; `null` bila belum dipakai penyerahan. */
    penyerahanId: skemaId.nullable(),
    oleh: skemaOrang,
    pada: skemaWaktu,
  })
  .strict();

const skemaJumlahItem = z.object({ itemId: skemaId, jumlah: z.int().min(1) }).strict();

const skemaPenyerahan = z
  .object({
    id: skemaId,
    cara: skemaCara,
    nomorResi: z.string().min(1).max(60).nullable(),
    kurir: z.string().min(1).max(60).nullable(),
    jumlah: z.array(skemaJumlahItem).min(1),
    kondisi: z.enum(["BAIK", "ADA_CATATAN"]),
    catatanKondisi: z.string().min(1).max(500).nullable(),
    namaPenerima: z.string().min(1).max(100),
    /** Gambar tanda tangan pelanggan; hanya bisa dibuka dengan sesi staf yang berhak. */
    tandaTanganUrl: z.string().startsWith("/api/v1/"),
    /** Tanggal mulai garansi bila produk bergaransi; lama garansi mengikuti produk, tidak ditulis di aplikasi. */
    garansiMulai: skemaTanggal.nullable(),
    oleh: skemaOrang,
    pada: skemaWaktu,
  })
  .strict()
  .refine((p) => (p.cara === "EKSPEDISI") === (p.nomorResi !== null), { error: "Nomor resi wajib untuk ekspedisi saja." })
  .refine((p) => p.cara === "EKSPEDISI" || p.kurir === null, { error: "Kurir hanya untuk ekspedisi." })
  .refine((p) => (p.kondisi === "ADA_CATATAN") === (p.catatanKondisi !== null), { error: "Catatan kondisi wajib bila ada catatan." });

const KODE_TINDAKAN_SERAH_TERIMA = ["SERAHKAN", "UNGGAH_FOTO"] as const;
export type KodeTindakanSerahTerima = (typeof KODE_TINDAKAN_SERAH_TERIMA)[number];

const skemaTindakan = z
  .object({
    kode: z.enum(KODE_TINDAKAN_SERAH_TERIMA),
    label: z.string().min(1),
    boleh: z.boolean(),
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib ada bila dan hanya bila tindakan belum boleh." });

export const skemaDetailSerahTerima = z
  .object({
    ...bidangRingkas,
    /** Penanda penguncian optimis; naik setiap kali serah terima berubah. */
    versiData: z.int().min(1),
    pembayaran: skemaPembayaran,
    /** Cara yang boleh dipilih untuk jalur pesanan. */
    caraTersedia: z.array(skemaCara).min(1),
    item: z.array(skemaItem).min(1),
    /** Lokasi pemasangan Jalur Proyek; `null` untuk Jalur Cetak. */
    lokasi: skemaLokasi.nullable(),
    /** Terbaru lebih dulu. */
    foto: z.array(skemaFoto),
    /** Terbaru lebih dulu. */
    penyerahan: z.array(skemaPenyerahan),
    tindakan: z.array(skemaTindakan),
  })
  .strict()
  .refine((s) => s.terkunci === (!s.pembayaran.lunas && !s.pembayaran.tempoDisetujui), { error: "Kunci serah terima harus sesuai status pembayaran." })
  .refine((s) => !s.pembayaran.lunas || !s.pembayaran.tempoDisetujui, { error: "Tempo hanya berarti untuk pesanan yang belum lunas." })
  .refine((s) => s.caraTersedia.join() === caraUntukJalur(s.jalur).join(), { error: "Cara serah terima harus sesuai jalur pesanan." })
  .refine((s) => s.jalur === "PROYEK" || (s.lokasi === null && s.jadwalInstalasi === null), { error: "Lokasi dan jadwal instalasi hanya untuk Jalur Proyek." })
  .refine((s) => s.foto.every((f) => s.jalur === "PROYEK" || f.jenis === "BARANG"), { error: "Foto sebelum dan sesudah hanya untuk instalasi Jalur Proyek." })
  .refine((s) => s.penyerahan.every((p) => s.caraTersedia.includes(p.cara)), { error: "Penyerahan harus memakai cara yang tersedia." })
  .refine((s) => s.penyerahan.every((p) => p.jumlah.every((j) => s.item.some((i) => i.id === j.itemId))), { error: "Penyerahan hanya untuk item pesanan ini." })
  .refine(
    (s) =>
      s.item.every((i) => i.jumlahDiserahkan === s.penyerahan.flatMap((p) => p.jumlah).filter((j) => j.itemId === i.id).reduce((a, j) => a + j.jumlah, 0)),
    { error: "Jumlah diserahkan harus sama dengan jumlah di riwayat penyerahan." },
  )
  .refine(
    (s) => {
      const semua = s.item.every((i) => i.jumlahDiserahkan === i.jumlahPesanan);
      const belumAda = s.item.every((i) => i.jumlahDiserahkan === 0);
      if (s.status === "SELESAI") return semua;
      if (s.status === "MENUNGGU") return belumAda;
      return !semua && !belumAda;
    },
    { error: "Status serah terima harus sesuai jumlah yang sudah diserahkan." },
  )
  .refine((s) => s.tindakan.every((t) => s.status !== "SELESAI" || !t.boleh), { error: "Serah terima selesai tidak punya tindakan." })
  .refine((s) => !s.terkunci || s.tindakan.every((t) => t.kode !== "SERAHKAN" || !t.boleh), { error: "Serahkan tidak boleh selama terkunci." })
  .refine((s) => new Set(s.tindakan.map((t) => t.kode)).size === s.tindakan.length, { error: "Kode tindakan tidak boleh berulang." });

export const skemaResponsSerahTerima = z.object({ serahTerima: skemaDetailSerahTerima }).strict();

export const skemaKueriAntreanSerahTerima = z
  .object({
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsAntreanSerahTerima = z
  .object({
    /** Jadwal instalasi dan tenggat terdekat lebih dulu; yang terkunci tetap tampil dengan tanda. */
    serahTerima: z.array(skemaRingkasSerahTerima),
    kursorBerikutnya: z.string().min(1).nullable(),
  })
  .strict()
  .refine((a) => a.serahTerima.every((s) => s.status !== "SELESAI"), { error: "Antrean hanya memuat serah terima yang belum selesai." });

export const skemaPermintaanSerahkan = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    cara: skemaCara,
    nomorResi: z.string().trim().min(3, "Nomor resi minimal 3 karakter.").max(60).nullable(),
    kurir: z.string().trim().min(2).max(60).nullable(),
    /** Jumlah yang diserahkan sekarang per item; boleh sebagian (SRT-04). */
    jumlah: z.array(skemaJumlahItem).min(1),
    kondisi: z.enum(["BAIK", "ADA_CATATAN"]),
    catatanKondisi: z.string().trim().min(5, "Catatan kondisi minimal 5 huruf.").max(500).nullable(),
    namaPenerima: z.string().trim().min(2, "Nama penerima minimal 2 huruf.").max(100),
    /** Gambar PNG tanda tangan pelanggan dalam base64, tanpa awalan `data:`. */
    tandaTanganPng: z.base64().min(100).max(PANJANG_MAKS_TANDA_TANGAN),
    /** Foto yang sudah diunggah untuk penyerahan ini. */
    fotoId: z.array(skemaId),
  })
  .strict()
  .refine((p) => (p.cara === "EKSPEDISI") === (p.nomorResi !== null), { error: "Nomor resi wajib untuk ekspedisi saja." })
  .refine((p) => p.cara === "EKSPEDISI" || p.kurir === null, { error: "Kurir hanya untuk ekspedisi." })
  .refine((p) => (p.kondisi === "ADA_CATATAN") === (p.catatanKondisi !== null), { error: "Catatan kondisi wajib bila ada catatan." })
  .refine((p) => new Set(p.jumlah.map((j) => j.itemId)).size === p.jumlah.length, { error: "Item tidak boleh berulang." })
  .refine((p) => p.cara !== "INSTALASI" || p.fotoId.length > 0, { error: "Instalasi wajib disertai foto sesudah." });

export type RingkasSerahTerima = z.infer<typeof skemaRingkasSerahTerima>;
export type DetailSerahTerima = z.infer<typeof skemaDetailSerahTerima>;
export type ResponsAntreanSerahTerima = z.infer<typeof skemaResponsAntreanSerahTerima>;
export type PermintaanSerahkan = z.infer<typeof skemaPermintaanSerahkan>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak };

/** GET /api/v1/serah-terima — antrean serah terima jalur pelaku. */
export const endpointAntreanSerahTerima = {
  id: "antreanSerahTerima",
  metode: "GET",
  jalur: "/api/v1/serah-terima",
  ringkasan: "Antrean serah terima",
  kueri: skemaKueriAntreanSerahTerima,
  respons: { status: 200, deskripsi: "Pesanan lulus QC yang belum selesai diserahkan", skema: skemaResponsAntreanSerahTerima },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "antrean-permintaan.json", data: contohAntreanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "antrean-berhasil.json", data: contohAntreanBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "antrean-kosong.json", data: contohAntreanKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAntreanSerahTerima>;

/** GET /api/v1/serah-terima/{id} — item, status pembayaran tanpa nominal, lokasi, foto, dan riwayat penyerahan. */
export const endpointDetailSerahTerima = {
  id: "detailSerahTerima",
  metode: "GET",
  jalur: "/api/v1/serah-terima/{id}",
  ringkasan: "Rincian serah terima",
  respons: { status: 200, deskripsi: "Rincian serah terima dan tindakan untuk peran pelaku", skema: skemaResponsSerahTerima },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "terkunci", jenis: "berhasil", berkas: "detail-terkunci.json", data: contohDetailTerkunci },
    { nama: "tempo", jenis: "berhasil", berkas: "detail-tempo.json", data: contohDetailTempo },
    { nama: "instalasi", jenis: "berhasil", berkas: "detail-instalasi.json", data: contohDetailInstalasi },
    { nama: "lihat-saja", jenis: "berhasil", berkas: "detail-lihat-saja.json", data: contohDetailLihatSaja },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSerahTerima>;

/** POST /api/v1/serah-terima/{id}/foto — unggah foto barang, sebelum, atau sesudah instalasi. */
export const endpointFotoSerahTerima = {
  id: "fotoSerahTerima",
  metode: "POST",
  jalur: "/api/v1/serah-terima/{id}/foto",
  ringkasan: "Unggah foto serah terima",
  permintaanBerkas: {
    tipe: TIPE_FOTO_SERAH_TERIMA,
    keterangan: "Satu foto, isi permintaan berupa berkas biner. Jenis foto di kepala `X-Jenis-Foto`: `BARANG`, `SEBELUM`, atau `SESUDAH`.",
  },
  respons: { status: 200, deskripsi: "Serah terima dengan foto baru", skema: skemaResponsSerahTerima },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_TIDAK_SAH", "BERKAS_TIDAK_DIDUKUNG", "BERKAS_TERLALU_BESAR"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "foto-berhasil.json", data: contohFotoBerhasil },
    { nama: "terlalu-besar", jenis: "galat", berkas: "foto-terlalu-besar.json", data: contohFotoTerlaluBesar },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSerahTerima>;

/** POST /api/v1/serah-terima/{id}/serahkan — catat penyerahan dengan tanda tangan pelanggan (SRT-01 sampai SRT-04). */
export const endpointSerahkan = {
  id: "serahkan",
  metode: "POST",
  jalur: "/api/v1/serah-terima/{id}/serahkan",
  ringkasan: "Serahkan pesanan ke pelanggan",
  permintaan: skemaPermintaanSerahkan,
  respons: { status: 201, deskripsi: "Serah terima sesudah penyerahan dicatat", skema: skemaResponsSerahTerima },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SERAH_TERIMA_SUDAH_DIUBAH", "SERAH_TERIMA_TERKUNCI", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "serahkan-permintaan.json", data: contohSerahkanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "serahkan-berhasil.json", data: contohSerahkanBerhasil },
    { nama: "permintaan-instalasi", jenis: "permintaan", berkas: "serahkan-permintaan-instalasi.json", data: contohSerahkanPermintaanInstalasi },
    { nama: "instalasi", jenis: "berhasil", berkas: "serahkan-instalasi.json", data: contohSerahkanInstalasi },
    { nama: "terkunci", jenis: "galat", berkas: "serahkan-terkunci.json", data: contohSerahkanTerkunci },
    { nama: "sudah-diubah", jenis: "galat", berkas: "serahkan-sudah-diubah.json", data: contohSerahkanSudahDiubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSerahTerima>;

export const kontrakSerahTerima: KontrakModul = {
  modul: "serah-terima",
  endpoint: [endpointAntreanSerahTerima, endpointDetailSerahTerima, endpointFotoSerahTerima, endpointSerahkan],
};
