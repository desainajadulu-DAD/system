import { DAFTAR_STATUS_PESANAN, type StatusPesanan } from "@/komponen/status-pesanan";

/**
 * Data contoh untuk kerangka tabel pesanan (TASK-008). Bukan data asli dan tanpa angka uang:
 * nomor, harga, dan aturan bisnis pesanan dibuat di task modul Pesanan bersama kontrak API.
 */
export type JalurPesanan = "CETAK" | "PROYEK";

export interface PesananContoh {
  nomor: string;
  pelanggan: string;
  produk: string;
  jalur: JalurPesanan;
  status: StatusPesanan;
  /** Tanggal tenggat `YYYY-MM-DD`. */
  tenggat: string;
}

export const LABEL_JALUR: Record<JalurPesanan, string> = { CETAK: "Cetak", PROYEK: "Proyek" };

const PELANGGAN = [
  "Toko Sinar Abadi",
  "Kafe Senja",
  "Toko Makmur Jaya",
  "Klinik Sehat Bersama",
  "Sekolah Harapan Bangsa",
  "Bengkel Maju Motor",
  "Toko Roti Melati",
  "Apotek Sentosa",
  "Warung Bu Sri",
];
const PRODUK_CETAK = ["Spanduk", "Kartu nama", "Stiker", "Brosur", "X-banner"];
const PRODUK_PROYEK = ["Neon box", "Huruf timbul", "Papan nama", "Booth pameran"];
const JUMLAH_CONTOH = 45;
const TANGGAL_AWAL = Date.UTC(2026, 11, 1);
const SATU_HARI = 86_400_000;

function buatContoh(i: number): PesananContoh {
  const jalur: JalurPesanan = i % 3 === 1 ? "PROYEK" : "CETAK";
  const daftarProduk = jalur === "CETAK" ? PRODUK_CETAK : PRODUK_PROYEK;
  return {
    nomor: `CONTOH-${String(i + 1).padStart(4, "0")}`,
    pelanggan: PELANGGAN[(i * 7) % PELANGGAN.length] ?? "Pelanggan contoh",
    produk: daftarProduk[i % daftarProduk.length] ?? "Produk contoh",
    jalur,
    status: DAFTAR_STATUS_PESANAN[(i * 5) % DAFTAR_STATUS_PESANAN.length] ?? "INQUIRY",
    tenggat: new Date(TANGGAL_AWAL + ((i * 11) % 40) * SATU_HARI).toISOString().slice(0, 10),
  };
}

export const PESANAN_CONTOH: readonly PesananContoh[] = Array.from({ length: JUMLAH_CONTOH }, (_, i) => buatContoh(i));

const PESANAN_PER_NOMOR = new Map(PESANAN_CONTOH.map((p) => [p.nomor, p]));

export function cariPesananContoh(nomor: string): PesananContoh | undefined {
  return PESANAN_PER_NOMOR.get(nomor);
}

/** Tanda Terlambat (PSN-05): melewati tenggat dan belum selesai atau dibatalkan. */
export function terlambat(pesanan: PesananContoh, hariIni: string): boolean {
  return pesanan.tenggat < hariIni && pesanan.status !== "SELESAI" && pesanan.status !== "DIBATALKAN";
}
