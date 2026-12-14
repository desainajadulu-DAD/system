import { tokoPublik } from "@/modul/toko/publik";
import type { ReactNode } from "react";
import { bacaKatalogToko, profilEtalase } from "../_data/repositori-toko";
import { IsiKeranjang } from "./IsiKeranjang";
import gaya from "../toko.module.css";

export const metadata = { title: "Keranjang" };

export default async function HalamanKeranjang(): Promise<ReactNode> {
  const [profil, { produk }] = await Promise.all([profilEtalase(), bacaKatalogToko()]);
  if (!profil) return null;
  return (
    <>
      <h1 className={gaya.judulHalaman}>Keranjang</h1>
      <p className={gaya.subjudul}>
        {tokoPublik
          ? "Periksa pilihan dan jumlah produk sebelum menghubungi tim DAD."
          : "Produk siap beli dibayar lewat checkout. Pekerjaan custom dikirim sebagai permintaan penawaran."}
      </p>
      <IsiKeranjang katalog={produk} profil={profil} />
    </>
  );
}
