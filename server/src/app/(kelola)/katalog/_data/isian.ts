/** Bantuan bersama formulir Katalog dan harga: membaca isian teks dan memetakan galat skema ke kolom. */

/** Bilangan bulat positif atau nol tanpa pemisah; kosong menjadi `null`; selain itu `"salah"`. */
export function angkaAtauKosong(teks: string): number | null | "salah" {
  const bersih = teks.trim();
  if (bersih === "") return null;
  return /^\d{1,9}$/.test(bersih) ? Number(bersih) : "salah";
}

export function teksAtauNull(teks: string): string | null {
  const bersih = teks.trim();
  return bersih === "" ? null : bersih;
}

/**
 * Petakan isu skema Zod ke kolom formulir lewat jalurnya (misalnya `varianAwal.moq`). Isu pertama per kolom yang
 * dipakai. `kolomPilihan` mendapat `pesanPilihan` karena pesan bawaan Zod untuk pilihan kosong tidak ramah.
 */
export function galatPerBidang<K extends string>(
  isu: readonly { path: readonly PropertyKey[]; message: string }[],
  peta: Readonly<Record<string, K>>,
  kolomPilihan?: K,
  pesanPilihan?: string,
): Partial<Record<K, string>> {
  const galat: Partial<Record<K, string>> = {};
  for (const i of isu) {
    const kolom = peta[i.path.map(String).join(".")] as K | undefined;
    if (kolom === undefined || galat[kolom] !== undefined) continue;
    galat[kolom] = kolom === kolomPilihan && pesanPilihan !== undefined ? pesanPilihan : i.message;
  }
  return galat;
}
