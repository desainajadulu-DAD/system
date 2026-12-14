/**
 * Sel CSV aman untuk spreadsheet: selalu dikutip, dan teks yang diawali `= + - @` atau tab diberi tanda kutip tunggal
 * agar tidak dijalankan sebagai rumus (injeksi rumus). Angka dibiarkan apa adanya, termasuk angka negatif.
 */
export function selCsv(nilai: string | number | null): string {
  if (nilai === null) return '""';
  let teks = String(nilai);
  if (typeof nilai === "string" && /^[=+\-@\t\r]/.test(teks)) teks = `'${teks}`;
  return `"${teks.replaceAll('"', '""')}"`;
}

/**
 * Susun berkas CSV: BOM agar Excel membaca huruf Indonesia dengan benar, pemisah koma (RFC 4180), baris diakhiri CRLF.
 */
export function susunCsv(baris: readonly (readonly (string | number | null)[])[]): string {
  return `\uFEFF${baris.map((b) => b.map(selCsv).join(",")).join("\r\n")}\r\n`;
}
