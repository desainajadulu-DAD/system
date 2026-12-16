import { ZodError, type ZodType } from "zod";

/**
 * Katalog galat API (PRD 8.4). `kode` untuk program, `pesan` untuk pengguna dalam bahasa Indonesia.
 * Kode baru ditambahkan di sini bersama task yang membutuhkannya.
 */
const KATALOG_GALAT = {
  VALIDASI_GAGAL: { status: 400, pesan: "Data yang dikirim tidak valid." },
  BASIS_DATA_TIDAK_TERSEDIA: {
    status: 503,
    pesan: "Basis data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.",
  },
  GALAT_INTERNAL: { status: 500, pesan: "Terjadi kesalahan di server. Coba lagi beberapa saat lagi." },

  // Akun dan sesi (AKS-02 sampai AKS-07, TASK-017).
  KREDENSIAL_SALAH: { status: 401, pesan: "Nomor HP atau kata sandi salah." },
  AKUN_TERKUNCI: {
    status: 423,
    pesan: "Akun terkunci 15 menit karena 5 kali gagal masuk berturut-turut. Coba lagi nanti atau hubungi Owner.",
  },
  AKUN_DIBLOKIR: { status: 403, pesan: "Akun Anda diblokir. Hubungi Owner." },
  AKUN_NONAKTIF: { status: 403, pesan: "Akun Anda sudah dinonaktifkan. Hubungi Owner." },
  KODE_VERIFIKASI_SALAH: {
    status: 401,
    pesan: "Kode verifikasi salah. Periksa kode di aplikasi autentikator lalu coba lagi.",
  },
  DUA_LANGKAH_BELUM_AKTIF: {
    status: 409,
    pesan: "Aplikasi autentikator belum didaftarkan. Pindai kode QR pendaftaran dulu.",
  },
  DUA_LANGKAH_SUDAH_AKTIF: {
    status: 409,
    pesan: "Verifikasi dua langkah akun ini sudah aktif. Masukkan kode dari aplikasi autentikator.",
  },
  TANTANGAN_KEDALUWARSA: { status: 401, pesan: "Waktu verifikasi habis. Silakan masuk lagi." },
  SESI_KEDALUWARSA: { status: 401, pesan: "Sesi Anda sudah berakhir. Silakan masuk lagi." },
  SESI_DICABUT: {
    status: 401,
    pesan: "Sesi Anda di HP ini dicabut oleh Owner. Silakan masuk lagi atau hubungi Owner.",
  },

  // Pengguna, pengaturan, dan persetujuan (AKS-04, AKS-05, PGT-01, APV-02, TASK-018).
  AKSES_DITOLAK: { status: 403, pesan: "Peran Anda tidak boleh membuka atau mengubah data ini." },
  TIDAK_DITEMUKAN: { status: 404, pesan: "Data yang dicari tidak ditemukan." },
  NOMOR_HP_SUDAH_DIPAKAI: {
    status: 409,
    pesan: "Nomor HP ini sudah dipakai akun lain. Satu nomor HP hanya untuk satu akun.",
  },
  TIDAK_BOLEH_AKUN_SENDIRI: {
    status: 409,
    pesan: "Anda tidak bisa memblokir, menonaktifkan, atau mengubah peran akun Anda sendiri.",
  },
  STATUS_AKUN_TIDAK_SESUAI: { status: 409, pesan: "Status akun saat ini tidak memungkinkan tindakan ini." },

  // Pelanggan (PLG-02, TASK-025a).
  NOMOR_WA_SUDAH_TERDAFTAR: {
    status: 409,
    pesan: "Nomor WhatsApp ini sudah terdaftar atas pelanggan lain. Buka data pelanggan yang lama.",
  },
  // Antrean persetujuan untuk modul pemanggil (APV-01, TASK-016): pesan spesifik menyebut nomor permintaannya.
  PERSETUJUAN_BELUM_DISETUJUI: {
    status: 409,
    pesan: "Tindakan ini menunggu persetujuan. Lanjutkan setelah permintaannya disetujui.",
  },
  PERSETUJUAN_SUDAH_DIAJUKAN: {
    status: 409,
    pesan: "Permintaan persetujuan untuk data ini masih menunggu keputusan.",
  },
  PERSETUJUAN_SUDAH_DIPUTUSKAN: { status: 409, pesan: "Permintaan ini sudah diputuskan sebelumnya." },
  TIDAK_BOLEH_MENYETUJUI_SENDIRI: {
    status: 403,
    pesan: "Anda tidak bisa memutuskan permintaan yang Anda ajukan sendiri.",
  },
  KASIR_BELUM_DIBUKA: { status: 409, pesan: "Kasir belum dibuka. Buka kasir dengan saldo awal dulu." },
  KASIR_SUDAH_DIBUKA: { status: 409, pesan: "Kasir sudah dibuka. Tutup kasir yang sedang berjalan dulu." },
  SESI_KASIR_SUDAH_DITUTUP: { status: 409, pesan: "Sesi kasir ini sudah ditutup dan tidak bisa diubah." },
  // Void kasir (TASK-117, N21).
  VOID_TIDAK_BISA_DIAJUKAN: {
    status: 409,
    pesan: "Transaksi ini sudah dibatalkan atau void-nya masih menunggu keputusan.",
  },
  PESANAN_SUDAH_BERUBAH: {
    status: 409,
    pesan: "Pesanan ini sudah diubah orang lain. Muat ulang antrean lalu coba lagi.",
  },

  // Toko online (TASK-130, docs/toko-online.md).
  PRODUK_TIDAK_BISA_DIBELI: {
    status: 409,
    pesan: "Produk ini belum bisa dibeli langsung. Silakan minta penawaran.",
  },
  CHECKOUT_TERTUTUP: {
    status: 409,
    pesan: "Pembayaran online belum dibuka. Hubungi DAD lewat WhatsApp untuk memesan.",
  },
  PEMBAYARAN_SUDAH_DIVERIFIKASI: {
    status: 409,
    pesan: "Pembayaran pesanan ini sudah diverifikasi staf. Bukti baru tidak diperlukan.",
  },
  PENAWARAN_KEDALUWARSA: {
    status: 409,
    pesan: "Masa berlaku penawaran ini sudah habis. Minta penawaran baru lewat DAD.",
  },
  PENAWARAN_SUDAH_DIPUTUSKAN: { status: 409, pesan: "Penawaran ini sudah Anda putuskan sebelumnya." },
  // Penawaran staf (TASK-039/TASK-031, PNW-04).
  PENAWARAN_TERKUNCI: {
    status: 409,
    pesan: "Penawaran yang sudah terkirim tidak bisa diubah. Buat versi baru.",
  },
  PENAWARAN_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Penawaran ini sudah diubah orang lain. Muat ulang lalu coba lagi.",
  },
  // Inquiry staf (TASK-030).
  INQUIRY_TERKUNCI: {
    status: 409,
    pesan: "Inquiry yang sudah ditawarkan atau dibatalkan tidak bisa diubah.",
  },
  INQUIRY_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Inquiry ini sudah diubah orang lain. Muat ulang lalu coba lagi.",
  },
  PENAWARAN_BERUBAH: {
    status: 409,
    pesan: "Penawaran sudah direvisi staf. Muat ulang halaman lalu periksa rincian terbaru.",
  },

  // Asisten AI web manajemen (OpenUI, keputusan N22).
  ASISTEN_TIDAK_AKTIF: {
    status: 503,
    pesan: "Asisten AI belum diaktifkan di server ini. Owner perlu mengisi pengaturan asisten.",
  },
  ASISTEN_GAGAL: { status: 502, pesan: "Layanan AI sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi." },

  // Pengaturan sistem (PGT-03, TASK-015): pesan spesifik menyebut nama pengaturan yang kosong.
  PENGATURAN_KOSONG: {
    status: 409,
    pesan: "Pengaturan yang dibutuhkan belum diisi Owner. Isi dulu di menu Pengaturan.",
  },

  // Tautan status pelanggan (TTS-06, TASK-058): batas laju agar kode dan nomor pesanan tidak bisa ditebak.
  TERLALU_BANYAK_PERMINTAAN: {
    status: 429,
    pesan: "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.",
  },

  // Katalog dan harga (MST-03, MST-05, TASK-023).
  PRODUK_BELUM_LENGKAP: {
    status: 409,
    pesan: "Produk belum memenuhi checklist aktivasi. Lengkapi butir yang belum terpenuhi dulu.",
  },
  USULAN_HARGA_MASIH_MENUNGGU: {
    status: 409,
    pesan: "Masih ada usulan harga produk ini yang menunggu keputusan Owner.",
  },
  // Pesanan dua jalur dan mesin status (TASK-040/TASK-034, PSN-02, PSN-04).
  PESANAN_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Pesanan ini sudah diubah orang lain. Muat ulang lalu coba lagi.",
  },
  TRANSISI_TIDAK_SAH: {
    status: 409,
    pesan: "Status pesanan saat ini tidak memungkinkan tindakan ini. Muat ulang lalu periksa statusnya.",
  },
  // Perubahan order (TASK-043b, PSN-06).
  PERUBAHAN_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Permintaan perubahan ini sudah diubah orang lain. Muat ulang lalu coba lagi.",
  },
  PENAWARAN_BELUM_DISETUJUI: {
    status: 409,
    pesan: "Pesanan hanya bisa dibuat dari penawaran yang sudah disetujui pelanggan.",
  },
  PESANAN_SUDAH_ADA: {
    status: 409,
    pesan: "Penawaran ini sudah dibuat menjadi pesanan. Buka pesanannya dari daftar pesanan.",
  },
  DP_BELUM_TERVERIFIKASI: {
    status: 409,
    pesan: "DP belum terverifikasi. Pesanan belum boleh masuk desain atau produksi.",
  },
  PEMBAYARAN_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Pembayaran ini baru saja diubah orang lain. Muat ulang lalu periksa lagi.",
  },
  PEMBAYARAN_SUDAH_DIPUTUSKAN: {
    status: 409,
    pesan: "Pembayaran ini sudah diverifikasi atau ditolak. Keputusan tidak bisa diubah; koreksi lewat pembalik.",
  },
  PENCATAT_TIDAK_BOLEH_VERIFIKASI: {
    status: 403,
    pesan: "Anda yang mencatat pembayaran ini. Verifikasi harus dilakukan orang lain.",
  },
  VERIFIKASI_PERLU_OWNER: {
    status: 403,
    pesan: "Pembayaran yang dicatat Manager hanya bisa diverifikasi Owner.",
  },
  METODE_TIDAK_TERSEDIA: {
    status: 409,
    pesan: "Metode pembayaran ini belum bisa dipakai. Lihat alasannya di formulir.",
  },
  ALOKASI_MELEBIHI_DANA: {
    status: 409,
    pesan: "Total pencocokan melebihi sisa dana. Kurangi nominal salah satu pesanan.",
  },
  DANA_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Dana ini baru saja dicocokkan orang lain. Muat ulang lalu periksa sisanya.",
  },
  PESANAN_TIDAK_MENERIMA_PEMBAYARAN: {
    status: 409,
    pesan: "Pesanan ini sudah dibatalkan, jadi tidak bisa menerima pembayaran.",
  },
  REFUND_MELEBIHI_DANA: {
    status: 409,
    pesan: "Nominal refund melebihi dana terverifikasi pesanan yang belum direfund.",
  },
  REFUND_BELUM_DISETUJUI: {
    status: 409,
    pesan: "Refund belum disetujui Owner. Transfer belum boleh dicatat.",
  },
  // Invoice dan penomoran dokumen (TASK-035; BYR-01, BYR-02, BYR-03).
  INVOICE_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Invoice ini baru saja diubah orang lain. Muat ulang lalu periksa lagi.",
  },
  INVOICE_SUDAH_ADA: {
    status: 409,
    pesan: "Termin ini sudah punya invoice yang belum dibatalkan. Buka invoice yang ada.",
  },
  INVOICE_TIDAK_BISA_TERBIT: {
    status: 409,
    pesan: "Invoice belum bisa diterbitkan. Lihat alasannya di detail invoice.",
  },
  INVOICE_TERKUNCI: {
    status: 409,
    pesan: "Status invoice saat ini tidak memungkinkan tindakan ini. Invoice terbit tidak bisa diubah.",
  },
  BERKAS_TIDAK_DIDUKUNG: {
    status: 415,
    pesan: "Jenis berkas tidak didukung. Kirim foto JPG, PNG, atau WebP.",
  },
  BERKAS_TERLALU_BESAR: {
    status: 413,
    pesan: "Ukuran berkas melebihi batas unggahan.",
  },
  UNGGAHAN_DITUTUP: {
    status: 409,
    pesan: "Tautan ini sudah tidak menerima berkas. Hubungi DAD lewat WhatsApp bila masih ada file yang perlu dikirim.",
  },

  // Desain berversi, jatah revisi, dan cek siap cetak (DSN-02 sampai DSN-05, TASK-055).
  DESAIN_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Pekerjaan desain ini baru saja diubah. Muat ulang lalu coba lagi.",
  },
  REVISI_MELEBIHI_JATAH: {
    status: 409,
    pesan: "Revisi ini melebihi jatah. Tunggu biaya tambahan disetujui pelanggan sebelum dikerjakan.",
  },
  CEK_SIAP_CETAK_BELUM_LENGKAP: {
    status: 409,
    pesan: "Centang semua butir cek file siap cetak dulu.",
  },
  // Keputusan pelanggan di tautan desain (DSN-02, DSN-04, TASK-051).
  DESAIN_BERUBAH: {
    status: 409,
    pesan: "Draf desain sudah berubah atau sudah diputuskan. Muat ulang halaman lalu periksa draf terbaru.",
  },

  // SPK, tahap kerja, kendala, foto progres, dan klarifikasi (SPK-02 sampai SPK-06, TASK-056).
  SPK_SUDAH_DIUBAH: {
    status: 409,
    pesan: "SPK ini baru saja diubah. Muat ulang lalu coba lagi.",
  },
  SPK_TERTAHAN: {
    status: 409,
    pesan: "SPK tertahan sampai klarifikasi dijawab.",
  },

  // QC dengan templat, foto bukti, dan hasil (QC-01 sampai QC-04, TASK-057).
  QC_SUDAH_DIUBAH: {
    status: 409,
    pesan: "QC ini baru saja diubah. Muat ulang lalu coba lagi.",
  },
  QC_FOTO_WAJIB: {
    status: 422,
    pesan: "Ambil minimal satu foto bukti QC dulu.",
  },

  // Serah terima, pengiriman, dan instalasi (SRT-01 sampai SRT-04, TASK-057).
  SERAH_TERIMA_SUDAH_DIUBAH: {
    status: 409,
    pesan: "Serah terima ini baru saja diubah. Muat ulang lalu coba lagi.",
  },
  SERAH_TERIMA_TERKUNCI: {
    status: 409,
    pesan: "Saldo pesanan belum lunas. Serah terima terkunci sampai lunas atau tempo disetujui Owner.",
  },

  // Absensi (F-073, TASK-074 kontrak, TASK-073 server)
  ABSEN_DI_LUAR_AREA: {
    status: 422,
    pesan: "Anda di luar area kerja. Absen ditolak.",
  },
  ABSEN_SUDAH_TERCATAT: {
    status: 409,
    pesan: "Absen ini sudah tercatat hari ini.",
  },
  PRIVASI_ABSENSI_BELUM_DISETUJUI: {
    status: 409,
    pesan: "Setujui pemberitahuan data absensi dulu.",
  },
} as const satisfies Record<string, { status: number; pesan: string }>;

