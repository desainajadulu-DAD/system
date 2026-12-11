import Link from "next/link";
import type { ReactNode } from "react";
import { bacaDaftarPenawaranToko } from "../_data/repositori-toko";
import { DaftarPesanan } from "./DaftarPesanan";
import gaya from "../toko.module.css";

export const metadata = { title: "Pesanan saya" };

export default async function HalamanPesanan(): Promise<ReactNode> {
  const penawaran = await bacaDaftarPenawaranToko();
  return (
    <>
      <h1 className={gaya.judulHalaman}>Pesanan saya</h1>
      <p className={gaya.subjudul}>Lacak status pesanan dan pembayaran dengan nomor pesanan.</p>
      <DaftarPesanan penawaran={penawaran} />
      <section className={gaya.kotak} aria-labelledby="judul-lacak-lain">
        <h2 id="judul-lacak-lain">Pesan di toko, lewat WhatsApp, atau proyek workshop?</h2>
        <p className={gaya.keterangan}>Lacak semua pesanan DAD dengan nomor pesanan dan 4 angka terakhir WhatsApp Anda.</p>
        <Link href="/toko/pesanan/lacak" className={gaya.tautanUtama}>
          Lacak pesanan
        </Link>
      </section>
    </>
  );
}
