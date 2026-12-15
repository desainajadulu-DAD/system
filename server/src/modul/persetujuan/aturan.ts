import type { JenisPersetujuan, LangkahPersetujuan } from "@/kontrak/persetujuan/kontrak";

/**
 * Aturan antrean persetujuan tanpa basis data (TASK-016; APV-01, APV-02, keputusan N17, N29).
 *
 * Sumber: `docs/workflow-tim.md` bagian 6 (pengusul, pemeriksa Ananda/Manager, penyetuju Surya/Owner) dan
 * blueprint bagian 9 (kegiatan yang wajib disetujui). Batas nominalnya tidak ada di sini: dibaca dari pengaturan
 * `batas_persetujuan_owner` (A5) pada waktu pengajuan, lalu dibandingkan dengan {@link lewatiBatas}.
 */

/**
 * Kegiatan yang hanya masuk antrean bila nilainya di atas batas: "diskon di atas batas" (workflow-tim 6) dan "PO di
 * luar limit" (blueprint 9). Kegiatan lain selalu masuk antrean berapa pun nilainya, termasuk perubahan order:
 * Owner memutuskan semua perubahan order (keputusan N67, 15 Desember 2026).
 */
export const JENIS_BERBATAS: ReadonlySet<JenisPersetujuan> = new Set<JenisPersetujuan>(["DISKON", "PO"]);

/** A5: "di atas Rp30.000", jadi nilai yang sama dengan batas tidak masuk antrean. */
export function lewatiBatas(nominalRp: number, batasRp: number): boolean {
  return nominalRp > batasRp;
}

export type LangkahRancangan = Pick<LangkahPersetujuan, "peranPenyetuju" | "tindakan">;

/**
 * Susunan langkah untuk satu permintaan dari peran pemohon selain Owner.
 * - Bawaan workflow-tim 6: Manager memeriksa, lalu Owner menyetujui.
 * - QC "tolak" tanpa biaya cukup diputuskan Manager ("Surya bila ada biaya"; QC-03).
 * - Pemohon tidak pernah menjadi penyetuju langkahnya sendiri (APV-02), jadi langkah peran pemohon dibuang;
 *   bila tak tersisa langkah (QC tanpa biaya dari Manager), Owner yang memutuskan.
 * Owner sebagai pemohon tidak masuk antrean sama sekali (diputuskan di `ajukanPersetujuan`).
 */
export function susunLangkah(jenis: JenisPersetujuan, peranPemohon: string, nominalRp: number | null): LangkahRancangan[] {
  const tanpaBiaya = nominalRp === null || nominalRp === 0;
  const bawaan: LangkahRancangan[] =
    jenis === "QC_TOLAK" && tanpaBiaya
      ? [{ peranPenyetuju: "MANAGER", tindakan: "SETUJUI" }]
      : [
          { peranPenyetuju: "MANAGER", tindakan: "PERIKSA" },
          { peranPenyetuju: "OWNER", tindakan: "SETUJUI" },
        ];
  const sisa = bawaan.filter((l) => l.peranPenyetuju !== peranPemohon);
  return sisa.length > 0 ? sisa : [{ peranPenyetuju: "OWNER", tindakan: "SETUJUI" }];
}

/**
 * Apakah peran `peranPelaku` boleh memutuskan `langkah` yang sedang menunggu (keputusan N17).
 * Owner boleh memutuskan langkah mana pun (misalnya meneruskan pemeriksaan saat Manager berhalangan);
 * peran lain hanya langkah yang ditujukan ke perannya. Aturan pemohon dan status diperiksa terpisah.
 */
export function bolehMemutuskan(peranPelaku: string, langkah: Pick<LangkahPersetujuan, "peranPenyetuju">): boolean {
  return peranPelaku === "OWNER" || peranPelaku === langkah.peranPenyetuju;
}
