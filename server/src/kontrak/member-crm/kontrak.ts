import { z } from "zod";
import { skemaPeran, skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import {
  skemaAturanProgram,
  skemaNomorWhatsApp,
  skemaPersetujuanKomunikasi,
  skemaStatusBayar,
  skemaSumberPersetujuan,
  skemaTier,
} from "@/kontrak/toko/kontrak";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohDetailBerhasil from "./contoh/detail-pelanggan-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-pelanggan-tidak-ditemukan.json";
import contohFunnelBerhasil from "./contoh/funnel-berhasil.json";
import contohFunnelPermintaan from "./contoh/funnel-permintaan.json";
import contohKampanyeBerhasil from "./contoh/kampanye-berhasil.json";
import contohBuatKampanyeBerhasil from "./contoh/buat-kampanye-berhasil.json";
import contohBuatKampanyePermintaan from "./contoh/buat-kampanye-permintaan.json";
import contohPelangganBerhasil from "./contoh/pelanggan-berhasil.json";
import contohPersetujuanBerhasil from "./contoh/persetujuan-berhasil.json";
import contohProgramBelumDiatur from "./contoh/program-belum-diatur.json";
import contohSaranBerhasil from "./contoh/saran-berhasil.json";
import contohSaranPermintaan from "./contoh/saran-permintaan.json";
import contohSegmenBerhasil from "./contoh/segmen-berhasil.json";
import contohSetujuiBerhasil from "./contoh/setujui-kampanye-berhasil.json";
import contohSetujuiPermintaan from "./contoh/setujui-kampanye-permintaan.json";
import contohSetujuiTanpaPenerima from "./contoh/setujui-kampanye-tanpa-penerima.json";
import contohSimpanProgramBerhasil from "./contoh/simpan-program-berhasil.json";
import contohSimpanProgramBelumLengkap from "./contoh/simpan-program-belum-lengkap.json";
import contohSimpanProgramPermintaan from "./contoh/simpan-program-permintaan.json";

/**
 * Kontrak panel member dan CRM (TASK-133; `docs/toko-online.md` bagian 5). Dipakai web manajemen dengan
 * data contoh lebih dulu, lalu dipenuhi server di TASK-136 sampai TASK-138.
 *
 * Aturan yang dikunci kontrak ini:
 * - Panel dibuka Owner dan Manager (keputusan T9). Aturan program (angka bisnis) hanya disimpan Owner.
 * - Program member tidak bisa aktif sebelum semua kolom wajib wizard terisi dan tanggal berlaku ada.
 * - Segmen memakai dasar yang tertulis dan bisa diperiksa; tidak ada skor tersembunyi.
 * - Penerima kampanye hanya pelanggan yang menyetujui promosi di kanal itu.
 * - Kampanye berhenti di draf atau disetujui: kanal resmi belum dikonfigurasi (T7), jadi tidak ada pengiriman.
 *   Draf saran AI wajib disetujui manusia (Owner).
 * - Funnel memisahkan angka terukur dari peristiwa server, estimasi, dan tahap yang belum diukur.
 */

const skemaRupiah = z.int().min(0);
const skemaKunciIdempotensi = z.uuid();
const skemaTanggal = z.iso.date();

export const skemaStafCrm = z.object({ id: z.string().min(1), nama: z.string().min(1), peran: skemaPeran }).strict();
export const skemaKanalPromosi = z.enum(["WHATSAPP", "EMAIL"]);
export const skemaKodeSegmen = z.enum([
  "BELUM_BELANJA",
  "SEKALI_BELANJA",
  "BERULANG",
  "PENAWARAN_TERBUKA",
  "PENAWARAN_DITOLAK",
  "SETUJU_PROMOSI",
]);

// ---------------------------------------------------------------------------------------------
// Program member dan wizard aturan
// ---------------------------------------------------------------------------------------------

/** Kolom aturan yang wajib terisi sebelum program boleh aktif. Tier dan kategori dikecualikan boleh kosong. */
export const KOLOM_WAJIB_PROGRAM = [
  "setiapBelanjaRp",
  "poinPerKelipatan",
  "nilaiTukarPoinRp",
  "minimumTransaksiRp",
  "plafonPemakaianBp",
  "masaBerlakuPoinBulan",
  "syaratTerbit",
  "bolehGabungVoucher",
] as const;

type AturanProgram = z.infer<typeof skemaAturanProgram>;

export function programLengkap(aturan: AturanProgram, berlakuMulai: string | null): boolean {
  return berlakuMulai !== null && KOLOM_WAJIB_PROGRAM.every((k) => aturan[k] !== null);
}

export const skemaProgramStaf = z
  .object({
    aktif: z.boolean(),
    demo: z.boolean(),
    aturan: skemaAturanProgram,
    tier: z.array(skemaTier),
    /** Tanggal aturan mulai berlaku (WIB); aturan lama tetap dipakai untuk transaksi sebelumnya. */
    berlakuMulai: skemaTanggal.nullable(),
    diubah: z.object({ oleh: skemaStafCrm, pada: skemaWaktu }).strict().nullable(),
  })
  .strict()
  .refine((p) => !p.aktif || programLengkap(p.aturan, p.berlakuMulai), {
    error: "Program hanya aktif bila semua kolom wajib dan tanggal berlaku terisi.",
  });

export const skemaPermintaanSimpanProgram = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    aturan: skemaAturanProgram,
    tier: z.array(skemaTier).max(10),
    berlakuMulai: skemaTanggal.nullable(),
    aktifkan: z.boolean(),
  })
  .strict()
  .refine((p) => !p.aktifkan || programLengkap(p.aturan, p.berlakuMulai), {
    error: "Lengkapi semua kolom wajib dan tanggal berlaku sebelum mengaktifkan program.",
    path: ["aktifkan"],
  })
  .refine((p) => new Set(p.tier.map((t) => t.kode)).size === p.tier.length, {
    error: "Kode tier tidak boleh kembar.",
    path: ["tier"],
  });

