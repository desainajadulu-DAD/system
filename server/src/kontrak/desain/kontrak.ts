import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohAntreanBerhasil from "./contoh/antrean-berhasil.json";
import contohAntreanKosong from "./contoh/antrean-kosong.json";
import contohAntreanPermintaan from "./contoh/antrean-permintaan.json";
import contohAntreanRevisi from "./contoh/antrean-revisi.json";
import contohDetailBaru from "./contoh/detail-baru.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailFinal from "./contoh/detail-final.json";
import contohDetailLihatSaja from "./contoh/detail-lihat-saja.json";
import contohDetailMelebihiJatah from "./contoh/detail-melebihi-jatah.json";
import contohDetailMenunggu from "./contoh/detail-menunggu.json";
import contohDetailSiapCetak from "./contoh/detail-siap-cetak.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohSiapCetakBelumLengkap from "./contoh/siap-cetak-belum-lengkap.json";
import contohSiapCetakBerhasil from "./contoh/siap-cetak-berhasil.json";
import contohSiapCetakPermintaan from "./contoh/siap-cetak-permintaan.json";
import contohTindakanBerhasil from "./contoh/tindakan-berhasil.json";
import contohTindakanMelebihiJatah from "./contoh/tindakan-melebihi-jatah.json";
import contohTindakanPermintaan from "./contoh/tindakan-permintaan.json";
import contohTindakanSudahDiubah from "./contoh/tindakan-sudah-diubah.json";
import contohUnggahBerhasil from "./contoh/unggah-berhasil.json";
import contohUnggahTerlaluBesar from "./contoh/unggah-terlalu-besar.json";
import contohVersiBerhasil from "./contoh/versi-berhasil.json";
import contohVersiPermintaan from "./contoh/versi-permintaan.json";
import contohTautanAktif from "./contoh/tautan-aktif.json";
import contohTautanBaru from "./contoh/tautan-baru.json";
import contohTautanBelumAda from "./contoh/tautan-belum-ada.json";

/**
 * Kontrak pekerjaan desain untuk staf (F-051; DSN-02 sampai DSN-05; TASK-055 frontend Android, dipenuhi server di
 * TASK-050 dan TASK-051).
 *
 * Aturan yang dikunci kontrak ini:
 * - Satu **pekerjaan desain** per jalur pesanan (Cetak atau Proyek). Desainer mengunggah draf sebagai **versi
 *   bernomor**; berkas draf dikirim terpisah sebagai berkas biner sesudah versinya dibuat, seperti foto bukti bayar.
 * - Pelanggan memutuskan **Setuju** atau **Minta revisi** di tautan status (DSN-02, DSN-04; TASK-058). Kontrak ini
 *   hanya menampilkan keputusannya; staf tidak bisa menyetujui atas nama pelanggan.
 * - Revisi dihitung server terhadap **jatah dari penawaran** (DSN-03). Revisi di atas jatah tidak boleh dikerjakan
 *   sebelum biaya tambahannya disetujui pelanggan: tindakan `MULAI_REVISI` tampil nonaktif dengan alasannya.
 * - **Cek file siap cetak** (DSN-05) hanya untuk Jalur Cetak. Daftar butirnya dari server (pengaturan), semua wajib
 *   dicentang sebelum file final masuk antrean cetak. Jalur Proyek langsung `FINAL` setelah disetujui pelanggan.
 * - **Tidak ada data uang** di kontrak ini: desainer tidak melihat pembayaran (PRD bagian 2). Biaya tambahan revisi
 *   hanya muncul sebagai tanda "menunggu biaya tambahan", tanpa nominal.
 * - Daftar `tindakan` dihitung server untuk peran pelaku (DSN KELOLA: Owner dan Desainer). Peran yang hanya melihat
 *   (Manager, Admin) mendapat daftar kosong; server tetap menolak bila dipanggil langsung.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaId = z.string().min(1);
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();

export const DAFTAR_STATUS_DESAIN = ["DIKERJAKAN", "MENUNGGU_PERSETUJUAN", "REVISI_DIMINTA", "DISETUJUI", "FINAL"] as const;
const skemaStatusDesain = z.enum(DAFTAR_STATUS_DESAIN);
export type StatusDesain = (typeof DAFTAR_STATUS_DESAIN)[number];

/** Tab antrean desain; `FINAL` tidak masuk antrean mana pun karena pekerjaan desain sudah selesai. */
export const DAFTAR_TAB_ANTREAN_DESAIN = ["DIKERJAKAN", "MENUNGGU_PELANGGAN", "REVISI_MASUK", "CEK_SIAP_CETAK"] as const;
export type TabAntreanDesain = (typeof DAFTAR_TAB_ANTREAN_DESAIN)[number];

