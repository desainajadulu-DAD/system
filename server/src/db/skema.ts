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
}
