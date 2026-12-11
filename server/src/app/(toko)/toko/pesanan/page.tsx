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
    </>
  );
}
