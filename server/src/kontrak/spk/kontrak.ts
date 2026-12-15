import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohAntreanCetak from "./contoh/antrean-cetak.json";
import contohAntreanKosong from "./contoh/antrean-kosong.json";
import contohAntreanPermintaan from "./contoh/antrean-permintaan.json";
import contohAntreanProyek from "./contoh/antrean-proyek.json";
import contohAntreanTertahan from "./contoh/antrean-tertahan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailCetak from "./contoh/detail-cetak.json";
import contohDetailLihatSaja from "./contoh/detail-lihat-saja.json";
import contohDetailSiap from "./contoh/detail-siap.json";
import contohDetailTertahan from "./contoh/detail-tertahan.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohFotoBerhasil from "./contoh/foto-berhasil.json";
import contohFotoTerlaluBesar from "./contoh/foto-terlalu-besar.json";
import contohJawabBerhasil from "./contoh/jawab-berhasil.json";
import contohJawabPermintaan from "./contoh/jawab-permintaan.json";
import contohKendalaBerhasil from "./contoh/kendala-berhasil.json";
import contohKendalaPermintaan from "./contoh/kendala-permintaan.json";
import contohKlarifikasiBerhasil from "./contoh/klarifikasi-berhasil.json";
import contohKlarifikasiPermintaan from "./contoh/klarifikasi-permintaan.json";
import contohTahapBerhasil from "./contoh/tahap-berhasil.json";
import contohTahapPermintaan from "./contoh/tahap-permintaan.json";
import contohTahapSudahDiubah from "./contoh/tahap-sudah-diubah.json";
import contohTahapTertahan from "./contoh/tahap-tertahan.json";

/**
 * Kontrak SPK (surat perintah kerja) dan antrean produksi untuk pelaksana (F-052; SPK-02 sampai SPK-04 dan SPK-06;
 * TASK-056 frontend Android, dipenuhi server di TASK-052).
 *
 * Aturan yang dikunci kontrak ini:
 * - SPK memuat **salinan spesifikasi final**, file final, tenggat, penanggung jawab, dan daftar tahap kerja (SPK-02).
 *   Penerbitan SPK (syarat SPK-01: DP terverifikasi dan desain final) ada di server TASK-052, bukan di layar ini.
 * - Antrean tiga tab: **Cetak** urut tenggat, **Proyek** urut tenggat dengan tahap aktif untuk dikelompokkan per
 *   tahap, dan **Tertahan** (SPK-03). Tab yang tersedia dihitung server dari peran pelaku (`tabTersedia`).
 * - Tahap dikerjakan **berurutan**: hanya tahap aktif (tahap pertama yang belum selesai) yang bisa dimulai atau
 *   diselesaikan. Tahap terakhir selesai berarti SPK selesai dan pekerjaan pindah ke QC (TASK-053).
 * - Kendala dan foto progres hanya ditambah, tidak diubah atau dihapus (SPK-04). Foto dikirim terpisah sebagai berkas
 *   biner lewat antrean unggah HP; foto yang sama (hash sama) tidak berlipat.
 * - **Hentikan dan minta klarifikasi** menahan SPK sampai dijawab Admin atau Kepala produksi (SPK-06). Selama
 *   tertahan, tahap tidak bisa dimulai atau diselesaikan; kendala dan foto tetap bisa dicatat.
 * - **Tidak ada data uang**: pelaksana produksi tidak melihat harga atau pembayaran (PRD bagian 2).
 * - Daftar `tindakan` dihitung server untuk peran pelaku (SPK KELOLA). Manager hanya melihat dan mendapat daftar
 *   kosong; server tetap menolak bila dipanggil langsung.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaId = z.string().min(1);
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();

export const DAFTAR_STATUS_SPK = ["SIAP_DIKERJAKAN", "DIKERJAKAN", "TERTAHAN", "SELESAI"] as const;
const skemaStatusSpk = z.enum(DAFTAR_STATUS_SPK);
export type StatusSpk = (typeof DAFTAR_STATUS_SPK)[number];

export const DAFTAR_TAB_ANTREAN_SPK = ["CETAK", "PROYEK", "TERTAHAN"] as const;
const skemaTabSpk = z.enum(DAFTAR_TAB_ANTREAN_SPK);
export type TabAntreanSpk = (typeof DAFTAR_TAB_ANTREAN_SPK)[number];

const DAFTAR_STATUS_TAHAP = ["BELUM", "DIKERJAKAN", "SELESAI"] as const;

/** Foto progres yang bisa dibuka di HP dan tautan status; dikompres HP sebelum dikirim. */
export const TIPE_FOTO_PROGRES = ["image/jpeg", "image/png", "image/webp"] as const;