/** Tab tempat sebuah status tampil. */
export const TAB_UNTUK_STATUS: Record<StatusDesain, TabAntreanDesain | null> = {
  DIKERJAKAN: "DIKERJAKAN",
  MENUNGGU_PERSETUJUAN: "MENUNGGU_PELANGGAN",
  REVISI_DIMINTA: "REVISI_MASUK",
  DISETUJUI: "CEK_SIAP_CETAK",
  FINAL: null,
};

const DAFTAR_STATUS_VERSI = ["DRAF", "MENUNGGU_PERSETUJUAN", "REVISI_DIMINTA", "DISETUJUI"] as const;

/** Berkas yang bisa dipratinjau di HP; berkas kerja asli (misalnya `.ai`) tetap disimpan desainer di luar sistem. */
export const TIPE_BERKAS_DESAIN = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const JUMLAH_BERKAS_PER_VERSI = 10;

const skemaBerkas = z
  .object({
    id: skemaId,
    nama: z.string().min(1).max(200),
    tipe: z.enum(TIPE_BERKAS_DESAIN),
    ukuranByte: z.int().min(1),
    /** Alamat berkas di server; hanya bisa dibuka dengan sesi staf yang berhak. */
    url: z.string().startsWith("/api/v1/"),
    diunggahPada: skemaWaktu,
  })
  .strict();

const skemaRevisi = z
  .object({
    /** Jumlah versi yang diminta direvisi pelanggan. */
    dipakai: z.int().min(0),
    /** Jatah revisi dari penawaran; `null` bila belum diatur (tidak ada batas yang bisa dihitung). */
    jatah: z.int().min(0).nullable(),
    diAtasJatah: z.boolean(),
    /** Revisi di atas jatah yang biaya tambahannya belum disetujui pelanggan (DSN-03). */
    menungguBiayaTambahan: z.boolean(),
  })
  .strict()
  .refine((r) => r.diAtasJatah === (r.jatah !== null && r.dipakai > r.jatah), { error: "Tanda di atas jatah harus sesuai jumlah revisi." })
  .refine((r) => !r.menungguBiayaTambahan || r.diAtasJatah, { error: "Biaya tambahan hanya untuk revisi di atas jatah." });

const skemaPesananDesain = z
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
  pesanan: skemaPesananDesain,
  jalur: z.enum(["CETAK", "PROYEK"]),
  status: skemaStatusDesain,
  /** Nomor versi terakhir; 0 bila belum ada draf. */
  versiTerakhir: z.int().min(0),
  revisi: skemaRevisi,
  tenggat: skemaTanggal.nullable(),
  /** Dihitung server dari tenggat (PSN-05). */
  terlambat: z.boolean(),
  desainer: skemaOrang.nullable(),
  diubahPada: skemaWaktu,
};

export const skemaRingkasDesain = z.object(bidangRingkas).strict();

const KODE_TINDAKAN_DESAIN = ["UNGGAH_DRAF", "KIRIM_KE_PELANGGAN", "MULAI_REVISI", "TANDAI_SIAP_CETAK"] as const;
export type KodeTindakanDesain = (typeof KODE_TINDAKAN_DESAIN)[number];

const skemaTindakan = z
  .object({
    kode: z.enum(KODE_TINDAKAN_DESAIN),
    label: z.string().min(1),
    boleh: z.boolean(),
    alasanTidakBoleh: z.string().min(1).nullable(),
  })
  .strict()
  .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib ada bila dan hanya bila tindakan belum boleh." });

