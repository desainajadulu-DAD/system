import type { ReactNode } from "react";
import { bacaKatalogToko, bacaProfilToko } from "../_data/repositori-toko";
import { IsiKeranjang } from "./IsiKeranjang";
import gaya from "../toko.module.css";

export const metadata = { title: "Keranjang" };

export default async function HalamanKeranjang(): Promise<ReactNode> {
  const [profil, { produk }] = await Promise.all([bacaProfilToko(), bacaKatalogToko()]);
  return (
    <>
      <h1 className={gaya.judulHalaman}>Keranjang</h1>
      <p className={gaya.subjudul}>Produk siap beli dibayar lewat checkout. Pekerjaan custom dikirim sebagai permintaan penawaran.</p>
      <IsiKeranjang katalog={produk} profil={profil} />
    </>
  );
}