// ---------------------------------------------------------------------------------------------
// Pelanggan, segmen, dan persetujuan
// ---------------------------------------------------------------------------------------------

export const skemaPelangganCrm = z
  .object({
    id: z.string().min(1),
    demo: z.boolean(),
    nama: z.string().min(1).max(100),
    whatsapp: skemaNomorWhatsApp,
    email: z.email().nullable(),
    anggotaSejak: skemaWaktu,
    jumlahPesananSelesai: z.int().min(0),
    totalBelanjaRp: skemaRupiah,
    belanjaTerakhir: skemaWaktu.nullable(),
    penawaranTerbuka: z.int().min(0),
    penawaranDitolak: z.int().min(0),
    persetujuan: skemaPersetujuanKomunikasi,
    tier: z.string().min(1).nullable(),
    saldoPoin: z.int().min(0),
  })
  .strict()
  .refine((p) => (p.jumlahPesananSelesai === 0) === (p.belanjaTerakhir === null), {
    error: "Belanja terakhir ada hanya bila ada pesanan selesai.",
  })
  .refine((p) => p.jumlahPesananSelesai > 0 || p.totalBelanjaRp === 0, {
    error: "Total belanja nol bila belum ada pesanan selesai.",
  })
  .refine((p) => p.email !== null || !p.persetujuan.promosiEmail.aktif, {
    error: "Promosi email tidak bisa aktif tanpa alamat email.",
  });

export const skemaEntriPersetujuan = z
  .object({
    idPelanggan: z.string().min(1),
    nama: z.string().min(1),
    waktu: skemaWaktu,
    kanal: skemaKanalPromosi,
    aktif: z.boolean(),
    sumber: skemaSumberPersetujuan,
    /** Teks persetujuan persis seperti yang ditampilkan ke pelanggan saat itu. */
    teksDitampilkan: z.string().min(1).max(500),
  })
  .strict();

export const skemaSegmen = z
  .object({
    kode: skemaKodeSegmen,
    nama: z.string().min(1),
    /** Dasar keanggotaan yang bisa diperiksa staf. */
    dasar: z.string().min(1),
    jumlahAnggota: z.int().min(0),
    bolehWhatsapp: z.int().min(0),
    bolehEmail: z.int().min(0),
  })
  .strict()
  .refine((s) => s.bolehWhatsapp <= s.jumlahAnggota && s.bolehEmail <= s.jumlahAnggota, {
    error: "Jumlah yang boleh dihubungi tidak melebihi anggota segmen.",
  });