const skemaVersi = z
  .object({
    nomor: z.int().min(1),
    status: z.enum(DAFTAR_STATUS_VERSI),
    catatanDesainer: z.string().min(1).max(500).nullable(),
    berkas: z.array(skemaBerkas).max(JUMLAH_BERKAS_PER_VERSI),
    /** Jumlah berkas yang direncanakan desainer; layar menandai berkas yang belum sampai. */
    jumlahBerkasDirencanakan: z.int().min(1).max(JUMLAH_BERKAS_PER_VERSI),
    dibuatOleh: skemaOrang,
    dibuatPada: skemaWaktu,
    dikirimPada: skemaWaktu.nullable(),
    /** Keputusan pelanggan di tautan status; versi, waktu, IP, dan perangkat disimpan server (DSN-04). */
    keputusan: z.object({ pada: skemaWaktu, catatan: z.string().min(1).max(1000).nullable() }).strict().nullable(),
  })
  .strict()
  .refine((v) => (v.status === "DRAF") === (v.dikirimPada === null), { error: "Waktu kirim ada bila dan hanya bila versi sudah dikirim." })
  .refine((v) => (v.status === "REVISI_DIMINTA" || v.status === "DISETUJUI") === (v.keputusan !== null), {
    error: "Keputusan pelanggan ada bila dan hanya bila versi sudah diputuskan.",
  });

const skemaCekSiapCetak = z
  .object({
    butir: z
      .array(
        z
          .object({ kode: z.string().min(1).max(50), label: z.string().min(1).max(100), keterangan: z.string().min(1).max(200).nullable(), dicentang: z.boolean() })
          .strict(),
      )
      .min(1),
    /** Diisi saat file final ditandai siap cetak. */
    selesai: z.object({ oleh: skemaOrang, pada: skemaWaktu }).strict().nullable(),
  })
  .strict()
  .refine((c) => c.selesai === null || c.butir.every((b) => b.dicentang), { error: "Cek selesai hanya bila semua butir dicentang." })
  .refine((c) => new Set(c.butir.map((b) => b.kode)).size === c.butir.length, { error: "Kode butir cek harus unik." });

/** Versi berurutan dari yang terbaru; status pekerjaan harus sesuai status versi terbarunya. */
function statusSesuaiVersi(status: StatusDesain, terbaru: z.infer<typeof skemaVersi> | undefined): boolean {
  switch (status) {
    case "DIKERJAKAN":
      // Belum ada draf, draf sedang disiapkan, atau revisi sudah mulai dikerjakan.
      return terbaru === undefined || terbaru.status === "DRAF" || terbaru.status === "REVISI_DIMINTA";
    case "MENUNGGU_PERSETUJUAN":
      return terbaru?.status === "MENUNGGU_PERSETUJUAN";
    case "REVISI_DIMINTA":
      return terbaru?.status === "REVISI_DIMINTA";
    case "DISETUJUI":
    case "FINAL":
      return terbaru?.status === "DISETUJUI";
  }
}

export const skemaDetailDesain = z
  .object({
    ...bidangRingkas,
    /** Penanda penguncian optimis; naik setiap kali pekerjaan desain berubah. */
    versiData: z.int().min(1),
    brief: z
      .object({
        item: z
          .array(z.object({ id: skemaId, nama: z.string().min(1), spesifikasi: z.string().min(1).nullable(), jumlah: z.string().min(1) }).strict())
          .min(1),
        catatan: z.string().min(1).max(2000).nullable(),
      })
      .strict(),
    /** File asli dari pelanggan lewat tautan unggah (DSN-01; TASK-050). */
    fileAsli: z.array(skemaBerkas),
    versi: z.array(skemaVersi),
    /** `null` untuk Jalur Proyek, dan untuk Jalur Cetak sebelum desain disetujui. */
    cekSiapCetak: skemaCekSiapCetak.nullable(),
    /** Versi yang disetujui pelanggan menjadi file final pesanan (DSN-04). */
    fileFinal: z.object({ versi: z.int().min(1), berkas: z.array(skemaBerkas).min(1) }).strict().nullable(),
    tindakan: z.array(skemaTindakan),
  })
  .strict()
  .refine((d) => d.versi.every((v, i) => v.nomor === d.versi.length - i), { error: "Versi harus berurutan dari yang terbaru dan bernomor 1 sampai n." })
  .refine((d) => d.versiTerakhir === d.versi.length, { error: "Versi terakhir harus nomor versi terbaru." })
  .refine((d) => statusSesuaiVersi(d.status, d.versi[0]), { error: "Status pekerjaan desain tidak sesuai status versi terbarunya." })
  .refine((d) => d.versi.slice(1).every((v) => v.status === "REVISI_DIMINTA"), { error: "Versi lama selalu versi yang diminta direvisi." })
  .refine((d) => d.revisi.dipakai === d.versi.filter((v) => v.status === "REVISI_DIMINTA").length, { error: "Jumlah revisi harus sama dengan versi yang diminta direvisi." })
  .refine((d) => d.status === "DISETUJUI" ? d.jalur === "CETAK" : true, { error: "Hanya Jalur Cetak yang melewati cek siap cetak." })
  .refine((d) => (d.cekSiapCetak !== null) === (d.jalur === "CETAK" && (d.status === "DISETUJUI" || d.status === "FINAL")), {
    error: "Cek siap cetak ada bila dan hanya bila desain Jalur Cetak sudah disetujui.",
  })
  .refine((d) => d.cekSiapCetak === null || (d.cekSiapCetak.selesai !== null) === (d.status === "FINAL"), { error: "Cek selesai bila dan hanya bila desain final." })
  .refine((d) => (d.fileFinal !== null) === (d.status === "FINAL"), { error: "File final ada bila dan hanya bila desain final." })
  .refine((d) => d.fileFinal === null || d.fileFinal.versi === d.versiTerakhir, { error: "File final adalah versi terakhir yang disetujui." })
  .refine(
    (d) =>
      d.tindakan.every((t) => {
        switch (t.kode) {
          case "UNGGAH_DRAF":
          case "KIRIM_KE_PELANGGAN":
            return d.status === "DIKERJAKAN";
          case "MULAI_REVISI":
            return d.status === "REVISI_DIMINTA";
          case "TANDAI_SIAP_CETAK":
            return d.status === "DISETUJUI";
        }
      }),
    { error: "Tindakan harus sesuai status pekerjaan desain." },
  )
  .refine((d) => d.tindakan.every((t) => t.kode !== "MULAI_REVISI" || t.boleh !== d.revisi.menungguBiayaTambahan), {
    error: "Revisi di atas jatah tidak boleh dimulai sebelum biaya tambahan disetujui.",
  });

