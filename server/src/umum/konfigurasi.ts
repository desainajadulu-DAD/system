import { z } from "zod";

/** Galat saat variabel lingkungan tidak lengkap atau tidak valid. Pesan tidak memuat nilai variabel. */
export class GalatKonfigurasi extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = "GalatKonfigurasi";
  }
}

const urlPostgres = z
  .string({ error: "wajib diisi" })
  .min(1, { error: "wajib diisi" })
  .refine((nilai) => /^postgres(ql)?:\/\//.test(nilai), {
    error: "harus berupa URL PostgreSQL (postgres://...)",
  });

const skemaKonfigurasi = z.object({
  DATABASE_URL: urlPostgres,
  DB_POOL_MAKS: z.coerce
    .number({ error: "harus berupa angka" })
    .int({ error: "harus bilangan bulat" })
    .min(1, { error: "minimal 1" })
    .max(50, { error: "maksimal 50" })
    .default(5),
  /** Masa berlaku sesi login dalam hari (keputusan N12: 30 hari, bisa disetel). */
  SESI_MASA_BERLAKU_HARI: z.coerce
    .number({ error: "harus berupa angka" })
    .int({ error: "harus bilangan bulat" })
    .min(1, { error: "minimal 1" })
    .max(365, { error: "maksimal 365" })
    .default(30),
});

const skemaKonfigurasiMigrasi = z.object({
  MIGRASI_DATABASE_URL: urlPostgres,
});

export interface Konfigurasi {
  databaseUrl: string;
  dbPoolMaks: number;
  masaSesiHari: number;
}

export interface KonfigurasiMigrasi {
  migrasiDatabaseUrl: string;
}

type SumberEnv = Record<string, string | undefined>;

function uraikan<T>(skema: z.ZodType<T>, env: SumberEnv): T {
  const hasil = skema.safeParse(env);
  if (!hasil.success) {
    // Hanya nama variabel dan alasan; nilai (bisa berisi sandi) tidak pernah ditampilkan.
    const rincian = hasil.error.issues
      .map((isu) => `${isu.path.map(String).join(".")} ${isu.message}`)
      .join("; ");
    throw new GalatKonfigurasi(`Konfigurasi server tidak valid: ${rincian}.`);
  }
  return hasil.data;
}

/** Konfigurasi server dari variabel lingkungan, divalidasi Zod. */
export function bacaKonfigurasi(env: SumberEnv = process.env): Konfigurasi {
  const data = uraikan(skemaKonfigurasi, env);
  return {
    databaseUrl: data.DATABASE_URL,
    dbPoolMaks: data.DB_POOL_MAKS,
    masaSesiHari: data.SESI_MASA_BERLAKU_HARI,
  };
}

/**
 * Kunci AES-256 untuk rahasia TOTP verifikasi dua langkah (TASK-012), dari `DUA_LANGKAH_KUNCI`:
 * 32 byte acak dalam base64, misalnya hasil `openssl rand -base64 32`. Hanya dibaca endpoint dua langkah,
 * sehingga server lain tetap berjalan walau kunci belum diisi. Kunci yang hilang atau diganti membuat
 * semua pendaftaran TOTP tidak bisa dibuka lagi, jadi simpan cadangannya bersama rahasia server lain.
 */
export function bacaKunciDuaLangkah(env: SumberEnv = process.env): Buffer {
  const nilai = env.DUA_LANGKAH_KUNCI?.trim() ?? "";
  if (nilai === "") throw new GalatKonfigurasi("Konfigurasi server tidak valid: DUA_LANGKAH_KUNCI wajib diisi.");
  const kunci = Buffer.from(nilai, "base64");
  if (kunci.length !== 32 || kunci.toString("base64") !== nilai) {
    throw new GalatKonfigurasi(
      "Konfigurasi server tidak valid: DUA_LANGKAH_KUNCI harus 32 byte acak dalam base64 (contoh: `openssl rand -base64 32`).",
    );
  }
  return kunci;
}

/** Konfigurasi khusus perintah migrasi (role pemilik skema). */
export function bacaKonfigurasiMigrasi(env: SumberEnv = process.env): KonfigurasiMigrasi {
  return { migrasiDatabaseUrl: uraikan(skemaKonfigurasiMigrasi, env).MIGRASI_DATABASE_URL };
}