export type KodeGalat = keyof typeof KATALOG_GALAT;

/** Semua kode galat yang dikenal API, untuk skema kontrak dan dokumen OpenAPI. */
export const DAFTAR_KODE_GALAT = Object.keys(KATALOG_GALAT) as [KodeGalat, ...KodeGalat[]];

/** Status HTTP dan pesan bawaan satu kode galat. */
export function entriGalat(kode: KodeGalat): { status: number; pesan: string } {
  return KATALOG_GALAT[kode];
}

/** Bentuk respons galat seragam untuk semua endpoint `/api/v1`. */
export interface ResponsGalat {
  kode: KodeGalat;
  pesan: string;
}

/** Galat yang sudah diketahui dan aman ditampilkan ke pengguna. */
export class GalatAplikasi extends Error {
  readonly kode: KodeGalat;
  readonly pesan: string;
  readonly status: number;

  constructor(kode: KodeGalat, pesan: string, status: number, opsi?: { cause?: unknown }) {
    super(pesan, opsi);
    this.name = "GalatAplikasi";
    this.kode = kode;
    this.pesan = pesan;
    this.status = status;
  }
}

/** Buat galat dari katalog; pesan boleh diganti dengan yang lebih spesifik. */
export function buatGalat(kode: KodeGalat, pesan?: string, opsi?: { cause?: unknown }): GalatAplikasi {
  const entri = KATALOG_GALAT[kode];
  return new GalatAplikasi(kode, pesan ?? entri.pesan, entri.status, opsi);
}

