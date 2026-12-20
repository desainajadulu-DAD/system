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
  /** Kemasan produk (migrasi 0015), misalnya 1 blok nota = 50 lembar. */
  varian_produk_id: string | null;
  satuan_asal_id: string;
  satuan_tujuan_id: string;
  pembilang: AngkaBesar;
  penyebut: AngkaBesar;
  sumber: string;
  status: ColumnType<StatusMasterDb, StatusMasterDb | undefined, StatusMasterDb>;
}

/** Kunci idempotensi (migrasi 0014; dad-postgres bagian 7). */
export interface TabelKunciIdempotensi {
  kunci: string;
  pengguna_id: string;
  endpoint: string;
  hash_permintaan: string;
  /** JSONB; dibaca sebagai objek, ditulis sebagai teks JSON. */
  respons: ColumnType<unknown, string | null | undefined, unknown>;
  dibuat_pada: WaktuBawaan;
}

export type StatusProdukDb = "DRAF" | "PERLU_VERIFIKASI" | "AKTIF" | "NONAKTIF";

/** Produk dua jalur (migrasi 0015; MST-02). Kode dan jalur tidak bisa diubah (pemicu). */
export interface TabelProduk extends KolomStandar {
  kode: string;
  nama: string;
  kategori: string;
  subkategori: string | null;
  jalur: "CETAK" | "PROYEK";
  satuan_jual_id: string | null;
  satuan_produksi_id: string | null;
  satuan_pembelian_id: string | null;
  estimasi_min: number | null;
  estimasi_maks: number | null;
  estimasi_satuan: "HARI_KERJA" | "MINGGU" | null;
  boleh_kasir: ColumnType<boolean, boolean | undefined, boolean>;
  /** Produk yang wajib bercatatan sebelum dibayar di kasir (migrasi 0022). */
  wajib_catatan_kasir: ColumnType<boolean, boolean | undefined, boolean>;
  /** Produk yang masih dikerjakan setelah dibayar di kasir; pesanannya masuk antrean (migrasi 0023). */
  perlu_dikerjakan_kasir: ColumnType<boolean, boolean | undefined, boolean>;
  status: ColumnType<StatusProdukDb, StatusProdukDb | undefined, StatusProdukDb>;
  catatan_sumber: string | null;
}

/** Varian produk; MOQ dan kelipatan terpisah (migrasi 0015). Tidak dihapus, hanya dinonaktifkan. */
export interface TabelVarianProduk extends KolomStandar {
  produk_id: string;
  kode: string;
  urutan: number;
  nama: string;
  spesifikasi: string | null;
  moq: number | null;
  kelipatan: number | null;
  aktif: ColumnType<boolean, boolean | undefined, boolean>;
}

/** Butir checklist aktivasi yang dikonfirmasi Owner (migrasi 0015; N30). `dibuat_oleh` = yang mengonfirmasi. */
export interface TabelKonfirmasiProduk extends Omit<KolomStandar, "dibuat_oleh"> {
  produk_id: string;
  butir: "KONVERSI" | "BOM" | "HPP" | "UJI_DOKUMEN";
  dibuat_oleh: string;
}

export type StatusUsulanHargaDb = "MENUNGGU_PERSETUJUAN" | "DISETUJUI" | "DITOLAK";

/** Usulan harga satu produk (migrasi 0017; MST-05). Tidak dihapus; setelah diputuskan tidak bisa diubah. */
export interface TabelDaftarHarga extends KolomStandar {
  kode: string;
  produk_id: string;
  nomor: number;
  status: StatusUsulanHargaDb;
  /** Tanggal kalender; baca dengan `to_char` agar tidak bergeser zona waktu. */
  berlaku_mulai: ColumnType<Date, string, string>;
  alasan: string;
  diajukan_oleh: string;
  diajukan_pada: Waktu;
  langsung_owner: ColumnType<boolean, boolean | undefined, boolean>;
  diputuskan_oleh: string | null;
  diputuskan_pada: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
  catatan_keputusan: string | null;
}

/** Rentang harga per varian (migrasi 0017), append-only. */
export interface TabelItemDaftarHarga {
  id: Generated<string>;
  daftar_harga_id: SekaliTulis<string>;
  varian_produk_id: SekaliTulis<string>;
  jumlah_min: SekaliTulis<number>;
  jumlah_maks: SekaliTulis<number | null>;
  harga_rp: SekaliTulis<string, number>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  dibuat_oleh: SekaliTulis<string | null, string | null | undefined>;
}

/** Pelanggan (migrasi 0018; PLG-01, PLG-05). Tidak dihapus; permintaan hapus data dianonimkan. */
export interface TabelPelanggan extends KolomStandar {
  segmen_pos: Generated<"Retail" | "Reseller" | "Grosir">;
  nama: string;
  nama_usaha: string | null;
  /** Bentuk `628…`; `null` hanya setelah dianonimkan. */
  whatsapp: string | null;
  jenis: "PERORANGAN" | "UMKM" | "KORPORAT";
  sumber: string;
  dianonimkan_pada: Date | null;
  dianonimkan_oleh: string | null;
}