const skemaDetailPelangganCrm = z
  .object({
    pelanggan: skemaPelangganCrm,
    segmen: z.array(skemaKodeSegmen),
    riwayatPersetujuan: z.array(skemaEntriPersetujuan),
    pesanan: z.array(
      z
        .object({
          nomor: z.string().min(1),
          dibuatPada: skemaWaktu,
          status: z.enum(DAFTAR_STATUS_PESANAN),
          statusBayar: skemaStatusBayar,
          totalRp: skemaRupiah,
        })
        .strict(),
    ),
  })
  .strict();

const skemaPusatPersetujuan = z
  .object({
    jumlahPelanggan: z.int().min(0),
    promosiWhatsapp: z.int().min(0),
    promosiEmail: z.int().min(0),
    riwayat: z.array(skemaEntriPersetujuan),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Kampanye
// ---------------------------------------------------------------------------------------------

export const skemaKampanye = z
  .object({
    id: z.string().min(1),
    demo: z.boolean(),
    judul: z.string().trim().min(3).max(100),
    kanal: skemaKanalPromosi,
    segmen: skemaKodeSegmen,
    isi: z.string().trim().min(10).max(1000),
    sumber: z.enum(["MANUSIA", "SARAN_AI"]),
    status: z.enum(["DRAF", "DISETUJUI"]),
    disusun: z.object({ oleh: skemaStafCrm, pada: skemaWaktu }).strict(),
    disetujui: z.object({ oleh: skemaStafCrm, pada: skemaWaktu }).strict().nullable(),
    /** Pelanggan segmen yang menyetujui promosi di kanal ini, dihitung saat dibaca. */
    perkiraanPenerima: z.int().min(0),
  })
  .strict()
  .refine((k) => (k.status === "DISETUJUI") === (k.disetujui !== null), {
    error: "Data persetujuan hanya dan wajib ada untuk kampanye yang disetujui.",
  });

export const skemaPermintaanBuatKampanye = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    judul: z.string().trim().min(3, "Judul minimal 3 huruf.").max(100),
    kanal: skemaKanalPromosi,
    segmen: skemaKodeSegmen,
    isi: z.string().trim().min(10, "Isi pesan minimal 10 huruf.").max(1000),
    sumber: z.enum(["MANUSIA", "SARAN_AI"]),
  })
  .strict();

export const skemaPermintaanSetujuiKampanye = z.object({ kunciIdempotensi: skemaKunciIdempotensi }).strict();

export const skemaPermintaanSaran = z
  .object({ segmen: skemaKodeSegmen, kanal: skemaKanalPromosi })
  .strict();

const skemaSaranKampanye = z
  .object({
    judul: z.string().min(1),
    isi: z.string().min(1),
    sumber: z.literal("SARAN_AI"),
    /** Pengingat yang selalu tampil: saran wajib ditinjau dan tidak boleh memuat harga atau diskon karangan. */
    peringatan: z.string().min(1),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Funnel
// ---------------------------------------------------------------------------------------------

export const skemaTahapFunnel = z
  .object({
    kode: z.string().regex(/^[A-Z_]+$/),
    label: z.string().min(1),
    jenis: z.enum(["TERUKUR", "ESTIMASI", "BELUM_DIUKUR"]),
    nilai: z.int().min(0).nullable(),
    /** Asal angka: peristiwa server, sumber estimasi, atau alasan belum diukur. */
    sumber: z.string().min(1),
  })
  .strict()
  .refine((t) => (t.jenis === "BELUM_DIUKUR") === (t.nilai === null), {
    error: "Nilai kosong hanya untuk tahap yang belum diukur.",
  });

export const skemaFunnel = z
  .object({ periode: z.string().regex(/^\d{4}-\d{2}$/), demo: z.boolean(), tahap: z.array(skemaTahapFunnel).min(1) })
  .strict();

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const DASAR = "/api/v1/staf/member";
const galatAkses = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;

export const endpointProgramMember = {
  id: "programMemberStaf",
  metode: "GET",
  jalur: `${DASAR}/program`,
  ringkasan: "Aturan program member, tier, dan status aktif",
  respons: { status: 200, deskripsi: "Program member", skema: z.object({ program: skemaProgramStaf }).strict() },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "belum-diatur", jenis: "berhasil", berkas: "program-belum-diatur.json", data: contohProgramBelumDiatur },
    galatAkses,
  ],
} as const satisfies KontrakEndpoint;