export const skemaResponsDesain = z.object({ desain: skemaDetailDesain }).strict();

export const skemaKueriAntreanDesain = z
  .object({
    /** Tanpa tab: `DIKERJAKAN`. */
    tab: z.enum(DAFTAR_TAB_ANTREAN_DESAIN).optional(),
    /** `SAYA`: hanya pekerjaan dengan desainer pelaku. */
    desainer: z.literal("SAYA").optional(),
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsAntreanDesain = z
  .object({
    tab: z.enum(DAFTAR_TAB_ANTREAN_DESAIN),
    /** Urut tenggat terdekat lebih dulu; tanpa tenggat paling bawah. */
    pekerjaan: z.array(skemaRingkasDesain),
    kursorBerikutnya: z.string().min(1).nullable(),
    /** Jumlah per tab untuk lencana; dihitung dari seluruh hasil, bukan hanya halaman ini. */
    jumlahPerTab: z.object(Object.fromEntries(DAFTAR_TAB_ANTREAN_DESAIN.map((t) => [t, z.int().min(0)])) as Record<TabAntreanDesain, z.ZodInt>).strict(),
  })
  .strict()
  .refine((a) => a.pekerjaan.every((p) => TAB_UNTUK_STATUS[p.status] === a.tab), { error: "Isi antrean harus sesuai tab." })
  .refine((a) => a.pekerjaan.length <= a.jumlahPerTab[a.tab], { error: "Jumlah tab harus mencakup semua baris halaman." });

export const skemaPermintaanVersiDesain = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    catatan: z.string().trim().min(1).max(500, "Catatan paling banyak 500 huruf.").nullable(),
    jumlahBerkasDirencanakan: z
      .int()
      .min(1, "Lampirkan minimal satu berkas draf.")
      .max(JUMLAH_BERKAS_PER_VERSI, `Paling banyak ${String(JUMLAH_BERKAS_PER_VERSI)} berkas per versi.`),
  })
  .strict();

export const skemaPermintaanTindakanDesain = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    /** Unggah draf dan tandai siap cetak memakai endpoint sendiri. */
    kode: z.enum(["KIRIM_KE_PELANGGAN", "MULAI_REVISI"]),
  })
  .strict();

export const skemaPermintaanSiapCetak = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    /** Kode butir yang dicentang; server menolak bila ada butir yang belum dicentang. */
    butirDicentang: z.array(z.string().min(1).max(50)).min(1).max(20),
  })
  .strict()
  .refine((p) => new Set(p.butirDicentang).size === p.butirDicentang.length, { error: "Butir cek tidak boleh berulang." });

