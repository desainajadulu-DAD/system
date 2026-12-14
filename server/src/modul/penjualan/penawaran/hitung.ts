/**
 * Hitungan penawaran (TASK-031; PNW-02, PNW-03, PNW-05). Sama dengan pratinjau Android (`RingkasanHitung.kt`).
 *
 * Pembulatan **sementara** sampai aturan N4 diputuskan Owner (keputusan N47c): diskon persen dibulatkan ke bawah
 * per rupiah; nominal termin dibulatkan ke bawah dan sisa pembagian masuk termin terakhir, sehingga jumlah
 * nominal termin selalu sama dengan total.
 */

export const SERATUS_PERSEN_BP = 10_000;

export interface IsiHitung {
  baris: readonly { hargaSatuanRp: number; jumlah: number }[];
  biayaTambahan: readonly { nominalRp: number }[];
  diskon: { jenis: "NOMINAL" | "PERSEN"; nilaiBp: number | null; nominalRp: number | null } | null;
  termin: readonly { persenBp: number }[];
}

export interface HasilHitung {
  subtotalRp: number;
  diskonRp: number;
  totalRp: number;
  terminRp: number[];
}

/** Bagi total per persen basis poin; sisa pembulatan masuk termin terakhir. */
export function bagiTermin(totalRp: number, persenBp: readonly number[]): number[] {
  if (persenBp.length === 0) return [];
  const awal = persenBp.slice(0, -1).map((bp) => Math.floor((totalRp * bp) / SERATUS_PERSEN_BP));
  return [...awal, totalRp - awal.reduce((a, b) => a + b, 0)];
}

export function hitungPenawaran(isi: IsiHitung): HasilHitung {
  const subtotalRp =
    isi.baris.reduce((t, b) => t + b.hargaSatuanRp * b.jumlah, 0) + isi.biayaTambahan.reduce((t, b) => t + b.nominalRp, 0);
  const diskonRp =
    isi.diskon === null
      ? 0
      : isi.diskon.jenis === "PERSEN"
        ? Math.floor((subtotalRp * (isi.diskon.nilaiBp ?? 0)) / SERATUS_PERSEN_BP)
        : (isi.diskon.nominalRp ?? 0);
  const totalRp = subtotalRp - diskonRp;
  return { subtotalRp, diskonRp, totalRp, terminRp: bagiTermin(totalRp, isi.termin.map((t) => t.persenBp)) };
}
