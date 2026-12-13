import type { ColumnType, Generated } from "kysely";

/**
 * Tipe tabel basis data untuk Kysely.
 * Setiap task yang menambah tabel lewat migrasi juga menambah tipenya di sini.
 */

/** Waktu dibaca sebagai `Date`; boleh ditulis sebagai `Date` atau teks ISO. */
type Waktu = ColumnType<Date, Date | string, Date | string>;
type WaktuBawaan = ColumnType<Date, Date | string | undefined, Date | string>;
type SekaliTulis<S, I = S> = ColumnType<S, I, never>;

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

export interface TabelPenguncianMasuk extends KolomStandar {
  pengguna_id: string;
  gagal_berturut: Generated<number>;
  terkunci_sampai: Waktu | null;
}

export interface TabelTantanganDuaLangkah extends KolomStandar {
  pengguna_id: string;
  /** SHA-256 token tantangan (32 byte); token aslinya tidak disimpan. */
  token_hash: Buffer;
  nama_perangkat: string;
  kedaluwarsa_pada: Waktu;
  dipakai_pada: Waktu | null;
}

export interface TabelDuaLangkah extends KolomStandar {
  pengguna_id: string;
  /** Rahasia TOTP terenkripsi AES-256-GCM: IV 12 byte, tag 16 byte, lalu isi. */
  rahasia_terenkripsi: Buffer;
  aktif_pada: Waktu | null;
  /** BIGINT dibaca pg sebagai teks. */
  langkah_terakhir: ColumnType<string | null, string | number | null, string | number | null>;
}

export interface TabelKodeCadangan extends KolomStandar {
  pengguna_id: string;
  /** SHA-256 kode cadangan (32 byte). */
  kode_hash: Buffer;
  dipakai_pada: Waktu | null;
  dibatalkan_pada: Waktu | null;
}

/** Append-only: hanya `id`, `dibuat_pada`, dan isi; tidak ada kolom ubah karena baris tidak pernah diubah. */
export interface TabelJejakAudit {
  id: Generated<string>;
  pelaku_id: string | null;
  tindakan: string;
  jenis_objek: string;
  objek_id: string | null;
  data_sebelum: ColumnType<Record<string, unknown> | null, string | null, never>;
  data_sesudah: ColumnType<Record<string, unknown> | null, string | null, never>;
  alasan: string | null;
  perangkat: string | null;
  dibuat_pada: WaktuBawaan;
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

export type StatusMasterDb = "AKTIF" | "NONAKTIF";

/** Satuan resmi (migrasi 0011, data awal 0012; MST-01). Kode tidak bisa diubah (pemicu). */
export interface TabelSatuan extends KolomStandar {
  kode: string;
  simbol: string;
  nama: string;
  penggunaan: string;
  catatan: string | null;
  urutan: number;
  status: ColumnType<StatusMasterDb, StatusMasterDb | undefined, StatusMasterDb>;
}

/** Bahan baku (migrasi 0011). Induk minimal untuk konversi; kolom stok ditambahkan di modul STK. */
export interface TabelBahan extends KolomStandar {
  kode: string;
  nama: string;
  satuan_pakai_id: string;
  status: ColumnType<StatusMasterDb, StatusMasterDb | undefined, StatusMasterDb>;
}

/**
 * Konversi satuan (migrasi 0011; MST-04): 1 satuan asal = pembilang/penyebut satuan tujuan, terikat ke satu
 * acuan. Nilai konversi tidak bisa diubah (pemicu); koreksi dengan menonaktifkan lalu membuat baris baru.
 */
export interface TabelKonversiSatuan extends KolomStandar {
  bahan_id: string | null;
  satuan_asal_id: string;
  satuan_tujuan_id: string;
  pembilang: AngkaBesar;
  penyebut: AngkaBesar;
  sumber: string;
  status: ColumnType<StatusMasterDb, StatusMasterDb | undefined, StatusMasterDb>;
}

export interface Basisdata {
  pengguna: TabelPengguna;
  peran: TabelPeran;
  hak_akses: TabelHakAkses;
  peran_pengguna: TabelPeranPengguna;
  perangkat: TabelPerangkat;
  sesi: TabelSesi;
  penguncian_masuk: TabelPenguncianMasuk;
  tantangan_dua_langkah: TabelTantanganDuaLangkah;
  dua_langkah: TabelDuaLangkah;
  kode_cadangan: TabelKodeCadangan;
  jejak_audit: TabelJejakAudit;
  pengaturan: TabelPengaturan;
  riwayat_pengaturan: TabelRiwayatPengaturan;
  satuan: TabelSatuan;
  bahan: TabelBahan;
  konversi_satuan: TabelKonversiSatuan;
}
