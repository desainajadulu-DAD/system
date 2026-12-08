/**
 * Format waktu untuk layar web, selalu dalam zona toko (WIB, `Asia/Jakarta`).
 * Server dan browser bisa berbeda zona, jadi zona ditulis tegas agar hasilnya sama di keduanya.
 */
const FORMAT_WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** `2026-12-08T07:45:00+07:00` menjadi `8 Des 2026, 07.45`. */
export function waktuSingkat(iso: string): string {
  const bagian = FORMAT_WAKTU.formatToParts(new Date(iso));
  const ambil = (jenis: Intl.DateTimeFormatPartTypes): string => bagian.find((b) => b.type === jenis)?.value ?? "";
  return `${ambil("day")} ${ambil("month")} ${ambil("year")}, ${ambil("hour")}.${ambil("minute")}`;
}

/** Tanggal kalender `2026-12-15` menjadi `15 Desember 2026`. */
export function tanggalPanjang(tanggal: string): string {
  return FORMAT_TANGGAL.format(new Date(`${tanggal}T00:00:00Z`));
}
