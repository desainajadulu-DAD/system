import type { ReactNode } from "react";

/**
 * Ikon garis sederhana 24 × 24 yang mengikuti warna tulisan (`currentColor`).
 * Ikon selalu dekoratif (`aria-hidden`); nama untuk pembaca layar diberikan oleh tombol atau tautan induknya.
 */
const BENTUK = {
  telepon: <path d="M4 3h4l2 5-3 2a16 16 0 0 0 7 7l2-3 5 2v4q0 2-3 1A19 19 0 0 1 3 6q0-3 1-3Z" />,
  gembok: <path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2" />,
  lihat: <><path d="M2 12Q12-4 22 12Q12 28 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  sembunyikan: <path d="M3 3l18 18M9 5q7-2 13 7l-3 4M6 7l-4 5q6 10 15 6M10 10a3 3 0 0 0 4 4" />,
  masuk: <path d="M11 4h9v16h-9M3 12h12m-5-5 5 5-5 5" />,
  pelindung: <path d="M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5" />,
  printer: <path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM16 11h1" />,

  beranda: <path d="M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10" />,
  pesanan: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4" />
    </>
  ),
  pelanggan: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
    </>
  ),
  penawaran: <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7" />,
  desain: <path d="m4 20 1-4L16 5l3 3L8 19zM14 7l3 3" />,
  produksi: <path d="M3 20V10l5 3v-3l5 3V6h8v14zM7 17h2M12 17h2M17 17h2" />,
  qc: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  "serah-terima": (
    <>
      <path d="M3 6h11v11H3zM14 10h4l3 3v4h-7" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  pembayaran: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </>
  ),
  asisten: <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4zM18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1L15 18l2.1-.9zM6 15l.7 1.5 1.5.7-1.5.6L6 19.4l-.7-1.6L3.8 17.2l1.5-.7z" />,
  kasir: <path d="M4 10h16v10H4zM7 10V4h10v6M8 14h2M14 14h2M8 17h2M14 17h2" />,
  pengeluaran: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M3 11h18M16 15.5h2M6 7l9-4 2 4" />
    </>
  ),
  stok: <path d="m12 3 8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10" />,
  katalog: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  absensi: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" />
    </>
  ),
  penggajian: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 9c-.4-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.2-.6-2.6-1.6M12 6v1.5M12 16.5V18" />
    </>
  ),
  pengguna: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5 1.3 0 2.5.3 3.5.8M15 15.5h6v4.5h-6zM16.5 15.5V14a1.5 1.5 0 0 1 3 0v1.5" />
    </>
  ),
  persetujuan: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  laporan: <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />,
  kanal: <path d="M3 10v4h4l8 5V5l-8 5zM18 9a4 4 0 0 1 0 6" />,
  pengaturan: (
    <>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </>
  ),
  galeri: (
    <>
      <circle cx="8" cy="8" r="3" />
      <rect x="13" y="5" width="6" height="6" rx="1" />
      <path d="m8 14 3.5 6h-7zM13 14h6v6h-6z" />
    </>
  ),
  tutup: <path d="M6 6l12 12M18 6 6 18" />,
  tambah: <path d="M12 5v14M5 12h14" />,
  cari: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </>
  ),
  centang: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  kirim: <path d="M21 3 3 10.5l7 2.5 2.5 7zM10 13l11-10" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.5" />
    </>
  ),
  jam: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  riwayat: <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2" />,
  galat: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5v.5" />
    </>
  ),
  kosong: <path d="M4 13h4l1.5 3h5L16 13h4M4 13l3-8h10l3 8v6H4z" />,
  whatsapp: <path d="M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2z" />,
  urutNaik: <path d="m8 14 4-4 4 4" />,
  urutTurun: <path d="m8 10 4 4 4-4" />,
  urut: <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />,
  kiri: <path d="m14 6-6 6 6 6" />,
  kanan: <path d="m10 6 6 6-6 6" />,
  titikTiga: (
    <>
      <circle cx="12" cy="5" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="12" cy="19" r="1" />
    </>
  ),
  // Toko online (TASK-130).
  keranjang: (
    <>
      <path d="M3 4h2l2.4 11h10.2L20 8H6.3" />
      <circle cx="9" cy="19.5" r="1.5" />
      <circle cx="17" cy="19.5" r="1.5" />
    </>
  ),
  favorit: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  unggah: <path d="M12 16V4m-5 5 5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
  unduh: <path d="M12 4v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
  toko: <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5c0 1.4 1.1 2.5 2.7 2.5S9.3 10.9 9.3 9.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.1 2.5 2.6 2.5S20 10.9 20 9.5M4 9.5h16M5.5 12v8h13v-8M10 20v-5h4v5" />,
  "member-crm": (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5M15.5 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.5 2.6 3.5 5.2" />
    </>
  ),
  "toko-online": <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5c0 1.4 1.1 2.5 2.7 2.5S9.3 10.9 9.3 9.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.1 2.5 2.6 2.5S20 10.9 20 9.5M4 9.5h16M5.5 12v8h13v-8M10 20v-5h4v5" />,
  luring: <path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4.2-2.6M19 13a10 10 0 0 0-3-2.1M2 9.4a15 15 0 0 1 4.7-2.9M22 9.4A15 15 0 0 0 11 5.6M12 20h.01" />,
} satisfies Record<string, ReactNode>;

export type NamaIkon = keyof typeof BENTUK;

export function Ikon({ nama, ukuran = 24 }: { nama: NamaIkon; ukuran?: number }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {BENTUK[nama]}
    </svg>
  );
}