export const endpointSimpanProgram = {
  id: "simpanProgramMember",
  metode: "PUT",
  jalur: `${DASAR}/program`,
  ringkasan: "Simpan aturan program dari wizard; hanya Owner, dan aktif hanya bila lengkap",
  permintaan: skemaPermintaanSimpanProgram,
  respons: { status: 200, deskripsi: "Program tersimpan", skema: z.object({ program: skemaProgramStaf }).strict() },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "simpan-program-permintaan.json", data: contohSimpanProgramPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "simpan-program-berhasil.json", data: contohSimpanProgramBerhasil },
    { nama: "belum-lengkap", jenis: "galat", berkas: "simpan-program-belum-lengkap.json", data: contohSimpanProgramBelumLengkap },
  ],
} as const satisfies KontrakEndpoint;

export const endpointDaftarPelangganCrm = {
  id: "daftarPelangganCrm",
  metode: "GET",
  jalur: `${DASAR}/pelanggan`,
  ringkasan: "Pelanggan toko dengan ringkasan belanja dan persetujuan promosi",
  respons: {
    status: 200,
    deskripsi: "Daftar pelanggan",
    skema: z.object({ pelanggan: z.array(skemaPelangganCrm) }).strict(),
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "pelanggan-berhasil.json", data: contohPelangganBerhasil }],
} as const satisfies KontrakEndpoint;

export const endpointDetailPelangganCrm = {
  id: "detailPelangganCrm",
  metode: "GET",
  jalur: `${DASAR}/pelanggan/{id}`,
  ringkasan: "Profil pelanggan terpadu: segmen, riwayat persetujuan, dan pesanan",
  respons: { status: 200, deskripsi: "Profil pelanggan", skema: skemaDetailPelangganCrm },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-pelanggan-berhasil.json", data: contohDetailBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-pelanggan-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint;

export const endpointSegmen = {
  id: "segmenPelanggan",
  metode: "GET",
  jalur: `${DASAR}/segmen`,
  ringkasan: "Segmen pelanggan dengan dasar keanggotaan dan jumlah yang boleh dihubungi",
  respons: { status: 200, deskripsi: "Daftar segmen", skema: z.object({ segmen: z.array(skemaSegmen) }).strict() },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "segmen-berhasil.json", data: contohSegmenBerhasil }],
} as const satisfies KontrakEndpoint;

export const endpointPusatPersetujuan = {
  id: "pusatPersetujuanKomunikasi",
  metode: "GET",
  jalur: `${DASAR}/persetujuan`,
  ringkasan: "Ringkasan dan riwayat persetujuan promosi seluruh pelanggan",
  respons: { status: 200, deskripsi: "Pusat persetujuan", skema: z.object({ persetujuan: skemaPusatPersetujuan }).strict() },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "persetujuan-berhasil.json", data: contohPersetujuanBerhasil }],
} as const satisfies KontrakEndpoint;

export const endpointDaftarKampanye = {
  id: "daftarKampanye",
  metode: "GET",
  jalur: `${DASAR}/kampanye`,
  ringkasan: "Draf dan kampanye yang disetujui",
  respons: { status: 200, deskripsi: "Daftar kampanye", skema: z.object({ kampanye: z.array(skemaKampanye) }).strict() },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "kampanye-berhasil.json", data: contohKampanyeBerhasil }],
} as const satisfies KontrakEndpoint;

