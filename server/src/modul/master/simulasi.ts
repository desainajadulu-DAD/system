export const segmen = ["Retail", "Reseller", "Grosir"] as const;
export type Segmen = (typeof segmen)[number];
export type Tarif = { varian: string; segmen: Segmen; minimum: number; maksimum?: number | null; harga: number };
export function tarifUntuk(daftar: Tarif[], varian: string, jenis: Segmen, jumlah: number): number | null {
  return (
    daftar
      .filter(
        (t) =>
          t.varian === varian &&
          t.segmen === jenis &&
          jumlah >= t.minimum &&
          (t.maksimum === undefined || t.maksimum === null || jumlah <= t.maksimum),
      )
      .sort((a, b) => b.minimum - a.minimum)
      .at(0)?.harga ?? null
  );
}
export type BarisLaba = { jumlah: number; harga: number | null; hpp: number | null };
export function simulasi(
  baris: BarisLaba[],
  tambahan: number,
): { omzet: number; biaya: number; laba: number; margin: number } | null {
  if (!baris.length || tambahan < 0 || !Number.isSafeInteger(tambahan)) return null;
  let omzet = 0,
    biaya = tambahan;
  for (const { jumlah, harga, hpp } of baris) {
    if (!Number.isSafeInteger(jumlah) || jumlah <= 0 || harga === null || hpp === null || harga <= 0 || hpp < 0)
      return null;
    omzet += jumlah * harga;
    biaya += jumlah * hpp;
  }
  if (!Number.isSafeInteger(omzet) || !Number.isSafeInteger(biaya)) return null;
  return { omzet, biaya, laba: omzet - biaya, margin: Math.round(((omzet - biaya) / omzet) * 10000) / 100 };
}
