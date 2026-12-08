/** Pembuat tautan WhatsApp `wa.me` dengan pesan siap kirim, setara `TautanWhatsApp` Android (TASK-006). */

const KODE_NEGARA = "62";
const AWALAN_HP = "628";
const POLA_PEMISAH = /[\s\-.()]/g;
const POLA_DIGIT = /^\d+$/;

/**
 * Mengubah nomor HP Indonesia ke format internasional tanpa plus: `0812…` atau `+62 812…` menjadi `62812…`.
 * Mengembalikan `null` bila bukan nomor HP Indonesia. Aturan panjang nomor belum ditetapkan Owner
 * (keputusan terbuka I10), jadi tidak diperiksa di sini.
 */
export function normalisasiNomorWhatsApp(nomor: string): string | null {
  const angka = nomor.replace(POLA_PEMISAH, "").replace(/^\+/, "");
  const internasional = angka.startsWith("0") ? KODE_NEGARA + angka.slice(1) : angka;
  const sah =
    internasional.length > AWALAN_HP.length && internasional.startsWith(AWALAN_HP) && POLA_DIGIT.test(internasional);
  return sah ? internasional : null;
}

/** Tautan `https://wa.me/<nomor>?text=<pesan>`, atau `null` bila nomor tidak sah. */
export function buatTautanWhatsApp(nomor: string, pesan: string): string | null {
  const nomorSah = normalisasiNomorWhatsApp(nomor);
  if (nomorSah === null) return null;
  return `https://wa.me/${nomorSah}?text=${encodeURIComponent(pesan)}`;
}
