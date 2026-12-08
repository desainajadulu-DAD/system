import { z } from "zod";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohBasisDataMati from "./contoh/basis-data-mati.json";
import contohSehat from "./contoh/sehat.json";

/** Respons `GET /api/v1/kesehatan` saat server dan basis data sehat. */
export const skemaResponsKesehatan = z
  .object({
    status: z.literal("sehat"),
    basisData: z.literal("tersambung"),
  })
  .strict();

export type ResponsKesehatan = z.infer<typeof skemaResponsKesehatan>;

/** GET /api/v1/kesehatan — dipakai pemantau server dan layar status koneksi. */
export const endpointPeriksaKesehatan = {
  id: "periksaKesehatan",
  metode: "GET",
  jalur: "/api/v1/kesehatan",
  ringkasan: "Periksa server dan koneksi basis data",
  respons: { status: 200, deskripsi: "Server dan basis data sehat", skema: skemaResponsKesehatan },
  galat: ["BASIS_DATA_TIDAK_TERSEDIA", "GALAT_INTERNAL"],
  contoh: [
    { nama: "sehat", jenis: "berhasil", berkas: "sehat.json", data: contohSehat },
    { nama: "basis-data-mati", jenis: "galat", berkas: "basis-data-mati.json", data: contohBasisDataMati },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsKesehatan>;

export const kontrakKesehatan: KontrakModul = {
  modul: "kesehatan",
  endpoint: [endpointPeriksaKesehatan],
};