const skemaJalur = z.enum(["CETAK", "PROYEK"]);

/** Tab tempat sebuah SPK tampil; SPK selesai keluar dari antrean. */
export function tabUntukSpk(jalur: z.infer<typeof skemaJalur>, status: StatusSpk): TabAntreanSpk | null {
  if (status === "SELESAI") return null;
  if (status === "TERTAHAN") return "TERTAHAN";
  return jalur;
}

const skemaBerkas = z
  .object({
    id: skemaId,
    nama: z.string().min(1).max(200),
    tipe: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
    ukuranByte: z.int().min(1),
    /** Alamat berkas di server; hanya bisa dibuka dengan sesi staf yang berhak. */
    url: z.string().startsWith("/api/v1/"),
  })
  .strict();

const skemaPesananSpk = z
  .object({
    id: skemaId,
    nomor: z.string().min(1),
    judul: z.string().min(1).max(200),
    pelanggan: skemaOrang,
  })
  .strict();

const skemaTahapAktif = z.object({ urutan: z.int().min(1), nama: z.string().min(1).max(100) }).strict();

const bidangRingkas = {
  id: skemaId,
  /** `true` untuk data contoh; layar wajib memberi label DEMO. */
  demo: z.boolean(),
  /** Nomor dokumen `SPK-tahun-urut` dari penghitung dokumen. */
  nomor: z.string().min(1),
  pesanan: skemaPesananSpk,
  jalur: skemaJalur,
  status: skemaStatusSpk,
  /** Jumlah tahap selesai dan seluruh tahap, untuk bilah progres. */
  tahapSelesai: z.int().min(0),
  tahapTotal: z.int().min(1),
  /** Tahap pertama yang belum selesai; `null` bila semua tahap selesai. */
  tahapAktif: skemaTahapAktif.nullable(),
  /** Bima untuk cetak, Heru dan tim untuk proyek (SPK-02). */
  penanggungJawab: z.array(skemaOrang).min(1),
  tenggat: skemaTanggal.nullable(),
  /** Dihitung server dari tenggat (PSN-05). */
  terlambat: z.boolean(),
  jumlahFoto: z.int().min(0),
  diubahPada: skemaWaktu,
};

const cekRingkas = (s: { tahapSelesai: number; tahapTotal: number; tahapAktif: unknown; status: StatusSpk }) =>
  s.tahapSelesai <= s.tahapTotal && (s.tahapAktif === null) === (s.tahapSelesai === s.tahapTotal) && (s.status === "SELESAI") === (s.tahapAktif === null);

export const skemaRingkasSpk = z
  .object(bidangRingkas)
  .strict()
  .refine(cekRingkas, { error: "Tahap aktif harus sesuai jumlah tahap selesai dan status SPK." });

const KODE_TINDAKAN_SPK = ["MULAI_TAHAP", "SELESAIKAN_TAHAP", "CATAT_KENDALA", "UNGGAH_FOTO", "MINTA_KLARIFIKASI", "JAWAB_KLARIFIKASI"] as const;
export type KodeTindakanSpk = (typeof KODE_TINDAKAN_SPK)[number];