export const endpointBuatKampanye = {
  id: "buatDrafKampanye",
  metode: "POST",
  jalur: `${DASAR}/kampanye`,
  ringkasan: "Simpan draf kampanye (Owner atau Manager)",
  permintaan: skemaPermintaanBuatKampanye,
  respons: { status: 201, deskripsi: "Draf tersimpan", skema: z.object({ kampanye: skemaKampanye }).strict() },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-kampanye-permintaan.json", data: contohBuatKampanyePermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-kampanye-berhasil.json", data: contohBuatKampanyeBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointSetujuiKampanye = {
  id: "setujuiKampanye",
  metode: "POST",
  jalur: `${DASAR}/kampanye/{id}/setujui`,
  ringkasan: "Owner menyetujui draf; tetap tidak terkirim sampai kanal resmi dikonfigurasi (T7)",
  permintaan: skemaPermintaanSetujuiKampanye,
  respons: { status: 200, deskripsi: "Kampanye disetujui", skema: z.object({ kampanye: skemaKampanye }).strict() },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PERSETUJUAN_SUDAH_DIPUTUSKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "setujui-kampanye-permintaan.json", data: contohSetujuiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "setujui-kampanye-berhasil.json", data: contohSetujuiBerhasil },
    { nama: "tanpa-penerima", jenis: "galat", berkas: "setujui-kampanye-tanpa-penerima.json", data: contohSetujuiTanpaPenerima },
  ],
} as const satisfies KontrakEndpoint;

export const endpointSaranKampanye = {
  id: "saranKampanye",
  metode: "POST",
  jalur: `${DASAR}/kampanye/saran`,
  ringkasan: "Saran isi kampanye untuk ditinjau manusia; tidak menyimpan dan tidak mengirim",
  permintaan: skemaPermintaanSaran,
  respons: { status: 200, deskripsi: "Saran draf", skema: z.object({ saran: skemaSaranKampanye }).strict() },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "saran-permintaan.json", data: contohSaranPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "saran-berhasil.json", data: contohSaranBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointFunnel = {
  id: "funnelTokoOnline",
  metode: "GET",
  jalur: `${DASAR}/funnel`,
  ringkasan: "Funnel toko online per bulan: terukur, estimasi, dan belum diukur dipisah",
  kueri: z.object({ periode: z.string().regex(/^\d{4}-\d{2}$/) }).strict(),
  respons: { status: 200, deskripsi: "Funnel satu periode", skema: z.object({ funnel: skemaFunnel }).strict() },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "funnel-permintaan.json", data: contohFunnelPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "funnel-berhasil.json", data: contohFunnelBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const kontrakMemberCrm: KontrakModul = {
  modul: "member-crm",
  endpoint: [
    endpointProgramMember,
    endpointSimpanProgram,
    endpointDaftarPelangganCrm,
    endpointDetailPelangganCrm,
    endpointSegmen,
    endpointPusatPersetujuan,
    endpointDaftarKampanye,
    endpointBuatKampanye,
    endpointSetujuiKampanye,
    endpointSaranKampanye,
    endpointFunnel,
  ],
};

export type StafCrm = z.infer<typeof skemaStafCrm>;
export type KanalPromosi = z.infer<typeof skemaKanalPromosi>;
export type KodeSegmen = z.infer<typeof skemaKodeSegmen>;
export type ProgramStaf = z.infer<typeof skemaProgramStaf>;
export type PermintaanSimpanProgram = z.infer<typeof skemaPermintaanSimpanProgram>;
export type PelangganCrm = z.infer<typeof skemaPelangganCrm>;
export type DetailPelangganCrm = z.infer<typeof skemaDetailPelangganCrm>;
export type EntriPersetujuan = z.infer<typeof skemaEntriPersetujuan>;
export type Segmen = z.infer<typeof skemaSegmen>;
export type PusatPersetujuan = z.infer<typeof skemaPusatPersetujuan>;
export type Kampanye = z.infer<typeof skemaKampanye>;
export type PermintaanBuatKampanye = z.infer<typeof skemaPermintaanBuatKampanye>;
export type PermintaanSaran = z.infer<typeof skemaPermintaanSaran>;
export type SaranKampanye = z.infer<typeof skemaSaranKampanye>;
export type Funnel = z.infer<typeof skemaFunnel>;
export type TahapFunnel = z.infer<typeof skemaTahapFunnel>;
