import type { ReactNode } from "react";
import { bacaProfilToko } from "../_data/repositori-toko";
import { BelumDiatur } from "../_komponen/Umum";
import gaya from "../toko.module.css";

export const metadata = { title: "Bantuan" };

/**
 * Bantuan dan kebijakan (TASK-130, versi awal). Hanya memuat aturan yang sudah diputuskan Owner;
 * teks kebijakan lain diisi admin (keputusan T6) dan dirinci di TASK-131.
 */
const TOPIK: { judul: string; isi: ReactNode }[] = [
  {
    judul: "Cara order",
    isi: "Produk siap beli bisa langsung dibeli lewat keranjang. Pekerjaan custom (booth, gerobak, signage, interior, desain) dimulai dengan permintaan penawaran.",
  },
  {
    judul: "Pembayaran",
    isi: "Pembayaran online hanya lewat transfer ke rekening resmi atas nama usaha atau QRIS resmi DAD. Jangan membayar ke rekening pribadi siapa pun.",
  },
  {
    judul: "Verifikasi manual",
    isi: "Bukti bayar yang Anda unggah bukan tanda lunas. Staf DAD mencocokkan dana yang benar-benar masuk di mutasi rekening atau dasbor QRIS. Pesanan diproses setelah pembayaran terverifikasi.",
  },
  {
    judul: "DP dan pembatalan",
    isi: "Untuk pekerjaan ber-DP, DP tidak dikembalikan bila pesanan dibatalkan oleh pelanggan. Barang diserahkan setelah sisa pembayaran lunas.",
  },
  { judul: "Revisi desain", isi: null },
  { judul: "Produksi dan estimasi waktu", isi: null },
  { judul: "Pengambilan dan pengiriman", isi: null },
  { judul: "Refund", isi: null },
  { judul: "Privasi data", isi: null },
];

export default async function HalamanBantuan(): Promise<ReactNode> {
  const profil = await bacaProfilToko();
  return (
    <>
      <h1 className={gaya.judulHalaman}>Bantuan dan kebijakan</h1>
      <p className={gaya.subjudul}>Jawaban singkat seputar order dan pembayaran di Desain Aja Dulu.</p>
      {TOPIK.map((t) => (
        <details key={t.judul} className={gaya.kotak}>
          <summary className={gaya.namaProduk}>{t.judul}</summary>
          <p>{t.isi ?? <BelumDiatur teks="Teks kebijakan belum diatur admin" />}</p>
        </details>
      ))}
      {profil.kontak.whatsapp === null ? (
        <p className={gaya.keterangan}>
          Kontak WhatsApp resmi: <BelumDiatur />
        </p>
      ) : null}
    </>
  );
}