const skemaTindakan = z
  .object({
    kode: z.enum(KODE_TINDAKAN_SPK),
    label: z.string().min(1),
    boleh: z.boolean(),
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib ada bila dan hanya bila tindakan belum boleh." });

const skemaTahap = z
  .object({
    id: skemaId,
    urutan: z.int().min(1),
    nama: z.string().min(1).max(100),
    status: z.enum(DAFTAR_STATUS_TAHAP),
    mulaiPada: skemaWaktu.nullable(),
    selesaiPada: skemaWaktu.nullable(),
    /** Pelaksana terakhir yang memperbarui tahap. */
    oleh: skemaOrang.nullable(),
  })
  .strict()
  .refine((t) => (t.status === "BELUM") === (t.mulaiPada === null), { error: "Waktu mulai ada bila dan hanya bila tahap sudah dimulai." })
  .refine((t) => (t.status === "SELESAI") === (t.selesaiPada !== null), { error: "Waktu selesai ada bila dan hanya bila tahap selesai." })
  .refine((t) => (t.status === "BELUM") === (t.oleh === null), { error: "Pelaksana ada bila dan hanya bila tahap sudah dimulai." });

const skemaKendala = z
  .object({ id: skemaId, catatan: z.string().min(1).max(500), oleh: skemaOrang, pada: skemaWaktu })
  .strict();

const skemaFoto = z
  .object({
    id: skemaId,
    tipe: z.enum(TIPE_FOTO_PROGRES),
    ukuranByte: z.int().min(1),
    url: z.string().startsWith("/api/v1/"),
    /** Tahap aktif saat foto diambil di HP; `null` bila SPK belum dimulai. */
    tahapId: skemaId.nullable(),
    oleh: skemaOrang,
    pada: skemaWaktu,
  })
  .strict();

const skemaKlarifikasi = z
  .object({
    id: skemaId,
    alasan: z.string().min(1).max(500),
    dimintaOleh: skemaOrang,
    dimintaPada: skemaWaktu,
    jawaban: z.string().min(1).max(500).nullable(),
    dijawabOleh: skemaOrang.nullable(),
    dijawabPada: skemaWaktu.nullable(),
  })
  .strict()
  .refine((k) => (k.jawaban === null) === (k.dijawabOleh === null) && (k.jawaban === null) === (k.dijawabPada === null), {
    error: "Jawaban, penjawab, dan waktu jawab ada bersamaan.",
  });

const skemaLokasi = z
  .object({
    alamat: z.string().min(1).max(500),
    /** Titik dari data pelanggan (TASK-025); `null` bila belum ditandai, tombol Maps memakai alamat. */
    lintang: z.number().min(-90).max(90).nullable(),
    bujur: z.number().min(-180).max(180).nullable(),
  })
  .strict()
  .refine((l) => (l.lintang === null) === (l.bujur === null), { error: "Lintang dan bujur diisi bersamaan." });

/** Tindakan yang mengubah tahap tidak boleh selama SPK tertahan. */
function tindakanSesuai(d: { status: StatusSpk; tahapAktif: unknown }, t: z.infer<typeof skemaTindakan>): boolean {
  switch (t.kode) {
    case "MULAI_TAHAP":
    case "SELESAIKAN_TAHAP":
      return d.status !== "SELESAI" && (d.status !== "TERTAHAN" || !t.boleh);
    case "MINTA_KLARIFIKASI":
      return d.status === "SIAP_DIKERJAKAN" || d.status === "DIKERJAKAN";
    case "JAWAB_KLARIFIKASI":
      return d.status === "TERTAHAN";
    case "CATAT_KENDALA":
    case "UNGGAH_FOTO":
      return d.status !== "SELESAI";
  }
}

export const skemaDetailSpk = z
  .object({
    ...bidangRingkas,
    /** Penanda penguncian optimis; naik setiap kali SPK berubah. */
    versiData: z.int().min(1),
    terbitPada: skemaWaktu,
    diterbitkanOleh: skemaOrang,
    /** Salinan spesifikasi final saat SPK terbit (SPK-02); tidak berubah walau katalog berubah. */
    spesifikasi: z.array(z.object({ label: z.string().min(1).max(100), nilai: z.string().min(1).max(500) }).strict()).min(1),
    catatan: z.string().min(1).max(2000).nullable(),
    fileFinal: z.array(skemaBerkas),
    /** Lokasi pemasangan Jalur Proyek; `null` untuk Jalur Cetak atau proyek tanpa pemasangan. */
    lokasi: skemaLokasi.nullable(),
    tahap: z.array(skemaTahap).min(1),
    /** Terbaru lebih dulu. */
    kendala: z.array(skemaKendala),
    /** Terbaru lebih dulu. */
    foto: z.array(skemaFoto),
    /** Terbaru lebih dulu; SPK tertahan bila klarifikasi terbaru belum dijawab (SPK-06). */
    klarifikasi: z.array(skemaKlarifikasi),
    tindakan: z.array(skemaTindakan),
  })
  .strict()
  .refine(cekRingkas, { error: "Tahap aktif harus sesuai jumlah tahap selesai dan status SPK." })
  .refine((d) => d.tahap.every((t, i) => t.urutan === i + 1), { error: "Tahap harus berurutan bernomor 1 sampai n." })
  .refine((d) => d.tahapTotal === d.tahap.length && d.tahapSelesai === d.tahap.filter((t) => t.status === "SELESAI").length, {
    error: "Jumlah tahap harus sesuai daftar tahap.",
  })
  .refine(
    (d) => {
      // Tahap berurutan: semua tahap selesai berada di depan, paling banyak satu tahap sedang dikerjakan sesudahnya.
      const urutan = d.tahap.map((t) => t.status).join(",");
      return /^(SELESAI,)*(SELESAI|DIKERJAKAN|BELUM)?(,BELUM)*$/.test(urutan);
    },
    { error: "Tahap harus dikerjakan berurutan." },
  )
  .refine((d) => d.tahapAktif === null || d.tahap[d.tahapSelesai]?.nama === d.tahapAktif.nama, { error: "Tahap aktif harus tahap pertama yang belum selesai." })
  .refine((d) => (d.status === "SIAP_DIKERJAKAN") === d.tahap.every((t) => t.status === "BELUM") || d.status === "TERTAHAN", {
    error: "SPK siap dikerjakan bila dan hanya bila belum ada tahap yang dimulai.",
  })
  .refine((d) => (d.status === "TERTAHAN") === (d.klarifikasi.length > 0 && d.klarifikasi.at(0)?.jawaban === null), {
    error: "SPK tertahan bila dan hanya bila klarifikasi terbaru belum dijawab.",
  })
  .refine((d) => d.klarifikasi.slice(1).every((k) => k.jawaban !== null), { error: "Hanya klarifikasi terbaru yang boleh belum dijawab." })
  .refine((d) => d.jalur === "PROYEK" || d.lokasi === null, { error: "Lokasi pemasangan hanya untuk Jalur Proyek." })
  .refine((d) => d.jumlahFoto === d.foto.length, { error: "Jumlah foto harus sesuai daftar foto." })
  .refine((d) => d.foto.every((f) => f.tahapId === null || d.tahap.some((t) => t.id === f.tahapId)), { error: "Foto hanya untuk tahap SPK ini." })
  .refine((d) => d.tindakan.every((t) => tindakanSesuai(d, t)), { error: "Tindakan harus sesuai status SPK." })
  .refine((d) => new Set(d.tindakan.map((t) => t.kode)).size === d.tindakan.length, { error: "Kode tindakan tidak boleh berulang." });

export const skemaResponsSpk = z.object({ spk: skemaDetailSpk }).strict();

export const skemaKueriAntreanSpk = z
  .object({
    /** Tanpa tab: tab pertama yang tersedia untuk peran pelaku. */
    tab: skemaTabSpk.optional(),
    /** `SAYA`: hanya SPK dengan pelaku sebagai penanggung jawab. */
    pelaksana: z.literal("SAYA").optional(),
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsAntreanSpk = z
  .object({
    tab: skemaTabSpk,
    /**
     * Tab untuk peran pelaku: Desainer (cetak) melihat Cetak dan Tertahan; Kepala produksi dan Produksi melihat Proyek
     * dan Tertahan; Owner, Manager, dan Admin melihat ketiganya.
     */
    tabTersedia: z.array(skemaTabSpk).min(1),
    /** Urut tenggat terdekat lebih dulu; tanpa tenggat paling bawah. Tab Proyek dikelompokkan layar per tahap aktif. */
    spk: z.array(skemaRingkasSpk),
    kursorBerikutnya: z.string().min(1).nullable(),
    /** Jumlah per tab yang tersedia, dihitung dari seluruh hasil, bukan hanya halaman ini. */
    jumlahPerTab: z.partialRecord(skemaTabSpk, z.int().min(0)),
  })
  .strict()
  .refine((a) => a.tabTersedia.includes(a.tab), { error: "Tab harus salah satu tab yang tersedia." })
  .refine((a) => new Set(a.tabTersedia).size === a.tabTersedia.length, { error: "Tab tersedia tidak boleh berulang." })
  .refine((a) => Object.keys(a.jumlahPerTab).length === a.tabTersedia.length && a.tabTersedia.every((t) => a.jumlahPerTab[t] !== undefined), {
    error: "Jumlah per tab harus untuk setiap tab yang tersedia.",
  })
  .refine((a) => a.spk.every((s) => tabUntukSpk(s.jalur, s.status) === a.tab), { error: "Isi antrean harus sesuai tab." })
  .refine((a) => a.spk.length <= Number(a.jumlahPerTab[a.tab]), { error: "Jumlah tab harus mencakup semua baris halaman." });

export const skemaPermintaanTahapSpk = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    /** Harus tahap aktif; server menolak tahap lain dengan `TRANSISI_TIDAK_SAH`. */
    tahapId: skemaId,
    aksi: z.enum(["MULAI", "SELESAI"]),
  })
  .strict();

const skemaTeksAlasan = (nama: string) =>
  z
    .string()
    .trim()
    .min(5, `${nama} minimal 5 huruf.`)
    .max(500, `${nama} paling banyak 500 huruf.`);

/** Kendala hanya ditambah; tidak memakai `versiData` agar catatan dari lapangan tidak tertolak karena SPK berubah. */
export const skemaPermintaanKendalaSpk = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, catatan: skemaTeksAlasan("Catatan kendala") })
  .strict();

