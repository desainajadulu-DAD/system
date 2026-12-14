import { z } from "zod";
import { DAFTAR_KODE_GALAT, type KodeGalat } from "@/umum/galat";

/**
 * Bentuk kontrak API (alur Frontend → Backend, `docs/alur-pengembangan.md`).
 *
 * Satu kontrak = satu modul di `src/kontrak/<modul>/`, berisi skema Zod permintaan dan respons,
 * kode galat yang mungkin dikembalikan, dan data contoh JSON di `contoh/`.
 * Layar (Android dan web) dibangun dulu dengan data contoh; endpoint server kemudian wajib
 * mengembalikan bentuk yang sama persis.
 */

export type MetodeHttp = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Jenis data contoh: isi permintaan, respons berhasil, atau respons galat `{ kode, pesan }`. */
export type JenisContoh = "permintaan" | "berhasil" | "galat";

export interface ContohEndpoint {
  /** Nama skenario, dipakai repositori palsu untuk memilih contoh (misalnya `sehat`). */
  nama: string;
  jenis: JenisContoh;
  /** Nama berkas di `src/kontrak/<modul>/contoh/`. */
  berkas: string;
  /** Isi berkas yang sudah diimpor; tes memastikan sama dengan berkasnya. */
  data: unknown;
}

export interface KontrakEndpoint<TRespons extends z.ZodType = z.ZodType> {
  /** Nama unik di dalam modul, juga dipakai sebagai `operationId` OpenAPI. */
  id: string;
  metode: MetodeHttp;
  /** Jalur lengkap, misalnya `/api/v1/kesehatan`. */
  jalur: string;
  ringkasan: string;
  /** Skema isi permintaan (JSON). Kosong bila endpoint tidak menerima isi. */
  permintaan?: z.ZodType;
  /**
   * Parameter kueri URL (`?nama=nilai`) untuk endpoint `GET`, misalnya filter pencarian. Semua nilai datang sebagai
   * teks. Contoh `permintaan` untuk endpoint tanpa isi diperiksa dengan skema ini.
   */
  kueri?: z.ZodObject;
  /**
   * Isi permintaan berupa satu berkas biner (misalnya foto bukti transfer), bukan JSON. Tidak boleh bersamaan dengan
   * `permintaan`. Tipe yang diizinkan ditulis di sini; batas ukuran diambil server dari pengaturan unggahan.
   */
  permintaanBerkas?: { tipe: readonly string[]; keterangan: string };
  /** Respons berhasil. */
  respons: { status: number; deskripsi: string; skema: TRespons };
  /** Kode galat yang mungkin dikembalikan; status HTTP diambil dari katalog galat. */
  galat: readonly KodeGalat[];
  contoh: readonly ContohEndpoint[];
}

export interface KontrakModul {
  /** Nama modul, sama dengan nama folder di `src/kontrak/`. */
  modul: string;
  endpoint: readonly KontrakEndpoint[];
}

/** Bentuk respons galat seragam untuk semua endpoint (PRD 8.4). */
export interface ResponsGalatKontrak {
  kode: KodeGalat;
  pesan: string;
}

/** Skema respons galat seragam, dibatasi pada kode yang boleh dikembalikan endpoint. */
export function skemaGalatUntuk(kode: readonly KodeGalat[] = DAFTAR_KODE_GALAT): z.ZodType<ResponsGalatKontrak> {
  return z
    .object({
      kode: z.enum(kode as [KodeGalat, ...KodeGalat[]]),
      pesan: z.string().min(1),
    })
    .strict();
}

function uraikanIsu(galat: z.ZodError): string[] {
  return galat.issues.map((isu) =>
    isu.path.length > 0 ? `${isu.path.map(String).join(".")}: ${isu.message}` : isu.message,
  );
}

/**
 * Periksa satu data contoh terhadap skema kontraknya.
 * Hasil kosong berarti sesuai; selain itu berisi daftar masalah yang bisa dibaca manusia.
 */
export function periksaContoh(endpoint: KontrakEndpoint, jenis: JenisContoh, data: unknown): string[] {
  let skema: z.ZodType;
  if (jenis === "permintaan") {
    const skemaPermintaan = endpoint.permintaan ?? endpoint.kueri;
    if (!skemaPermintaan) {
      return [`Endpoint ${endpoint.id} tidak punya skema permintaan, tetapi ada contoh permintaan.`];
    }
    skema = skemaPermintaan;
  } else if (jenis === "berhasil") {
    skema = endpoint.respons.skema;
  } else {
    if (endpoint.galat.length === 0) {
      return [`Endpoint ${endpoint.id} tidak mendaftarkan kode galat, tetapi ada contoh galat.`];
    }
    skema = skemaGalatUntuk(endpoint.galat);
  }
  const hasil = skema.safeParse(data);
  return hasil.success ? [] : uraikanIsu(hasil.error);
}
