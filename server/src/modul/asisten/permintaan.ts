import { z } from "zod";

/** Batas agar satu permintaan tidak bisa membengkakkan biaya atau memori. */
export const BATAS_PESAN = 40;
export const BATAS_PANJANG_PESAN = 20_000;

const skemaPesan = z.object({
  peran: z.enum(["pengguna", "asisten"]),
  isi: z
    .string()
    .trim()
    .min(1, { error: "pesan kosong" })
    .max(BATAS_PANJANG_PESAN, { error: `maksimal ${String(BATAS_PANJANG_PESAN)} karakter` }),
});

/** Isi POST /api/v1/asisten. Jawaban asisten sebelumnya dikirim balik apa adanya (OpenUI Lang). */
export const skemaPermintaanAsisten = z.object({
  /** Permukaan yang meminta: menentukan pustaka komponen di prompt. Bawaan web. */
  klien: z.enum(["web", "android"]).default("web"),
  pesan: z
    .array(skemaPesan)
    .min(1, { error: "minimal satu pesan" })
    .max(BATAS_PESAN, { error: `maksimal ${String(BATAS_PESAN)} pesan; mulai obrolan baru` })
    .refine((daftar) => daftar.at(-1)?.peran === "pengguna", { error: "pesan terakhir harus dari pengguna" }),
});

export type PermintaanAsisten = z.infer<typeof skemaPermintaanAsisten>;
export type PesanAsisten = PermintaanAsisten["pesan"][number];
export type KlienAsisten = PermintaanAsisten["klien"];
