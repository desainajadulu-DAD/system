import type { SumberData } from "@/contoh/jenis";

/**
 * Modul web manajemen dan isi bilah samping per peran (TASK-008).
 * Sumber: PRD bagian 2 (peran) dan bagian 4 (kode modul), `docs/workflow-tim.md` bagian 2.
 * Ini hanya menentukan menu yang tampil; pemeriksaan hak akses di server dibuat di TASK-010 dan TASK-011.
 */

export const PERAN_INTERNAL = [
  "OWNER",
  "MANAGER",
  "ADMIN",
  "DESAINER",
  "PERIKLANAN",
  "KEPALA_PRODUKSI",
  "PRODUKSI",
] as const;

export type PeranInternal = (typeof PERAN_INTERNAL)[number];

export const LABEL_PERAN: Record<PeranInternal, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  ADMIN: "Admin",
  DESAINER: "Desainer",
  PERIKLANAN: "Periklanan",
  KEPALA_PRODUKSI: "Kepala produksi",
  PRODUKSI: "Produksi",
};

export type KelompokMenu = "Utama" | "Operasional" | "Keuangan" | "Tim" | "Lainnya";

export interface Modul {
  /** Sama dengan potongan URL: `/pesanan`, `/serah-terima`, dan seterusnya. */
  kode: KodeModul;
  label: string;
  /** Kode modul PRD bagian 4. */
  kodePrd: string;
  kelompok: KelompokMenu;
  keterangan: string;
}

export type KodeModul =
  | "beranda"
  | "asisten"
  | "pesanan"
  | "toko-online"
  | "member-crm"
  | "pelanggan"
  | "penawaran"
  | "desain"
  | "produksi"
  | "qc"
  | "serah-terima"
  | "pembayaran"
  | "kasir"
  | "pengeluaran"
  | "stok"
  | "katalog"
  | "absensi"
  | "penggajian"
  | "pengguna"
  | "persetujuan"
  | "laporan"
  | "kanal"
  | "pengaturan";

/** Urutan di sini adalah urutan di bilah samping. */
export const DAFTAR_MODUL: readonly Modul[] = [
  { kode: "beranda", label: "Beranda", kodePrd: "LAP", kelompok: "Utama", keterangan: "Ringkasan hari ini" },
  // Asisten AI (OpenUI, keputusan N22): hanya Owner sampai hak akses peran lain diputuskan Owner.
  { kode: "asisten", label: "Asisten AI", kodePrd: "AST", kelompok: "Utama", keterangan: "Tanya-jawab, dasbor kasir, dan demo dengan data contoh" },
  { kode: "pesanan", label: "Pesanan", kodePrd: "PSN", kelompok: "Operasional", keterangan: "Pesanan dua jalur" },
  // Toko online (TASK-132): pesanan dari toko, verifikasi pembayaran, kasus, rekonsiliasi.
  { kode: "toko-online", label: "Toko online", kodePrd: "TOK", kelompok: "Operasional", keterangan: "Pesanan online dan verifikasi pembayaran" },
  { kode: "member-crm", label: "Member dan CRM", kodePrd: "MBR", kelompok: "Operasional", keterangan: "Program member, segmen, persetujuan promosi, kampanye" },
  { kode: "pelanggan", label: "Pelanggan", kodePrd: "PLG", kelompok: "Operasional", keterangan: "Data dan riwayat pelanggan" },
  { kode: "penawaran", label: "Penawaran", kodePrd: "PNW", kelompok: "Operasional", keterangan: "Penawaran dan versinya" },
  { kode: "desain", label: "Antrean desain", kodePrd: "DSN", kelompok: "Operasional", keterangan: "Desain, revisi, file final" },
  { kode: "produksi", label: "Produksi dan SPK", kodePrd: "SPK", kelompok: "Operasional", keterangan: "Surat perintah kerja" },
  { kode: "qc", label: "QC", kodePrd: "QC", kelompok: "Operasional", keterangan: "Pemeriksaan mutu" },
  { kode: "serah-terima", label: "Serah terima", kodePrd: "SRT", kelompok: "Operasional", keterangan: "Pengambilan, pengiriman, instalasi" },
  { kode: "pembayaran", label: "Pembayaran", kodePrd: "BYR", kelompok: "Keuangan", keterangan: "Invoice dan verifikasi pembayaran" },
  { kode: "kasir", label: "Kasir", kodePrd: "KSR", kelompok: "Keuangan", keterangan: "Transaksi dan tutup kasir" },
  { kode: "pengeluaran", label: "Pengeluaran", kodePrd: "KAS", kelompok: "Keuangan", keterangan: "Pengeluaran dan kas kecil" },
  { kode: "stok", label: "Gudang dan stok", kodePrd: "STK", kelompok: "Operasional", keterangan: "Stok dan pembelian" },
  { kode: "katalog", label: "Katalog dan harga", kodePrd: "MST", kelompok: "Lainnya", keterangan: "Master data dan kalkulator harga" },
  { kode: "absensi", label: "Absensi dan izin", kodePrd: "ABS", kelompok: "Tim", keterangan: "Kehadiran dan izin karyawan" },
  { kode: "penggajian", label: "Penggajian", kodePrd: "GAJ", kelompok: "Tim", keterangan: "Draf dan slip gaji" },
  { kode: "pengguna", label: "Pengguna", kodePrd: "AKS", kelompok: "Tim", keterangan: "Akun karyawan, peran, dan blokir" },
  { kode: "persetujuan", label: "Persetujuan", kodePrd: "APV", kelompok: "Lainnya", keterangan: "Permintaan persetujuan dan jejak audit" },
  { kode: "laporan", label: "Laporan", kodePrd: "LAP", kelompok: "Lainnya", keterangan: "Laporan dan ringkasan" },
  { kode: "kanal", label: "Kanal digital", kodePrd: "KNL", kelompok: "Lainnya", keterangan: "Google Maps dan media sosial" },
  { kode: "pengaturan", label: "Pengaturan", kodePrd: "PGT", kelompok: "Lainnya", keterangan: "Angka bisnis dan riwayat perubahannya" },
];

