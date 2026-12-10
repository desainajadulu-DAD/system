import type { ReactNode } from "react";
import { DaftarPesanan } from "./DaftarPesanan";
import gaya from "../toko.module.css";

export const metadata = { title: "Pesanan saya" };

export default function HalamanPesanan(): ReactNode {
  return (
    <>
      <h1 className={gaya.judulHalaman}>Pesanan saya</h1>
      <p className={gaya.subjudul}>Lacak status pesanan dan pembayaran dengan nomor pesanan.</p>
      <DaftarPesanan />
    </>
  );
}