/** Tautan desain pesanan untuk dikirim ke pelanggan lewat WhatsApp (TASK-051). */
export const skemaResponsTautanDesain = z
  .object({
    tautanDesain: z
      .object({
        /** `null` bila salinan kode tidak bisa dibuka (kunci tautan tidak diatur); buat tautan baru untuk menyalin lagi. */
        url: z.url().nullable(),
        dibuatPada: skemaWaktu,
      })
      .strict()
      .nullable(),
  })
  .strict();

export type RingkasDesain = z.infer<typeof skemaRingkasDesain>;
export type DetailDesain = z.infer<typeof skemaDetailDesain>;
export type ResponsAntreanDesain = z.infer<typeof skemaResponsAntreanDesain>;
export type KueriAntreanDesain = z.infer<typeof skemaKueriAntreanDesain>;
export type PermintaanVersiDesain = z.infer<typeof skemaPermintaanVersiDesain>;
export type PermintaanTindakanDesain = z.infer<typeof skemaPermintaanTindakanDesain>;
export type PermintaanSiapCetak = z.infer<typeof skemaPermintaanSiapCetak>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak };

/** GET /api/v1/desain — antrean desain per tab (Bima: pagi hari antrean urut tenggat, workflow-tim bagian 7). */
export const endpointAntreanDesain = {
  id: "antreanDesain",
  metode: "GET",
  jalur: "/api/v1/desain",
  ringkasan: "Antrean pekerjaan desain per tab",
  kueri: skemaKueriAntreanDesain,
  respons: { status: 200, deskripsi: "Pekerjaan desain di tab yang diminta, urut tenggat terdekat", skema: skemaResponsAntreanDesain },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "antrean-permintaan.json", data: contohAntreanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "antrean-berhasil.json", data: contohAntreanBerhasil },
    { nama: "revisi", jenis: "berhasil", berkas: "antrean-revisi.json", data: contohAntreanRevisi },
    { nama: "kosong", jenis: "berhasil", berkas: "antrean-kosong.json", data: contohAntreanKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAntreanDesain>;

/** GET /api/v1/desain/{id} — rincian pekerjaan desain: brief, file asli, versi, jatah revisi, cek siap cetak. */
export const endpointDetailDesain = {
  id: "detailDesain",
  metode: "GET",
  jalur: "/api/v1/desain/{id}",
  ringkasan: "Rincian pekerjaan desain",
  respons: { status: 200, deskripsi: "Rincian pekerjaan desain dan tindakan untuk peran pelaku", skema: skemaResponsDesain },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "baru", jenis: "berhasil", berkas: "detail-baru.json", data: contohDetailBaru },
    { nama: "menunggu", jenis: "berhasil", berkas: "detail-menunggu.json", data: contohDetailMenunggu },
    { nama: "melebihi-jatah", jenis: "berhasil", berkas: "detail-melebihi-jatah.json", data: contohDetailMelebihiJatah },
    { nama: "siap-cetak", jenis: "berhasil", berkas: "detail-siap-cetak.json", data: contohDetailSiapCetak },
    { nama: "final", jenis: "berhasil", berkas: "detail-final.json", data: contohDetailFinal },
    { nama: "lihat-saja", jenis: "berhasil", berkas: "detail-lihat-saja.json", data: contohDetailLihatSaja },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDesain>;

/** POST /api/v1/desain/{id}/versi — buat versi draf baru; berkasnya menyusul lewat endpoint unggah. */
export const endpointBuatVersiDesain = {
  id: "buatVersiDesain",
  metode: "POST",
  jalur: "/api/v1/desain/{id}/versi",
  ringkasan: "Buat versi draf desain",
  permintaan: skemaPermintaanVersiDesain,
  respons: { status: 201, deskripsi: "Pekerjaan desain dengan versi draf baru", skema: skemaResponsDesain },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "DESAIN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "versi-permintaan.json", data: contohVersiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "versi-berhasil.json", data: contohVersiBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDesain>;

/** POST /api/v1/desain/{id}/versi/{nomor}/berkas — unggah satu berkas draf; berkas sama (hash sama) tidak berlipat. */
export const endpointUnggahBerkasDesain = {
  id: "unggahBerkasDesain",
  metode: "POST",
  jalur: "/api/v1/desain/{id}/versi/{nomor}/berkas",
  ringkasan: "Unggah berkas draf desain",
  permintaanBerkas: {
    tipe: TIPE_BERKAS_DESAIN,
    keterangan: "Satu berkas draf (gambar atau PDF), isi permintaan berupa berkas biner. Nama berkas di kepala `X-Nama-Berkas`.",
  },
  respons: { status: 200, deskripsi: "Pekerjaan desain dengan berkas baru", skema: skemaResponsDesain },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_TIDAK_SAH", "BERKAS_TIDAK_DIDUKUNG", "BERKAS_TERLALU_BESAR"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "unggah-berhasil.json", data: contohUnggahBerhasil },
    { nama: "terlalu-besar", jenis: "galat", berkas: "unggah-terlalu-besar.json", data: contohUnggahTerlaluBesar },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDesain>;

/** POST /api/v1/desain/{id}/tindakan — kirim versi draf ke pelanggan, atau mulai mengerjakan revisi. */
export const endpointTindakanDesain = {
  id: "tindakanDesain",
  metode: "POST",
  jalur: "/api/v1/desain/{id}/tindakan",
  ringkasan: "Jalankan tindakan pekerjaan desain",
  permintaan: skemaPermintaanTindakanDesain,
  respons: { status: 200, deskripsi: "Pekerjaan desain sesudah tindakan", skema: skemaResponsDesain },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "DESAIN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH", "REVISI_MELEBIHI_JATAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tindakan-permintaan.json", data: contohTindakanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tindakan-berhasil.json", data: contohTindakanBerhasil },
    { nama: "melebihi-jatah", jenis: "galat", berkas: "tindakan-melebihi-jatah.json", data: contohTindakanMelebihiJatah },
    { nama: "sudah-diubah", jenis: "galat", berkas: "tindakan-sudah-diubah.json", data: contohTindakanSudahDiubah },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDesain>;

/** PUT /api/v1/desain/{id}/siap-cetak — semua butir cek dicentang; file final masuk antrean cetak (DSN-05). */
export const endpointSiapCetakDesain = {
  id: "siapCetakDesain",
  metode: "PUT",
  jalur: "/api/v1/desain/{id}/siap-cetak",
  ringkasan: "Tandai file final siap cetak",
  permintaan: skemaPermintaanSiapCetak,
  respons: { status: 200, deskripsi: "Pekerjaan desain final", skema: skemaResponsDesain },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "DESAIN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH", "CEK_SIAP_CETAK_BELUM_LENGKAP"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "siap-cetak-permintaan.json", data: contohSiapCetakPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "siap-cetak-berhasil.json", data: contohSiapCetakBerhasil },
    { nama: "belum-lengkap", jenis: "galat", berkas: "siap-cetak-belum-lengkap.json", data: contohSiapCetakBelumLengkap },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDesain>;

/** GET /api/v1/desain/{id}/tautan — tautan desain aktif pesanan ini (DSN LIHAT). */
export const endpointTautanDesain = {
  id: "tautanDesain",
  metode: "GET",
  jalur: "/api/v1/desain/{id}/tautan",
  ringkasan: "Tautan desain aktif untuk pelanggan",
  respons: { status: 200, deskripsi: "Tautan aktif, atau `null` bila belum dibuat", skema: skemaResponsTautanDesain },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "aktif", jenis: "berhasil", berkas: "tautan-aktif.json", data: contohTautanAktif },
    { nama: "belum-ada", jenis: "berhasil", berkas: "tautan-belum-ada.json", data: contohTautanBelumAda },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTautanDesain>;

/** POST /api/v1/desain/{id}/tautan — buat tautan desain baru dan cabut tautan lama pesanan ini (DSN KELOLA). */
export const endpointBuatTautanDesain = {
  id: "buatTautanDesain",
  metode: "POST",
  jalur: "/api/v1/desain/{id}/tautan",
  ringkasan: "Buat tautan desain baru untuk pelanggan",
  respons: { status: 201, deskripsi: "Tautan baru; tautan lama tidak berlaku lagi", skema: skemaResponsTautanDesain },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TRANSISI_TIDAK_SAH"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "tautan-baru.json", data: contohTautanBaru }],
} as const satisfies KontrakEndpoint<typeof skemaResponsTautanDesain>;

export const kontrakDesain: KontrakModul = {
  modul: "desain",
  endpoint: [
    endpointAntreanDesain,
    endpointDetailDesain,
    endpointBuatVersiDesain,
    endpointUnggahBerkasDesain,
    endpointTindakanDesain,
    endpointSiapCetakDesain,
    endpointTautanDesain,
    endpointBuatTautanDesain,
  ],
};