const MODUL_PER_KODE = new Map(DAFTAR_MODUL.map((m) => [m.kode, m]));

export function cariModul(kode: string): Modul | undefined {
  return MODUL_PER_KODE.get(kode as KodeModul);
}

/**
 * Modul yang tampil untuk tiap peran selain Owner (Owner melihat semua modul, PRD bagian 2).
 * Urutan di bilah samping tetap mengikuti {@link DAFTAR_MODUL}, jadi urutan di daftar ini bebas.
 */
const MENU_PERAN: Record<Exclude<PeranInternal, "OWNER">, readonly KodeModul[]> = {
  // Sumber: kolom "Hak utama" PRD bagian 2. Absensi diberikan ke semua karyawan karena tiap orang mencatat
  // kehadirannya sendiri; Manager juga menyetujui izin di modul yang sama.
  // Verifikasi, tutup kasir, pengeluaran, penggajian (draf), tutup pesanan, laporan.
  // Antrean persetujuan: Manager memeriksa sebelum Owner menyetujui (keputusan N16, workflow-tim.md bagian 6).
  // Toko online: Manager memverifikasi pembayaran online dan menutup kasus (alur-pembayaran bagian 1).
  // Member dan CRM: Manager melihat pelanggan dan menyusun draf kampanye (keputusan T9); aturan program dan
  // persetujuan kampanye tetap Owner.
  // Katalog dan harga (TASK-023, keputusan N30): Manager mengubah data produk dan mengajukan harga; aktivasi dan
  // persetujuan harga tetap Owner.
  // Pelanggan (TASK-025a, keputusan N33): Manager hanya melihat; tambah dan ubah tetap Owner dan Admin.
  MANAGER: ["beranda", "pesanan", "pelanggan", "toko-online", "member-crm", "katalog", "pembayaran", "kasir", "pengeluaran", "absensi", "penggajian", "persetujuan", "laporan"],
  // Pelanggan, penawaran (butuh kalkulator di katalog), kasir, pencatatan pembayaran, SPK, QC dan serah terima printshop.
  ADMIN: [
    "beranda",
    "pesanan",
    // Toko online: memantau pesanan, mencatat, membuka kasus; tidak memverifikasi (alur-pembayaran bagian 1).
    "toko-online",
    "pelanggan",
    "penawaran",
    "katalog",
    "produksi",
    "qc",
    "serah-terima",
    "pembayaran",
    "kasir",
    "absensi",
    // Melihat permintaan persetujuan yang ia ajukan (keputusan N16); tidak memutuskan.
    "persetujuan",
  ],
  // Antrean desain, revisi, file final, produksi cetak; tanpa data pembayaran.
  DESAINER: ["beranda", "desain", "produksi", "absensi"],
  // Laporan sumber pelanggan, katalog dan portofolio untuk konten, kanal digital; tanpa pesanan dan pembayaran.
  PERIKLANAN: ["beranda", "laporan", "katalog", "kanal", "absensi"],
  // SPK workshop, status, foto progres, QC, serah terima dan instalasi workshop.
  KEPALA_PRODUKSI: ["beranda", "produksi", "qc", "serah-terima", "absensi"],
  // Daftar pekerjaan, status, foto progres, absensi.
  PRODUKSI: ["beranda", "produksi", "absensi"],
};

export function punyaAkses(peran: PeranInternal, kode: KodeModul): boolean {
  return peran === "OWNER" || MENU_PERAN[peran].includes(kode);
}

export function menuUntukPeran(peran: PeranInternal): Modul[] {
  return DAFTAR_MODUL.filter((m) => punyaAkses(peran, m.kode));
}

export function adalahPeranInternal(nilai: string | undefined): nilai is PeranInternal {
  return (PERAN_INTERNAL as readonly string[]).includes(nilai ?? "");
}

/** Modul dengan rute sendiri, di luar halaman "sedang disiapkan" pada [modul]. */
export const PUNYA_LAYAR_SENDIRI = new Set<KodeModul>([
  "beranda", "asisten", "pesanan", "toko-online", "member-crm", "pelanggan", "penawaran",
  "pembayaran", "katalog", "pengguna", "persetujuan", "laporan", "pengaturan",
]);

const CONTOH_SAJA = new Set<KodeModul>(["asisten", "member-crm", "pengguna"]);

/** Samakan pintasan Beranda dan bilah samping tanpa mengubah otorisasi server. */
export function menuWeb(peran: PeranInternal, sumber: SumberData): Modul[] {
  const menu = menuUntukPeran(peran);
  if (sumber !== "api") return menu;
  return menu.filter((m) => PUNYA_LAYAR_SENDIRI.has(m.kode)).map((m) => {
    if (CONTOH_SAJA.has(m.kode)) return { ...m, label: m.label + " (DEMO)" };
    // Pengaturan toko sudah tersambung, sedangkan transaksi online masih contoh.
    if (m.kode === "toko-online") return { ...m, label: "Toko online (pesanan DEMO)" };
    return m;
  });
}
