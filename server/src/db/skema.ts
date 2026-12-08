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

export interface Basisdata {
  pengguna: TabelPengguna;
  peran: TabelPeran;
  hak_akses: TabelHakAkses;
  peran_pengguna: TabelPeranPengguna;
  perangkat: TabelPerangkat;
  sesi: TabelSesi;
}
