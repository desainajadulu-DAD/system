/** Mengambil isian teks dari FormData; berkas atau nilai kosong menjadi string kosong. */
export function teksForm(data: FormData, nama: string): string {
  const nilai = data.get(nama);
  return typeof nilai === "string" ? nilai.trim() : "";
}
