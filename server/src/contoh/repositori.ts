import type { z } from "zod";
import type { HasilApi } from "@/contoh/jenis";
import { entriGalat, type KodeGalat } from "@/umum/galat";

/**
 * Bantuan bersama untuk repositori palsu tahap frontend (TASK-018 dan seterusnya).
 *
 * Repositori palsu menyimpan keadaan di memori server dan meniru aturan yang nanti dipenuhi backend,
 * sehingga layar bisa diuji lengkap (berhasil, galat, dan perubahan data) sebelum basis data ada.
 * Bentuk jawabannya sama dengan {@link HasilApi}, jadi layar tidak berubah saat diganti API sungguhan.
 */

export function berhasil<T>(data: T, status = 200): HasilApi<T> {
  return { ok: true, status, data };
}

export function gagal(kode: KodeGalat, pesan?: string): { ok: false; status: number; galat: { kode: KodeGalat; pesan: string } } {
  const entri = entriGalat(kode);
  return { ok: false, status: entri.status, galat: { kode, pesan: pesan ?? entri.pesan } };
}

/** Periksa isi permintaan dengan skema kontrak; galat validasi memakai pesan dari skema (bahasa Indonesia). */
export function periksaIsi<S extends z.ZodType>(
  skema: S,
  isi: unknown,
): { ok: true; data: z.output<S> } | ReturnType<typeof gagal> {
  const hasil = skema.safeParse(isi);
  if (hasil.success) return { ok: true, data: hasil.data };
  return gagal("VALIDASI_GAGAL", hasil.error.issues.map((isu) => isu.message).join(" "));
}

export { tanggalWib, waktuWib } from "@/umum/waktu";

/**
 * Satu objek per proses server. Disimpan di `globalThis` agar keadaan contoh tidak hilang saat modul
 * dimuat ulang oleh mode pengembangan (HMR).
 */
export function simpanGlobal<T>(kunci: string, buat: () => T): T {
  const wadah = globalThis as unknown as Record<string, T | undefined>;
  wadah[kunci] ??= buat();
  return wadah[kunci];
}

/** Versi sinkron sebuah repositori: tiap metode mengembalikan hasilnya langsung, bukan janji. */
export type Sinkron<R> = {
  [K in keyof R]: R[K] extends (...argumen: infer A) => Promise<infer H> ? (...argumen: A) => H : never;
};

/**
 * Bungkus repositori sinkron menjadi antarmuka berjanji seperti pemanggil API, agar layar sudah
 * menunggu (`await`) sejak tahap frontend.
 */
export function jadikanJanji<R>(sinkron: Sinkron<R>): R {
  const hasil: Record<string, unknown> = {};
  for (const [nama, fungsi] of Object.entries(sinkron as Record<string, (...a: unknown[]) => unknown>)) {
    hasil[nama] = (...argumen: unknown[]) => Promise.resolve(fungsi(...argumen));
  }
  return hasil as R;
}
