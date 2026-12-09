import type { ColumnType, Generated } from "kysely";

/**
 * Tipe tabel basis data untuk Kysely.
 * Setiap task yang menambah tabel lewat migrasi juga menambah tipenya di sini.
 */

/** Waktu dibaca sebagai `Date`; boleh ditulis sebagai `Date` atau teks ISO. */
type Waktu = ColumnType<Date, Date | string, Date | string>;
type WaktuBawaan = ColumnType<Date, Date | string | undefined, Date | string>;

/** Kolom standar PRD 6.1 yang diisi bawaan basis data. */
interface KolomStandar {
  id: Generated<string>;
  dibuat_pada: WaktuBawaan;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: string | null;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

export type StatusAkunDb = "AKTIF" | "DIBLOKIR" | "NONAKTIF";
export type TindakanHakAkses = "LIHAT" | "KELOLA" | "SETUJUI";
export type CaraBerakhirSesi = "KELUAR" | "DICABUT";

export interface TabelPengguna extends KolomStandar {
  nama: string;
  /** Selalu bentuk `08…`; trigger menormalkan `+628…` dan `628…`. */
  nomor_hp: string;
  /** Hash Argon2id berformat PHC, tidak pernah kata sandi polos. */
  kata_sandi_hash: string;
  status: ColumnType<StatusAkunDb, StatusAkunDb | undefined, StatusAkunDb>;
  alasan_status: string | null;
  terakhir_aktif_pada: Waktu | null;
  /** Kata sandi salah berturut-turut sejak login berhasil terakhir (AKS-06). */
  gagal_masuk_berturut: ColumnType<number, number | undefined, number>;
  /** Login ditolak sampai waktu ini lewat (AKS-06). */
  terkunci_sampai: Waktu | null;
}

export interface TabelPeran extends KolomStandar {
  kode: string;
  nama: string;
  akun_internal: boolean;
  aktif: Generated<boolean>;
}

export interface TabelHakAkses extends KolomStandar {
  peran_id: string;
  modul: string;
  tindakan: TindakanHakAkses;
}

export interface TabelPeranPengguna extends KolomStandar {
  pengguna_id: string;
  peran_id: string;
  akun_internal: Generated<boolean>;
}

export interface TabelPerangkat extends KolomStandar {
  pengguna_id: string;
  nama: string;
}

export interface TabelSesi extends KolomStandar {
  pengguna_id: string;
  perangkat_id: string;
  /** SHA-256 token sesi (32 byte); token aslinya tidak disimpan. */
  token_hash: Buffer;
  kedaluwarsa_pada: Waktu;
  terakhir_dipakai_pada: WaktuBawaan;
  diakhiri_pada: Waktu | null;
  cara_berakhir: CaraBerakhirSesi | null;
}

export interface TabelTantanganDuaLangkah extends KolomStandar {
  pengguna_id: string;
  /** SHA-256 token tantangan (32 byte); token aslinya tidak disimpan. */
  token_hash: Buffer;
  /** Nama perangkat dari permintaan masuk, dipakai saat sesi dibuat setelah kode benar. */
  nama_perangkat: string;
  kedaluwarsa_pada: Waktu;
  /** Terisi saat tantangan dipakai membuat sesi atau dibatalkan karena akun terkunci (sekali pakai). */
  dipakai_pada: Waktu | null;
}

export interface TabelDuaLangkahPengguna extends KolomStandar {
  pengguna_id: string;
  /** Rahasia TOTP terenkripsi AES-256-GCM (IV + tag + isi, 48 byte). */
  rahasia_terenkripsi: Buffer;
  /** Kosong selama pendaftaran belum dikonfirmasi dengan kode pertama. */
  aktif_pada: Waktu | null;
  /** Langkah waktu TOTP terakhir yang diterima; kode di langkah ini atau sebelumnya ditolak. */
  langkah_terakhir: ColumnType<string | null, number | string | null | undefined, number | string | null>;
}

export interface TabelKodeCadanganDuaLangkah extends KolomStandar {
  dua_langkah_id: string;
  /** SHA-256 kode cadangan yang dinormalkan (32 byte). */
  kode_hash: Buffer;
  dipakai_pada: Waktu | null;
}

/** Kolom yang hanya ditulis sekali: bentuk baca `S`, bentuk tulis `I`, tidak pernah diubah (`UPDATE`). */
type SekaliTulis<S, I = S> = ColumnType<S, I, never>;

/** Isi `data_sebelum`/`data_sesudah`: objek JSON, ditulis sebagai teks JSON. */
export type DataAuditDb = Record<string, unknown>;

/**
 * Jejak audit append-only (migrasi 0008; APV-03, APV-04). Tidak memakai `KolomStandar` karena baris tidak
 * pernah berubah: semua kolom `never` saat `UPDATE`, dan basis data menolak `UPDATE`/`DELETE`/`TRUNCATE`.
 */
export interface TabelJejakAudit {
  id: SekaliTulis<string, string | undefined>;
  /** BIGINT identitas, dibaca sebagai teks oleh driver `pg`. */
  urutan: SekaliTulis<string, never>;
  pelaku_id: SekaliTulis<string>;
  tindakan: SekaliTulis<string>;
  jenis_objek: SekaliTulis<string>;
  objek_id: SekaliTulis<string>;
  data_sebelum: SekaliTulis<DataAuditDb | null, string | null | undefined>;
  data_sesudah: SekaliTulis<DataAuditDb | null, string | null | undefined>;
  alasan: SekaliTulis<string | null, string | null | undefined>;
  nama_perangkat: SekaliTulis<string | null, string | null | undefined>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Jenis nilai pengaturan (migrasi 0009), sama dengan kontrak `pengaturan`. */
export type JenisPengaturanDb = "persen_bp" | "rupiah" | "hari" | "kali" | "meter" | "teks";

/** BIGINT dibaca sebagai teks oleh driver `pg`; ditulis sebagai angka. */
type AngkaBesar = ColumnType<string, number | string, number | string>;

/**
 * Pengaturan sistem (migrasi 0009; PGT-01). Kunci, jenis, dan nilai awal tidak bisa diubah (pemicu);
 * nilai sesudahnya dibaca dari `riwayat_pengaturan`.
 */
export interface TabelPengaturan extends KolomStandar {
  kunci: string;
  jenis: JenisPengaturanDb;
  label: string;
  kelompok: string;
  keterangan: string;
  sumber: string;
  urutan: number;
  nilai_awal_angka: AngkaBesar | null;
  nilai_awal_teks: string | null;
  /** Tanggal kalender (`DATE`), dibaca sebagai `Date` tengah malam waktu server; pakai `to_char` saat membaca. */
  berlaku_sejak: ColumnType<Date, string, string> | null;
}

/** Riwayat perubahan pengaturan, append-only (migrasi 0009; PGT-02). */
export interface TabelRiwayatPengaturan {
  id: SekaliTulis<string, string | undefined>;
  urutan: SekaliTulis<string, never>;
  pengaturan_id: SekaliTulis<string>;
  jenis: SekaliTulis<JenisPengaturanDb>;
  nilai_lama_angka: SekaliTulis<string | null, number | null | undefined>;
  nilai_lama_teks: SekaliTulis<string | null, string | null | undefined>;
  nilai_baru_angka: SekaliTulis<string | null, number | null | undefined>;
  nilai_baru_teks: SekaliTulis<string | null, string | null | undefined>;
  berlaku_mulai: SekaliTulis<Date, string>;
  alasan: SekaliTulis<string>;
  membatalkan_id: SekaliTulis<string | null, string | null | undefined>;
  dibuat_oleh: SekaliTulis<string>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Penghitung nomor dokumen per jenis per tahun (migrasi 0011; R13). */
export interface TabelPenghitungDokumen {
  jenis: string;
  tahun: number;
  nomor_terakhir: ColumnType<number, number | undefined, number>;
  dibuat_pada: WaktuBawaan;
  diubah_pada: WaktuBawaan;
}

export type JenisPersetujuanDb =
  | "DISKON"
  | "PERUBAHAN_HARGA"
  | "PERUBAHAN_ORDER"
  | "QC_TOLAK"
  | "PEMBATALAN_REFUND"
  | "VOID"
  | "PO"
  | "PENYESUAIAN_STOK"
  | "BOM"
  | "PERUBAHAN_PEMBAYARAN"
  | "DATA_PEMASOK"
  | "WRITE_OFF";
export type StatusPersetujuanDb = "MENUNGGU" | "DISETUJUI" | "DITOLAK";
export type StatusLangkahPersetujuanDb = "MENUNGGU" | "SETUJU" | "TOLAK" | "DILEWATI";

/** Isi siap tampil yang disalin saat diajukan (JSONB), ditulis sebagai teks JSON. */
type SalinanJson<T> = ColumnType<T, string | undefined, never>;

/**
 * Permintaan persetujuan (migrasi 0012; APV-01, APV-02). Kolom salinan hanya ditulis sekali (pemicu menolak
 * perubahan); status hanya berpindah sekali dari `MENUNGGU`.
 */
export interface TabelPersetujuan extends KolomStandar {
  nomor: SekaliTulis<string>;
  jenis: SekaliTulis<JenisPersetujuanDb>;
  ringkasan: SekaliTulis<string>;
  nominal_rp: SekaliTulis<AngkaBesar | null, number | null | undefined>;
  rujukan_jenis: SekaliTulis<string | null, string | null | undefined>;
  rujukan_id: SekaliTulis<string | null, string | null | undefined>;
  rujukan_nomor: SekaliTulis<string | null, string | null | undefined>;
  pemohon_id: SekaliTulis<string>;
  pemohon_nama: SekaliTulis<string>;
  pemohon_peran: SekaliTulis<string>;
  status: ColumnType<StatusPersetujuanDb, StatusPersetujuanDb | undefined, StatusPersetujuanDb>;
  diputuskan_pada: Waktu | null;
  rincian: SalinanJson<{ label: string; nilai: string }[]>;
  lampiran: SalinanJson<{ nama: string; url: string }[]>;
}

/** Langkah persetujuan berurutan (migrasi 0012); `CHECK` menolak pemutus = pemohon (R09). */
export interface TabelLangkahPersetujuan extends KolomStandar {
  persetujuan_id: SekaliTulis<string>;
  pemohon_id: SekaliTulis<string>;
  urutan: SekaliTulis<number>;
  peran_penyetuju: SekaliTulis<"MANAGER" | "OWNER">;
  tindakan: SekaliTulis<"PERIKSA" | "SETUJUI">;
  status: ColumnType<StatusLangkahPersetujuanDb, StatusLangkahPersetujuanDb | undefined, StatusLangkahPersetujuanDb>;
  diputuskan_oleh: string | null;
  diputuskan_nama: string | null;
  diputuskan_pada: Waktu | null;
  alasan: string | null;
}

/** Kotak keluar kejadian untuk notifikasi internal (migrasi 0013); hanya `diproses_pada` yang boleh diisi kemudian. */
export interface TabelKejadian {
  id: SekaliTulis<string, string | undefined>;
  urutan: SekaliTulis<string, never>;
  jenis: SekaliTulis<string>;
  peran_tujuan: SekaliTulis<string>;
  jenis_objek: SekaliTulis<string>;
  objek_id: SekaliTulis<string>;
  data: SekaliTulis<Record<string, unknown>, string | undefined>;
  pelaku_id: SekaliTulis<string | null, string | null | undefined>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  diproses_pada: ColumnType<Date | null, Date | string | null | undefined, Date | string>;
}

export interface Basisdata {
  pengguna: TabelPengguna;
  peran: TabelPeran;
  hak_akses: TabelHakAkses;
  peran_pengguna: TabelPeranPengguna;
  perangkat: TabelPerangkat;
  sesi: TabelSesi;
  tantangan_dua_langkah: TabelTantanganDuaLangkah;
  dua_langkah_pengguna: TabelDuaLangkahPengguna;
  kode_cadangan_dua_langkah: TabelKodeCadanganDuaLangkah;
  jejak_audit: TabelJejakAudit;
  pengaturan: TabelPengaturan;
  riwayat_pengaturan: TabelRiwayatPengaturan;
  penghitung_dokumen: TabelPenghitungDokumen;
  persetujuan: TabelPersetujuan;
  langkah_persetujuan: TabelLangkahPersetujuan;
  kejadian: TabelKejadian;
}
