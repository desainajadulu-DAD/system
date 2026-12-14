/**
 * Sel CSV aman (RFC 4180): selalu dikutip, dan teks yang diawali = + - @ tab atau CR diberi tanda kutip tunggal
 * agar tidak dijalankan sebagai rumus saat dibuka di spreadsheet (injeksi rumus CSV).
 */
export function selCsv(nilai: string | number): string {
  let teks = String(nilai);
  if (typeof nilai === "string" && /^[=+\-@\t\r]/.test(teks)) teks = `'${teks}`;
  return `"${teks.replaceAll('"', '""')}"`;
}