export const skemaPermintaanKlarifikasiSpk = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, versiData: z.int().min(1), alasan: skemaTeksAlasan("Alasan") })
  .strict();

export const skemaPermintaanJawabKlarifikasiSpk = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, versiData: z.int().min(1), jawaban: skemaTeksAlasan("Jawaban") })
  .strict();

export type RingkasSpk = z.infer<typeof skemaRingkasSpk>;
export type DetailSpk = z.infer<typeof skemaDetailSpk>;
export type ResponsAntreanSpk = z.infer<typeof skemaResponsAntreanSpk>;
export type KueriAntreanSpk = z.infer<typeof skemaKueriAntreanSpk>;
export type PermintaanTahapSpk = z.infer<typeof skemaPermintaanTahapSpk>;
export type PermintaanKendalaSpk = z.infer<typeof skemaPermintaanKendalaSpk>;
export type PermintaanKlarifikasiSpk = z.infer<typeof skemaPermintaanKlarifikasiSpk>;
export type PermintaanJawabKlarifikasiSpk = z.infer<typeof skemaPermintaanJawabKlarifikasiSpk>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak };

/** GET /api/v1/spk — antrean SPK per tab (Bima dan Heru: pagi hari daftar SPK dan urutannya, workflow-tim bagian 7). */
export const endpointAntreanSpk = {
  id: "antreanSpk",
  metode: "GET",
  jalur: "/api/v1/spk",
  ringkasan: "Antrean SPK per tab",
  kueri: skemaKueriAntreanSpk,
  respons: { status: 200, deskripsi: "SPK di tab yang diminta, urut tenggat terdekat", skema: skemaResponsAntreanSpk },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "antrean-permintaan.json", data: contohAntreanPermintaan },
    { nama: "proyek", jenis: "berhasil", berkas: "antrean-proyek.json", data: contohAntreanProyek },
    { nama: "cetak", jenis: "berhasil", berkas: "antrean-cetak.json", data: contohAntreanCetak },
    { nama: "tertahan", jenis: "berhasil", berkas: "antrean-tertahan.json", data: contohAntreanTertahan },
    { nama: "kosong", jenis: "berhasil", berkas: "antrean-kosong.json", data: contohAntreanKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAntreanSpk>;

/** GET /api/v1/spk/{id} — rincian SPK: spesifikasi, file final, lokasi, tahap, foto, kendala, klarifikasi. */
export const endpointDetailSpk = {
  id: "detailSpk",
  metode: "GET",
  jalur: "/api/v1/spk/{id}",
  ringkasan: "Rincian SPK",
  respons: { status: 200, deskripsi: "Rincian SPK dan tindakan untuk peran pelaku", skema: skemaResponsSpk },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "siap", jenis: "berhasil", berkas: "detail-siap.json", data: contohDetailSiap },
    { nama: "cetak", jenis: "berhasil", berkas: "detail-cetak.json", data: contohDetailCetak },
    { nama: "tertahan", jenis: "berhasil", berkas: "detail-tertahan.json", data: contohDetailTertahan },
    { nama: "lihat-saja", jenis: "berhasil", berkas: "detail-lihat-saja.json", data: contohDetailLihatSaja },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSpk>;

/** POST /api/v1/spk/{id}/tahap — mulai atau selesaikan tahap aktif (SPK-04). */
export const endpointTahapSpk = {
  id: "tahapSpk",
  metode: "POST",
  jalur: "/api/v1/spk/{id}/tahap",
  ringkasan: "Perbarui tahap kerja SPK",
  permintaan: skemaPermintaanTahapSpk,
  respons: { status: 200, deskripsi: "SPK sesudah tahap diperbarui", skema: skemaResponsSpk },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SPK_SUDAH_DIUBAH", "SPK_TERTAHAN", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tahap-permintaan.json", data: contohTahapPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tahap-berhasil.json", data: contohTahapBerhasil },
    { nama: "sudah-diubah", jenis: "galat", berkas: "tahap-sudah-diubah.json", data: contohTahapSudahDiubah },
    { nama: "tertahan", jenis: "galat", berkas: "tahap-tertahan.json", data: contohTahapTertahan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSpk>;

/** POST /api/v1/spk/{id}/kendala — catat kendala produksi (SPK-04); hanya ditambah. */
export const endpointKendalaSpk = {
  id: "kendalaSpk",
  metode: "POST",
  jalur: "/api/v1/spk/{id}/kendala",
  ringkasan: "Catat kendala SPK",
  permintaan: skemaPermintaanKendalaSpk,
  respons: { status: 201, deskripsi: "SPK dengan kendala baru", skema: skemaResponsSpk },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "kendala-permintaan.json", data: contohKendalaPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "kendala-berhasil.json", data: contohKendalaBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSpk>;

/** POST /api/v1/spk/{id}/foto — unggah satu foto progres dari antrean unggah HP; foto sama tidak berlipat. */
export const endpointFotoSpk = {
  id: "fotoSpk",
  metode: "POST",
  jalur: "/api/v1/spk/{id}/foto",
  ringkasan: "Unggah foto progres SPK",
  permintaanBerkas: {
    tipe: TIPE_FOTO_PROGRES,
    keterangan:
      "Satu foto progres, isi permintaan berupa berkas biner. Tahap aktif saat foto diambil di kepala `X-Tahap-Id` (boleh kosong bila SPK belum dimulai).",
  },
  respons: { status: 200, deskripsi: "SPK dengan foto baru", skema: skemaResponsSpk },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_TIDAK_SAH", "BERKAS_TIDAK_DIDUKUNG", "BERKAS_TERLALU_BESAR"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "foto-berhasil.json", data: contohFotoBerhasil },
    { nama: "terlalu-besar", jenis: "galat", berkas: "foto-terlalu-besar.json", data: contohFotoTerlaluBesar },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSpk>;

/** POST /api/v1/spk/{id}/klarifikasi — hentikan dan minta klarifikasi (SPK-06). */
export const endpointKlarifikasiSpk = {
  id: "klarifikasiSpk",
  metode: "POST",
  jalur: "/api/v1/spk/{id}/klarifikasi",
  ringkasan: "Hentikan SPK dan minta klarifikasi",
  permintaan: skemaPermintaanKlarifikasiSpk,
  respons: { status: 201, deskripsi: "SPK tertahan", skema: skemaResponsSpk },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SPK_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "klarifikasi-permintaan.json", data: contohKlarifikasiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "klarifikasi-berhasil.json", data: contohKlarifikasiBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSpk>;

/** POST /api/v1/spk/{id}/klarifikasi/jawab — Admin atau Kepala produksi menjawab; SPK lanjut (SPK-06). */
export const endpointJawabKlarifikasiSpk = {
  id: "jawabKlarifikasiSpk",
  metode: "POST",
  jalur: "/api/v1/spk/{id}/klarifikasi/jawab",
  ringkasan: "Jawab klarifikasi SPK",
  permintaan: skemaPermintaanJawabKlarifikasiSpk,
  respons: { status: 200, deskripsi: "SPK yang dilanjutkan", skema: skemaResponsSpk },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SPK_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "jawab-permintaan.json", data: contohJawabPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "jawab-berhasil.json", data: contohJawabBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSpk>;

export const kontrakSpk: KontrakModul = {
  modul: "spk",
  endpoint: [
    endpointAntreanSpk,
    endpointDetailSpk,
    endpointTahapSpk,
    endpointKendalaSpk,
    endpointFotoSpk,
    endpointKlarifikasiSpk,
    endpointJawabKlarifikasiSpk,
  ],
};