function pesanValidasi(galat: ZodError): string {
  const rincian = galat.issues
    .map((isu) => (isu.path.length > 0 ? `${isu.path.map(String).join(".")}: ${isu.message}` : isu.message))
    .join("; ");
  return `${KATALOG_GALAT.VALIDASI_GAGAL.pesan} ${rincian}`;
}

/** Periksa data dengan skema zod; gagal berarti `GalatAplikasi` `VALIDASI_GAGAL` dengan rincian bidangnya. */
export function validasi<T>(skema: ZodType<T>, data: unknown): T {
  const hasil = skema.safeParse(data);
  if (!hasil.success) throw buatGalat("VALIDASI_GAGAL", pesanValidasi(hasil.error));
  return hasil.data;
}

/**
 * Ubah galat apa pun menjadi respons JSON `{ kode, pesan }`.
 * Galat tak terduga dicatat di log server dan rinciannya tidak dikirim ke klien.
 */
export function responsGalat(galat: unknown): Response {
  let isi: ResponsGalat;
  let status: number;

  if (galat instanceof GalatAplikasi) {
    isi = { kode: galat.kode, pesan: galat.pesan };
    status = galat.status;
  } else if (galat instanceof ZodError) {
    isi = { kode: "VALIDASI_GAGAL", pesan: pesanValidasi(galat) };
    status = KATALOG_GALAT.VALIDASI_GAGAL.status;
  } else {
    console.error("[galat-internal]", galat);
    isi = { kode: "GALAT_INTERNAL", pesan: KATALOG_GALAT.GALAT_INTERNAL.pesan };
    status = KATALOG_GALAT.GALAT_INTERNAL.status;
  }

  return Response.json(isi, { status, headers: { "Cache-Control": "no-store" } });
}