/** Alamat pelanggan, paling banyak 5 (migrasi 0018). `NUMERIC` dibaca sebagai teks oleh driver pg. */
export interface TabelAlamatPelanggan {
  id: Generated<string>;
  pelanggan_id: string;
  urutan: number;
  label: "KIRIM" | "PASANG";
  alamat: string;
  tautan_maps: string | null;
  lintang: ColumnType<string | null, number | string | null, number | string | null>;
  bujur: ColumnType<string | null, number | string | null, number | string | null>;
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

/** Izin promosi WhatsApp dan portofolio (migrasi 0018; PLG-03). Tanpa baris = belum ditanyakan. */
export interface TabelIzinPelanggan {
  pelanggan_id: string;
  jenis: "PROMOSI_WHATSAPP" | "PORTOFOLIO";
  aktif: boolean;
  sumber: "CHECKOUT" | "PERMINTAAN_PENAWARAN" | "AKUN" | "STAF";
  diubah_pada: WaktuBawaan;
  diubah_oleh: string | null;
}

/** Ringkasan saldo pelanggan (migrasi 0018; PLG-04). `BIGINT` dibaca sebagai teks oleh driver pg. */
export interface TabelSaldoPelanggan {
  pelanggan_id: string;
  saldo_rp: ColumnType<string, number | string | undefined, number | string>;
  diubah_pada: WaktuBawaan;
}

/** Rupiah `BIGINT` dibaca sebagai teks oleh driver pg; ditulis sebagai angka. */
type Rupiah = ColumnType<string, number | string, number | string>;
type RupiahNull = ColumnType<string | null, number | string | null | undefined, number | string | null>;
type WaktuNull = ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;

/** Penghitung nomor dokumen per jenis per tahun (migrasi 0019; R13). */
export interface TabelPenghitungDokumen {
  jenis: string;
  tahun: number;
  nomor_terakhir: ColumnType<number, number | undefined, number>;
}

export type StatusSesiKasirDb = "DIBUKA" | "DITUTUP" | "TERVERIFIKASI";
export type MetodeBayarDb = "TUNAI" | "QRIS" | "TRANSFER";
export type StatusPembayaranDb = "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";

/** Sesi kasir (migrasi 0019; KSR-01, KSR-06). */
export interface TabelSesiKasir extends KolomStandar {
  nomor: string;
  kasir_id: string;
  status: ColumnType<StatusSesiKasirDb, StatusSesiKasirDb | undefined, StatusSesiKasirDb>;
  saldo_awal_rp: Rupiah;
  dibuka_pada: Waktu;
  rincian_pecahan: ColumnType<unknown, string | null | undefined, string | null>;
  uang_fisik_rp: RupiahNull;
  seharusnya_rp: RupiahNull;
  selisih_rp: RupiahNull;
  alasan_selisih: string | null;
  ditutup_oleh: string | null;
  ditutup_pada: WaktuNull;
  diverifikasi_oleh: string | null;
  diverifikasi_pada: WaktuNull;
  catatan_verifikasi: string | null;
}

/** Pesanan (migrasi 0019): pesanan cepat kasir, dan pesanan dari penawaran yang disetujui (migrasi 0031, TASK-034). */
export interface TabelPesanan extends KolomStandar {
  nomor: string;
  sumber: SekaliTulis<SumberPesananDb>;
  status: string;
  pelanggan_id: string | null;
  /** Salinan saat pesanan dibuat (migrasi 0021); `NULL` untuk "Pelanggan umum". */
  nama_pelanggan: string | null;
  whatsapp_pelanggan: string | null;
  sesi_kasir_id: string | null;
  total_rp: Rupiah;
  /** Salinan penanda antrean saat transaksi (migrasi 0023); tidak bisa diubah. */
  perlu_dikerjakan: ColumnType<boolean, boolean | undefined, never>;
  /** Penekan "Mulai kerjakan" (migrasi 0023); `NULL` saat masih antre. */
  dikerjakan_oleh: string | null;
  dikerjakan_pada: WaktuNull;
  /**
   * Kolom pesanan dua jalur (migrasi 0031). Rujukan penawaran, jalur, dan salinan uang terkunci trigger; versi dan
   * salinan uang hanya berubah lewat perubahan order yang diterapkan (migrasi 0037, `modul/pesanan/perubahan`).
   */
  jalur: ColumnType<JalurPesananDb, JalurPesananDb | undefined, never>;
  judul: string | null;
  penawaran_id: SekaliTulis<string | null, string | null | undefined>;
  versi_penawaran_id: ColumnType<string | null, string | null | undefined, string>;
  /** Tanggal tenggat, dibaca sebagai teks `YYYY-MM-DD`. */
  tenggat: ColumnType<string | null, string | null | undefined, string | null>;
  penanggung_jawab_id: string | null;
  catatan: string | null;
  biaya_tambahan_rp: ColumnType<string, number | undefined, number>;
  diskon_rp: ColumnType<string, number | undefined, number>;
  dp_syarat_rp: ColumnType<string | null, number | null | undefined, number>;
}

export type SumberPesananDb = "KASIR" | "PENAWARAN";
export type JalurPesananDb = "CETAK" | "PROYEK" | "GABUNGAN";
export type JalurPekerjaanDb = "CETAK" | "PROYEK";

/** Pekerjaan per jalur (migrasi 0031). Status hanya berpindah lewat `transisi_status_pesanan`. */
export interface TabelPekerjaan extends KolomStandar {
  pesanan_id: SekaliTulis<string>;
  jalur: SekaliTulis<JalurPekerjaanDb>;
  status: string;
  penanggung_jawab_id: string | null;
}

/** Transisi status sah PRD 5.2 (migrasi 0031), append-only. */
export interface TabelTransisiStatusPesanan {
  dari_status: SekaliTulis<string>;
  ke_status: SekaliTulis<string>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Garis waktu status pesanan dan pekerjaan (migrasi 0031), append-only. */
export interface TabelRiwayatStatusPesanan {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  /** `NULL` untuk perpindahan status pesanan secara keseluruhan. */
  pekerjaan_id: SekaliTulis<string | null, string | null | undefined>;
  /** `NULL` untuk baris pembuatan pesanan. */
  dari_status: SekaliTulis<string | null, string | null | undefined>;
  ke_status: SekaliTulis<string>;
  tindakan: SekaliTulis<string>;
  catatan: SekaliTulis<string | null, string | null | undefined>;
  oleh: SekaliTulis<string | null, string | null | undefined>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Riwayat tahap antrean pesanan (migrasi 0023), append-only. */
export interface TabelRiwayatTahapPesanan {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  aksi: SekaliTulis<string>;
  dari_status: SekaliTulis<string>;
  ke_status: SekaliTulis<string>;
  alasan: SekaliTulis<string | null, string | null | undefined>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Pengajuan void transaksi kasir (migrasi 0024; TASK-117, N21). Isi pengajuan tetap, keputusan sekali tulis. */
export interface TabelPengajuanVoidKasir {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  sesi_kasir_id: SekaliTulis<string>;
  alasan: SekaliTulis<string>;
  status: ColumnType<"MENUNGGU" | "DISETUJUI" | "DITOLAK" | "KEDALUWARSA", "MENUNGGU" | undefined, "DISETUJUI" | "DITOLAK" | "KEDALUWARSA">;
  peran_penyetuju: SekaliTulis<"MANAGER" | "OWNER">;
  diajukan_oleh: SekaliTulis<string>;
  diajukan_pada: SekaliTulis<Date, Date | string>;
  diputuskan_oleh: string | null;
  diputuskan_pada: WaktuNull;
  catatan_keputusan: string | null;
  pembayaran_pembalik_id: string | null;
  dibuat_pada: Generated<Date>;
  diubah_pada: Generated<Date>;
  versi: Generated<number>;
}

/** Item pesanan (migrasi 0019), append-only, berisi salinan harga dan nama saat transaksi. */
export interface TabelItemPesanan {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  urutan: SekaliTulis<number>;
  /** Kosong untuk baris penawaran berharga manual (migrasi 0031). */
  produk_id: SekaliTulis<string | null, string | null | undefined>;
  varian_produk_id: SekaliTulis<string | null, string | null | undefined>;
  kode_varian: SekaliTulis<string | null, string | null | undefined>;
  /** Nama produk kasir, atau deskripsi baris penawaran. */
  nama_produk: SekaliTulis<string>;
  nama_varian: SekaliTulis<string | null, string | null | undefined>;
  satuan: SekaliTulis<string>;
  harga_satuan_rp: SekaliTulis<string, number>;
  jumlah: SekaliTulis<number>;
  subtotal_rp: SekaliTulis<string, number>;
  /** Catatan baris dari kasir (migrasi 0022), misalnya teks stempel. */
  catatan: SekaliTulis<string | null, string | null | undefined>;
  /** Salinan baris versi penawaran (migrasi 0031); `NULL` untuk pesanan kasir. */
  pekerjaan_id: SekaliTulis<string | null, string | null | undefined>;
  item_penawaran_id: SekaliTulis<string | null, string | null | undefined>;
  spesifikasi: SekaliTulis<string | null, string | null | undefined>;
  lebar_cm: SekaliTulis<number | null, number | null | undefined>;
  tinggi_cm: SekaliTulis<number | null, number | null | undefined>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  dibuat_oleh: SekaliTulis<string | null, string | null | undefined>;
}

/** Pembayaran (migrasi 0019): nilai terkunci, status berubah sekali; koreksi lewat baris `DIBALIK`. */
export interface TabelPembayaran {
  id: Generated<string>;
  pesanan_id: string;
  sesi_kasir_id: string | null;
  jenis: ColumnType<"PEMBAYARAN" | "DIBALIK", "PEMBAYARAN" | "DIBALIK" | undefined, never>;
  merujuk_id: string | null;
  metode: MetodeBayarDb;
  nominal_rp: Rupiah;
  diterima_rp: RupiahNull;
  kembalian_rp: RupiahNull;
  status: StatusPembayaranDb;
  dicatat_oleh: string;
  dicatat_pada: Waktu;
  diverifikasi_oleh: string | null;
  diverifikasi_pada: WaktuNull;
  dibuat_pada: WaktuBawaan;
  diubah_pada: WaktuBawaan;
  versi: Generated<number>;
  /** Kolom TASK-036 (migrasi 0033): salinan formulir catat; ikut dikunci pemicu nilai. */
  tanggal_bayar: ColumnType<Date | null, string | null | undefined, never>;
  rekening_tujuan_kode: ColumnType<"TRANSFER" | "QRIS" | null, "TRANSFER" | "QRIS" | null | undefined, never>;
  rekening_tujuan_label: ColumnType<string | null, string | null | undefined, never>;
  nama_pengirim: ColumnType<string | null, string | null | undefined, never>;
  catatan: ColumnType<string | null, string | null | undefined, never>;
  jumlah_bukti_direncanakan: ColumnType<number, number | undefined, never>;
  dana_id: ColumnType<string | null, string | null | undefined, never>;
  /** Kolom TASK-037 (migrasi 0034): data keputusan verifikasi dan kuitansi; terkunci setelah diputuskan. */
  sumber_verifikasi: ColumnType<"MUTASI_REKENING" | "TUTUP_KASIR" | null, "MUTASI_REKENING" | "TUTUP_KASIR" | null | undefined>;
  alasan_tolak: ColumnType<string | null, string | null | undefined>;
  nomor_kuitansi: ColumnType<string | null, string | null | undefined>;
  /** Alasan baris `DIBALIK` dari endpoint pembalik (migrasi 0035); kosong untuk pembalik void kasir. */
  alasan_pembalik: ColumnType<string | null, string | null | undefined, never>;
}

/** Pengajuan refund, transfer, dan nota kreditnya (migrasi 0035; BYR-10). Status dibaca dari persetujuan. */
export interface TabelRefund {
  id: ColumnType<string, string | undefined, never>;
  pesanan_id: ColumnType<string, string, never>;
  persetujuan_id: ColumnType<string, string, never>;
  nominal_usulan_rp: ColumnType<string, number, never>;
  alasan: ColumnType<string, string, never>;
  diajukan_oleh: ColumnType<string, string, never>;
  diajukan_pada: ColumnType<Date, Date | undefined, never>;
  ditransfer_oleh: ColumnType<string | null, never, string>;
  ditransfer_pada: ColumnType<Date | null, never, Date>;
  tanggal_transfer: ColumnType<Date | null, never, string>;
  catatan_transfer: ColumnType<string | null, never, string | null>;
  jumlah_bukti_direncanakan: ColumnType<number, never, number>;
  nomor_nota_kredit: ColumnType<string | null, never, string>;
  invoice_rujukan_id: ColumnType<string | null, never, string | null>;
  dibuat_pada: ColumnType<Date, Date | undefined, never>;
  diubah_pada: ColumnType<Date, Date | undefined, Date>;
  versi: ColumnType<number, number | undefined, number>;
}

/** Pembatalan pesanan (migrasi 0036, TASK-043a): isi pengajuan terkunci, dijalankan sekali. */
export interface TabelPembatalanPesanan {
  id: ColumnType<string, string | undefined, never>;
  pesanan_id: ColumnType<string, string, never>;
  dasar: ColumnType<"PERSETUJUAN" | "OWNER" | "PENAWARAN_BERAKHIR", "PERSETUJUAN" | "OWNER" | "PENAWARAN_BERAKHIR", never>;
  persetujuan_id: ColumnType<string | null, string | null, never>;
  alasan: ColumnType<string, string, never>;
  biaya_keluar_rp: ColumnType<string | null, number | null, never>;
  catatan_biaya: ColumnType<string | null, string | null, never>;
  ringkasan: ColumnType<unknown, string, never>;
  diajukan_oleh: ColumnType<string, string, never>;
  diajukan_pada: ColumnType<Date, Date | undefined, never>;
  dijalankan_oleh: ColumnType<string | null, string | null | undefined, string>;
  dijalankan_pada: ColumnType<Date | null, Date | null | undefined, Date>;
  dibuat_pada: ColumnType<Date, Date | undefined, never>;
  diubah_pada: ColumnType<Date, Date | undefined, Date>;
  versi: ColumnType<number, number | undefined, number>;
}

/** Permintaan perubahan order (migrasi 0037, TASK-043b); status dibaca dari kolom, revisi, dan persetujuannya. */
export interface TabelPerubahanOrder {
  id: ColumnType<string, string | undefined, never>;
  nomor: ColumnType<string, string, never>;
  pesanan_id: ColumnType<string, string, never>;
  versi_asal_id: ColumnType<string, string, never>;
  permintaan: ColumnType<string, string, never>;
  dampak_bahan: ColumnType<string | null, string | null | undefined, string>;
  dampak_jadwal: ColumnType<string | null, string | null | undefined, string>;
  dampak_pekerjaan: ColumnType<string | null, string | null | undefined, string>;
  dinilai_oleh: ColumnType<string | null, string | null | undefined, string>;
  dinilai_pada: ColumnType<Date | null, Date | null | undefined, Date>;
  versi_revisi_id: ColumnType<string | null, string | null | undefined, string>;
  persetujuan_id: ColumnType<string | null, string | null | undefined, string>;
  diterapkan_oleh: ColumnType<string | null, string | null | undefined, string>;
  diterapkan_pada: ColumnType<Date | null, Date | null | undefined, Date>;
  dibatalkan_oleh: ColumnType<string | null, string | null | undefined, string>;
  dibatalkan_pada: ColumnType<Date | null, Date | null | undefined, Date>;
  alasan_batal: ColumnType<string | null, string | null | undefined, string>;
  dibuat_oleh: ColumnType<string, string, never>;
  dibuat_pada: ColumnType<Date, Date | undefined, never>;
  diubah_oleh: ColumnType<string | null, string | null | undefined, string>;
  diubah_pada: ColumnType<Date, Date | undefined, Date>;
  versi: ColumnType<number, number | undefined, number>;
}

export type BagianPengaturanTokoDb = "IDENTITAS_KONTAK" | "PENGAMBILAN" | "UNGGAHAN" | "PEMBAYARAN" | "CHECKOUT";

/** Pengaturan toko online, satu baris per bagian; nilai JSONB diperiksa skema kontrak (migrasi 0020). */
export interface TabelPengaturanToko extends KolomStandar {
  bagian: BagianPengaturanTokoDb;
  nilai: ColumnType<unknown, string, string>;
}

/** Riwayat pengaturan toko, append-only (migrasi 0020). */
export interface TabelRiwayatPengaturanToko {
  id: SekaliTulis<string, string | undefined>;
  nomor: SekaliTulis<string, never>;
  bagian: SekaliTulis<BagianPengaturanTokoDb>;
  nilai_sebelum: SekaliTulis<unknown, string | null>;
  nilai_sesudah: SekaliTulis<unknown, string>;
  ringkasan: SekaliTulis<string>;
  alasan: SekaliTulis<string>;
  dibuat_oleh: SekaliTulis<string>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Isi produk di toko online per produk katalog (migrasi 0020). */
export interface TabelProdukToko extends KolomStandar {
  produk_id: string;
  tampil_di_toko: ColumnType<boolean, boolean | undefined, boolean>;
  ringkasan: string | null;
  deskripsi: string | null;
  kebutuhan_berkas: string | null;
  jenis_jual: ColumnType<"SIAP_BELI" | "PENAWARAN", "SIAP_BELI" | "PENAWARAN" | undefined, "SIAP_BELI" | "PENAWARAN">;
  aturan_bayar: "PENUH" | "DP" | null;
  dp_bp: number | null;
}

/** Isi produk toko yang diganti utuh setiap kali disimpan (migrasi 0020). */
interface KolomIsiDiganti {
  id: Generated<string>;
  urutan: number;
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

export interface TabelFotoProdukToko extends KolomIsiDiganti {
  produk_toko_id: string;
  url: string;
  alt: string;
  izin: string;
}

export interface TabelOpsiProdukToko extends KolomIsiDiganti {
  produk_toko_id: string;
  kode: string;
  nama: string;
  wajib: boolean;
}

export interface TabelPilihanOpsiProdukToko extends KolomIsiDiganti {
  opsi_id: string;
  kode: string;
  nama: string;
  /** BIGINT dibaca `pg` sebagai teks; `null` = belum diatur Owner. */
  tambahan_rp: ColumnType<string | null, number | null, number | null>;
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
 * Permintaan persetujuan (migrasi 0025; APV-01, APV-02). Kolom salinan hanya ditulis sekali (pemicu menolak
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

/** Langkah persetujuan berurutan (migrasi 0025); `CHECK` menolak pemutus = pemohon (R09). */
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

/** Kotak keluar kejadian untuk notifikasi internal (migrasi 0026); hanya `diproses_pada` yang boleh diisi kemudian. */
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

/** Inquiry atau brief pelanggan (migrasi 0027; F-030). Tidak dihapus; yang tidak jadi dibatalkan. */
export interface TabelInquiry extends KolomStandar {
  nomor: SekaliTulis<string>;
  pelanggan_id: SekaliTulis<string>;
  kanal: string;
  jalur_cetak: boolean;
  jalur_proyek: boolean;
  kebutuhan: string;
  /** Tanggal kalender; baca dengan `to_char` agar tidak bergeser zona waktu. */
  tenggat: ColumnType<Date | null, string | null, string | null>;
  status: ColumnType<"INQUIRY" | "DITAWARKAN" | "DIBATALKAN", "INQUIRY" | undefined, "INQUIRY" | "DITAWARKAN" | "DIBATALKAN">;
}

/** Butir kebutuhan inquiry (migrasi 0027); diganti seluruhnya saat inquiry diubah. */
export interface TabelItemInquiry {
  id: Generated<string>;
  inquiry_id: string;
  urutan: number;
  jalur: "CETAK" | "PROYEK";
  varian_produk_id: string | null;
  kode_produk: string | null;
  kode_varian: string | null;
  deskripsi: string;
  lebar_cm: number | null;
  tinggi_cm: number | null;
  jumlah: number;
  satuan: string;
  catatan: string | null;
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

export type StatusSurveiDb = "TERJADWAL" | "DITUGASKAN" | "SELESAI";

/** Survei lokasi Jalur Proyek, satu per inquiry (migrasi 0027; PSN-10). `NUMERIC` dibaca sebagai teks. */
export interface TabelSurveiLokasi extends KolomStandar {
  inquiry_id: string;
  alamat: string;
  tautan_maps: string | null;
  lintang: ColumnType<string | null, number | null, number | null>;
  bujur: ColumnType<string | null, number | null, number | null>;
  jadwal: Waktu;
  catatan: string | null;
  status: ColumnType<StatusSurveiDb, StatusSurveiDb | undefined, StatusSurveiDb>;
  petugas_id: string | null;
  ditugaskan_oleh: string | null;
  ditugaskan_pada: Waktu | null;
  hasil_ukur: string | null;
  selesai_pada: Waktu | null;
}

/** Uang `BIGINT`: dibaca driver pg sebagai teks, ditulis sebagai angka bulat. */
type RupiahDb = ColumnType<string, number, number>;
type TanggalDb = ColumnType<Date | null, string | null, string | null>;

/** Kepala penawaran, satu per inquiry (migrasi 0028; F-031). Tidak dihapus. */
export interface TabelPenawaran extends KolomStandar {
  nomor: SekaliTulis<string>;
  inquiry_id: SekaliTulis<string>;
  pelanggan_id: SekaliTulis<string>;
}

export type StatusVersiPenawaranDb = "DRAF" | "TERKIRIM" | "DISETUJUI" | "DITOLAK" | "KEDALUWARSA";

/** Satu versi penawaran (migrasi 0028). Selain `DRAF` isinya terkunci pemicu (PNW-04). `versi` = penguncian optimis. */
export interface TabelVersiPenawaran extends KolomStandar {
  penawaran_id: SekaliTulis<string>;
  nomor_versi: SekaliTulis<number>;
  status: ColumnType<StatusVersiPenawaranDb, StatusVersiPenawaranDb | undefined, StatusVersiPenawaranDb>;
  subtotal_rp: RupiahDb;
  diskon_jenis: "NOMINAL" | "PERSEN" | null;
  diskon_bp: number | null;
  diskon_rp: ColumnType<string | null, number | null, number | null>;
  diskon_alasan: string | null;
  total_rp: RupiahDb;
  berlaku_sampai: TanggalDb;
  estimasi_pengerjaan: string | null;
  jatah_revisi: number | null;
  pengecualian: string | null;
  garansi: string | null;
  ketentuan_pembatalan: string | null;
  catatan: string | null;
  persetujuan_diskon_id: string | null;
  terkirim_pada: Waktu | null;
  terkirim_oleh: string | null;
  diingatkan_pada: Waktu | null;
}

/** Baris penawaran dengan salinan deskripsi, spesifikasi, dan harga (migrasi 0028). */
export interface TabelItemPenawaran {
  id: Generated<string>;
  versi_penawaran_id: string;
  urutan: number;
  item_inquiry_id: string | null;
  jalur: "CETAK" | "PROYEK";
  varian_produk_id: string | null;
  kode_produk: string | null;
  kode_varian: string | null;
  deskripsi: string;
  spesifikasi: string | null;
  lebar_cm: number | null;
  tinggi_cm: number | null;
  jumlah: number;
  satuan: string;
  harga_satuan_rp: RupiahDb;
  subtotal_rp: RupiahDb;
  sumber_harga: "KATALOG" | "MANUAL";
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

/** Biaya tambahan penawaran, misalnya pemasangan (migrasi 0028). */
export interface TabelBiayaPenawaran {
  id: Generated<string>;
  versi_penawaran_id: string;
  urutan: number;
  deskripsi: string;
  nominal_rp: RupiahDb;
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

/** Termin pembayaran penawaran; total 10.000 bp dijaga pemicu tertunda (migrasi 0028; PNW-05). */
export interface TabelTerminPenawaran {
  id: Generated<string>;
  versi_penawaran_id: string;
  urutan: number;
  nama: string;
  persen_bp: number;
  nominal_rp: RupiahDb;
  syarat: string | null;
  wajib_foto_bukti: boolean;
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

/** Tautan pelanggan berkode acak; disimpan hash dan salinan terenkripsi (migrasi 0030; TTS-01, TTS-06). */
export interface TabelTautanPelanggan extends KolomStandar {
  jenis: SekaliTulis<JenisTautanPelangganDb>;
  penawaran_id: SekaliTulis<string | null, string | null | undefined>;
  /** Pesanan tujuan tautan unggah berkas (migrasi 0038, TASK-050). */
  pesanan_id: SekaliTulis<string | null, string | null | undefined>;
  kode_hash: SekaliTulis<Buffer>;
  kode_terenkripsi: SekaliTulis<Buffer | null>;
  dicabut_pada: Waktu | null;
  dicabut_oleh: string | null;
  alasan_cabut: string | null;
}

export type JenisTautanPelangganDb = "PENAWARAN" | "UNGGAH_BERKAS" | "DESAIN" | "STATUS";

export type JenisBerkasDb = "FILE_PELANGGAN" | "FOTO_PROGRES_SPK" | "DRAF_DESAIN" | "FOTO_QC" | "FOTO_SERAH_TERIMA" | "TANDA_TANGAN";
export type TipeBerkasDb = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

/** Berkas tersimpan (migrasi 0038, TASK-050); append-only, isi berkas di penyimpanan berkas. */
export interface TabelBerkas {
  id: Generated<string>;
  jenis: JenisBerkasDb;
  pesanan_id: string | null;
  nama_asli: string;
  tipe: TipeBerkasDb;
  /** BIGINT dibaca driver `pg` sebagai teks. */
  ukuran_byte: ColumnType<string, number, never>;
  hash_sha256: Buffer;
  kunci_simpan: string;
  tautan_id: string | null;
  alamat_ip: string | null;
  perangkat: string | null;
  dibuat_pada: WaktuBawaan;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: string | null;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

/** Keputusan pelanggan atas satu versi penawaran; append-only (migrasi 0030; TTS-04). */
export interface TabelKeputusanPenawaran {
  id: Generated<string>;
  versi_penawaran_id: string;
  tautan_id: string;
  keputusan: "SETUJU" | "TOLAK";
  alasan: string | null;
  alamat_ip: string;
  perangkat: string | null;
  dibuat_pada: WaktuBawaan;
}

export type JenisInvoiceDb = "DP" | "TERMIN" | "PELUNASAN";
export type StatusInvoiceDb = "DRAF" | "TERBIT" | "SEBAGIAN_DIBAYAR" | "LUNAS" | "VOID";

/** Invoice per termin penawaran (migrasi 0032); terkunci setelah terbit. */
export interface TabelInvoice extends KolomStandar {
  nomor: string | null;
  jenis: SekaliTulis<JenisInvoiceDb>;
  status: ColumnType<StatusInvoiceDb, StatusInvoiceDb | undefined, StatusInvoiceDb>;
  penawaran_id: SekaliTulis<string>;
  versi_penawaran_id: SekaliTulis<string>;
  termin_penawaran_id: SekaliTulis<string>;
  pelanggan_id: SekaliTulis<string>;
  nama_pelanggan: SekaliTulis<string>;
  whatsapp_pelanggan: SekaliTulis<string | null>;
  termin_urutan: SekaliTulis<number>;
  termin_nama: SekaliTulis<string>;
  termin_persen_bp: SekaliTulis<number>;
  nominal_rp: ColumnType<string, number, never>;
  total_pekerjaan_rp: ColumnType<string, number, never>;
  termin_sebelumnya_rp: ColumnType<string, number, never>;
  ketentuan_pembatalan: SekaliTulis<string | null>;
  jatuh_tempo: TanggalDb;
  catatan: string | null;
  rekening_resmi: string | null;
  terbit_pada: Waktu | null;
  terbit_oleh: string | null;
  void_alasan: string | null;
  void_persetujuan_id: string | null;
  void_dasar: "DRAF" | "OWNER" | "PERSETUJUAN" | null;
  void_pada: Waktu | null;
  void_oleh: string | null;
}

/** Rincian tagihan invoice (salinan); hanya ditulis selama draf (migrasi 0032). */
export interface TabelItemInvoice {
  id: Generated<string>;
  invoice_id: string;
  urutan: number;
  deskripsi: string;
  nominal_rp: RupiahDb;
  dibuat_pada: WaktuBawaan;
  dibuat_oleh: string | null;
}

/** Uang masuk tanpa keterangan pesanan (kasus 7); nilainya terkunci (migrasi 0033). */
export interface TabelDanaBelumTeridentifikasi {
  id: Generated<string>;
  metode: SekaliTulis<"TRANSFER" | "QRIS">;
  nominal_rp: SekaliTulis<string, number>;
  tanggal_dana: SekaliTulis<Date, string>;
  rekening_tujuan_kode: SekaliTulis<"TRANSFER" | "QRIS">;
  rekening_tujuan_label: SekaliTulis<string>;
  nama_pengirim: SekaliTulis<string | null>;
  catatan: SekaliTulis<string | null>;
  dicatat_oleh: SekaliTulis<string>;
  dicatat_pada: SekaliTulis<Date, Date | string>;
  dibuat_pada: WaktuBawaan;
  diubah_pada: WaktuBawaan;
  versi: Generated<number>;
}

/** Bagian pembayaran yang menutup satu invoice; hanya bisa ditambah (migrasi 0033, R16). */
export interface TabelAlokasiPembayaran {
  id: Generated<string>;
  pembayaran_id: SekaliTulis<string>;
  invoice_id: SekaliTulis<string>;
  nominal_rp: SekaliTulis<string, number>;
  dibuat_oleh: SekaliTulis<string | null>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
}

// ---------------------------------------------------------------------------------------------
// SPK dan antrean produksi (migrasi 0040; TASK-052)
// ---------------------------------------------------------------------------------------------

export type StatusSpkDb = "SIAP_DIKERJAKAN" | "DIKERJAKAN" | "TERTAHAN" | "SELESAI";
export type StatusTahapSpkDb = "BELUM" | "DIKERJAKAN" | "SELESAI";
export type JenisLogProduksiDb = "TAHAP_MULAI" | "TAHAP_SELESAI" | "KENDALA" | "KLARIFIKASI" | "JAWABAN";
export interface ButirSpesifikasiSpk {
  label: string;
  nilai: string;
}
export interface LokasiSpk {
  alamat: string;
  lintang: number | null;
  bujur: number | null;
}

/** SPK satu per pekerjaan; salinan saat terbit terkunci trigger `spk_jaga`. */
export interface TabelSpk {
  id: Generated<string>;
  nomor: SekaliTulis<string>;
  pesanan_id: SekaliTulis<string>;
  pekerjaan_id: SekaliTulis<string>;
  jalur: SekaliTulis<JalurPekerjaanDb>;
  status: ColumnType<StatusSpkDb, StatusSpkDb | undefined, StatusSpkDb>;
  status_sebelum_tertahan: ColumnType<"SIAP_DIKERJAKAN" | "DIKERJAKAN" | null, never, "SIAP_DIKERJAKAN" | "DIKERJAKAN" | null>;
  spesifikasi: SekaliTulis<ButirSpesifikasiSpk[], string>;
  catatan: SekaliTulis<string | null, string | null | undefined>;
  /** Dibaca sebagai teks `YYYY-MM-DD`. */
  tenggat: SekaliTulis<string | null, string | null | undefined>;
  lokasi: SekaliTulis<LokasiSpk | null, string | null | undefined>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: SekaliTulis<string>;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

export interface TabelPenanggungJawabSpk {
  spk_id: SekaliTulis<string>;
  pengguna_id: SekaliTulis<string>;
  urutan: SekaliTulis<number>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  dibuat_oleh: SekaliTulis<string>;
}

export interface TabelTahapSpk {
  id: Generated<string>;
  spk_id: SekaliTulis<string>;
  urutan: SekaliTulis<number>;
  nama: SekaliTulis<string>;
  status: ColumnType<StatusTahapSpkDb, StatusTahapSpkDb | undefined, StatusTahapSpkDb>;
  mulai_pada: WaktuNull;
  selesai_pada: WaktuNull;
  oleh: string | null;
}

/** Catatan produksi append-only (migrasi 0040). */
export interface TabelLogProduksi {
  id: Generated<string>;
  spk_id: SekaliTulis<string>;
  jenis: SekaliTulis<JenisLogProduksiDb>;
  tahap_id: SekaliTulis<string | null, string | null | undefined>;
  catatan: SekaliTulis<string | null, string | null | undefined>;
  merujuk_id: SekaliTulis<string | null, string | null | undefined>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Foto progres append-only; isinya di `berkas` jenis `FOTO_PROGRES_SPK`. */
export interface TabelFotoProgres {
  id: Generated<string>;
  spk_id: SekaliTulis<string>;
  berkas_id: SekaliTulis<string>;
  tahap_id: SekaliTulis<string | null, string | null | undefined>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  dibuat_oleh: SekaliTulis<string>;
}

export type StatusDesainDb = "DIKERJAKAN" | "MENUNGGU_PERSETUJUAN" | "REVISI_DIMINTA" | "DISETUJUI" | "FINAL";
export type StatusVersiDesainDb = "DRAF" | "MENUNGGU_PERSETUJUAN" | "REVISI_DIMINTA" | "DISETUJUI";

/** Butir cek siap cetak yang dicentang (DSN-05), disalin saat desain final. */
export interface ButirCekSiapCetak {
  kode: string;
  label: string;
  keterangan: string | null;
}

/** Pekerjaan desain per pekerjaan pesanan (migrasi 0041). */
export interface TabelPekerjaanDesain {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  pekerjaan_id: SekaliTulis<string>;
  jalur: SekaliTulis<JalurPekerjaanDb>;
  status: ColumnType<StatusDesainDb, StatusDesainDb | undefined, StatusDesainDb>;
  desainer_id: string | null;
  cek_siap_cetak: ColumnType<ButirCekSiapCetak[] | null, never, string | null>;
  cek_oleh: ColumnType<string | null, never, string | null>;
  cek_pada: ColumnType<Date | null, never, Date | null>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: SekaliTulis<string>;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

/** Versi draf desain bernomor (migrasi 0041). */
export interface TabelVersiDesain {
  id: Generated<string>;
  desain_id: SekaliTulis<string>;
  nomor: SekaliTulis<number>;
  status: ColumnType<StatusVersiDesainDb, StatusVersiDesainDb | undefined, StatusVersiDesainDb>;
  catatan_desainer: string | null;
  jumlah_berkas_direncanakan: number;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  dibuat_oleh: SekaliTulis<string>;
  dikirim_pada: ColumnType<Date | null, never, Date | null>;
  diputuskan_pada: ColumnType<Date | null, never, Date | null>;
}

/** Berkas draf per versi desain (migrasi 0041), append-only. */
export interface TabelBerkasVersiDesain {
  versi_id: SekaliTulis<string>;
  berkas_id: SekaliTulis<string>;
  urutan: SekaliTulis<number>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  dibuat_oleh: SekaliTulis<string>;
}

/** Keputusan pelanggan atas versi desain di tautan (migrasi 0041; DSN-04), append-only. */
export interface TabelKeputusanDesain {
  id: Generated<string>;
  versi_id: SekaliTulis<string>;
  keputusan: SekaliTulis<"SETUJU" | "REVISI">;
  catatan: SekaliTulis<string | null, string | null | undefined>;
  tautan_id: SekaliTulis<string>;
  alamat_ip: SekaliTulis<string>;
  perangkat: SekaliTulis<string | null, string | null | undefined>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

export type KelompokQcDb = "UKURAN" | "BAHAN" | "WARNA" | "FINISHING" | "KONSTRUKSI" | "FUNGSI" | "JUMLAH" | "KEBERSIHAN_KEMASAN";
export type StatusQcDb = "MENUNGGU" | "PERBAIKAN" | "MENUNGGU_KEPUTUSAN" | "LULUS";
export type HasilQcDb = "LULUS" | "PERBAIKAN" | "TOLAK";

/** Templat checklist QC per jalur atau per produk (QC-01, TASK-053, N72). */
export interface TabelTemplatQc {
  id: Generated<string>;
  nama: string;
  jalur: JalurPekerjaanDb;
  produk_id: string | null;
  aktif: Generated<boolean>;
  dibuat_pada: WaktuBawaan;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: string | null;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

export interface TabelButirTemplatQc {
  id: Generated<string>;
  templat_id: string;
  urutan: number;
  kelompok: KelompokQcDb;
  nama: string;
  acuan: string | null;
}

/** Satu pemeriksaan QC per pekerjaan; putaran naik setiap kali kembali dari perbaikan. */
export interface TabelPemeriksaanQc {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  pekerjaan_id: SekaliTulis<string>;
  spk_id: SekaliTulis<string>;
  templat_id: SekaliTulis<string>;
  jalur: SekaliTulis<JalurPekerjaanDb>;
  status: ColumnType<StatusQcDb, StatusQcDb | undefined, StatusQcDb>;
  putaran: ColumnType<number, number | undefined, number>;
  foto_wajib: SekaliTulis<boolean>;
  pemeriksa_id: string;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: SekaliTulis<string>;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

/** Salinan butir templat saat pemeriksaan dibuat; append-only. */
export interface TabelButirQc {
  id: Generated<string>;
  qc_id: SekaliTulis<string>;
  urutan: SekaliTulis<number>;
  kelompok: SekaliTulis<KelompokQcDb>;
  nama: SekaliTulis<string>;
  acuan: SekaliTulis<string>;
}

export interface CatatanButirQc {
  butirId: string;
  catatan: string;
}

/** Hasil satu putaran QC; append-only. */
export interface TabelHasilQc {
  id: Generated<string>;
  qc_id: SekaliTulis<string>;
  putaran: SekaliTulis<number>;
  hasil: SekaliTulis<HasilQcDb>;
  alasan: SekaliTulis<string | null, string | null | undefined>;
  penanggung_jawab_id: SekaliTulis<string | null, string | null | undefined>;
  butir_tidak_sesuai: SekaliTulis<CatatanButirQc[], string>;
  persetujuan_id: SekaliTulis<string | null, string | null | undefined>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Foto bukti QC per putaran (QC-04); append-only. */
export interface TabelFotoQc {
  id: Generated<string>;
  qc_id: SekaliTulis<string>;
  berkas_id: SekaliTulis<string>;
  putaran: SekaliTulis<number>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

export type StatusSerahTerimaDb = "MENUNGGU" | "SEBAGIAN" | "SELESAI";
export type CaraSerahTerimaDb = "AMBIL_DI_TOKO" | "EKSPEDISI" | "INSTALASI";
export type JenisFotoSerahTerimaDb = "BARANG" | "SEBELUM" | "SESUDAH";

/** Satu serah terima per pekerjaan yang lulus QC (migrasi 0044; SRT-01 sampai SRT-05). */
export interface TabelSerahTerima {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  pekerjaan_id: SekaliTulis<string>;
  spk_id: SekaliTulis<string>;
  jalur: SekaliTulis<JalurPekerjaanDb>;
  status: ColumnType<StatusSerahTerimaDb, StatusSerahTerimaDb | undefined, StatusSerahTerimaDb>;
  penanggung_jawab_id: string;
  jadwal_instalasi: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
  diubah_pada: WaktuBawaan;
  dibuat_oleh: SekaliTulis<string>;
  diubah_oleh: string | null;
  versi: Generated<number>;
}

/** Satu kali penyerahan barang; append-only. */
export interface TabelPenyerahan {
  id: Generated<string>;
  serah_terima_id: SekaliTulis<string>;
  cara: SekaliTulis<CaraSerahTerimaDb>;
  nomor_resi: SekaliTulis<string | null>;
  kurir: SekaliTulis<string | null>;
  kondisi: SekaliTulis<"BAIK" | "ADA_CATATAN">;
  catatan_kondisi: SekaliTulis<string | null>;
  nama_penerima: SekaliTulis<string>;
  tanda_tangan_berkas_id: SekaliTulis<string>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Jumlah per item pesanan pada satu penyerahan; append-only. */
export interface TabelItemSerahTerima {
  id: Generated<string>;
  penyerahan_id: SekaliTulis<string>;
  item_pesanan_id: SekaliTulis<string>;
  jumlah: SekaliTulis<number>;
}

/** Foto barang, sebelum, atau sesudah instalasi; `penyerahan_id` diisi sekali saat dipakai. */
export interface TabelFotoSerahTerima {
  id: Generated<string>;
  serah_terima_id: SekaliTulis<string>;
  berkas_id: SekaliTulis<string>;
  jenis: SekaliTulis<JenisFotoSerahTerimaDb>;
  penyerahan_id: ColumnType<string | null, string | null | undefined, string>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Salinan lokasi dan jadwal saat instalasi dicatat; append-only. `NUMERIC` dibaca sebagai teks. */
export interface TabelLogInstalasi {
  id: Generated<string>;
  penyerahan_id: SekaliTulis<string>;
  alamat: SekaliTulis<string | null>;
  lintang: SekaliTulis<string | null, number | null>;
  bujur: SekaliTulis<string | null, number | null>;
  jadwal: SekaliTulis<Date | null, Date | string | null>;
  jumlah_foto_sebelum: SekaliTulis<number>;
  jumlah_foto_sesudah: SekaliTulis<number>;
  oleh: SekaliTulis<string>;
  pada: SekaliTulis<Date, Date | string | undefined>;
}

/** Garansi mulai hari serah terima; `berakhir` kosong selama lama garansi belum diatur. Append-only. */
export interface TabelGaransi {
  id: Generated<string>;
  pesanan_id: SekaliTulis<string>;
  penyerahan_id: SekaliTulis<string>;
  ketentuan: SekaliTulis<string>;
  mulai: SekaliTulis<Date, string>;
  berakhir: SekaliTulis<Date | null, string | null | undefined>;
  dibuat_pada: SekaliTulis<Date, Date | string | undefined>;
}

export interface Basisdata {
  mutasi_bahan: {id:Generated<string>; bahan_id:string;pemasok_id:string|null;jumlah_mili:string;harga_rp:string|null;referensi:string;balik_id:string|null;dibuat_oleh:string;dibuat_pada:WaktuBawaan};
  tarif_segmen: {id:Generated<string>;varian_id:string;segmen:string;minimum:number;harga_rp:string|null;dibuat_oleh:string;dibuat_pada:WaktuBawaan};
  referensi_master: { nomor_wa: string|null; id: Generated<string>; jenis: string; nama: string; jalur: string; induk: Generated<string>; aktif: Generated<boolean> };
  versi_bom: { id: Generated<string>; produk_id: string; nomor_versi: number; isi: unknown; dibuat_oleh: string; dibuat_pada: WaktuBawaan; disetujui_oleh: string | null; disetujui_pada: Waktu | null };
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
  kunci_idempotensi: TabelKunciIdempotensi;
  produk: TabelProduk;
  varian_produk: TabelVarianProduk;
  konfirmasi_produk: TabelKonfirmasiProduk;
  daftar_harga: TabelDaftarHarga;
  item_daftar_harga: TabelItemDaftarHarga;
  pelanggan: TabelPelanggan;
  alamat_pelanggan: TabelAlamatPelanggan;
  izin_pelanggan: TabelIzinPelanggan;
  saldo_pelanggan: TabelSaldoPelanggan;
  penghitung_dokumen: TabelPenghitungDokumen;
  sesi_kasir: TabelSesiKasir;
  pesanan: TabelPesanan;
  item_pesanan: TabelItemPesanan;
  riwayat_tahap_pesanan: TabelRiwayatTahapPesanan;
  pekerjaan: TabelPekerjaan;
  transisi_status_pesanan: TabelTransisiStatusPesanan;
  riwayat_status_pesanan: TabelRiwayatStatusPesanan;
  pengajuan_void_kasir: TabelPengajuanVoidKasir;
  pembayaran: TabelPembayaran;
  refund: TabelRefund;
  pembatalan_pesanan: TabelPembatalanPesanan;
  perubahan_order: TabelPerubahanOrder;
  pengaturan_toko: TabelPengaturanToko;
  riwayat_pengaturan_toko: TabelRiwayatPengaturanToko;
  produk_toko: TabelProdukToko;
  foto_produk_toko: TabelFotoProdukToko;
  opsi_produk_toko: TabelOpsiProdukToko;
  pilihan_opsi_produk_toko: TabelPilihanOpsiProdukToko;
  persetujuan: TabelPersetujuan;
  langkah_persetujuan: TabelLangkahPersetujuan;
  kejadian: TabelKejadian;
  inquiry: TabelInquiry;
  item_inquiry: TabelItemInquiry;
  survei_lokasi: TabelSurveiLokasi;
  penawaran: TabelPenawaran;
  versi_penawaran: TabelVersiPenawaran;
  item_penawaran: TabelItemPenawaran;
  biaya_penawaran: TabelBiayaPenawaran;
  termin_penawaran: TabelTerminPenawaran;
  tautan_pelanggan: TabelTautanPelanggan;
  berkas: TabelBerkas;
  spk: TabelSpk;
  penanggung_jawab_spk: TabelPenanggungJawabSpk;
  tahap_spk: TabelTahapSpk;
  log_produksi: TabelLogProduksi;
  foto_progres: TabelFotoProgres;
  pekerjaan_desain: TabelPekerjaanDesain;
  versi_desain: TabelVersiDesain;
  berkas_versi_desain: TabelBerkasVersiDesain;
  keputusan_desain: TabelKeputusanDesain;
  templat_qc: TabelTemplatQc;
  butir_templat_qc: TabelButirTemplatQc;
  pemeriksaan_qc: TabelPemeriksaanQc;
  butir_qc: TabelButirQc;
  hasil_qc: TabelHasilQc;
  foto_qc: TabelFotoQc;
  serah_terima: TabelSerahTerima;
  penyerahan: TabelPenyerahan;
  item_serah_terima: TabelItemSerahTerima;
  foto_serah_terima: TabelFotoSerahTerima;
  log_instalasi: TabelLogInstalasi;
  garansi: TabelGaransi;
  keputusan_penawaran: TabelKeputusanPenawaran;
  invoice: TabelInvoice;
  item_invoice: TabelItemInvoice;
  dana_belum_teridentifikasi: TabelDanaBelumTeridentifikasi;
  alokasi_pembayaran: TabelAlokasiPembayaran;
}
