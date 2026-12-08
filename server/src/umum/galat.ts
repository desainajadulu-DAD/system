import { ZodError } from "zod";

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
  TANTANGAN_KEDALUWARSA: { status: 401, pesan: "Waktu verifikasi habis. Silakan masuk lagi." },
  SESI_KEDALUWARSA: { status: 401, pesan: "Sesi Anda sudah berakhir. Silakan masuk lagi." },
  SESI_DICABUT: {
    status: 401,
    pesan: "Sesi Anda di HP ini dicabut oleh Owner. Silakan masuk lagi atau hubungi Owner.",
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
