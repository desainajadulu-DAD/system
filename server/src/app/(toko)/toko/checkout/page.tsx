import type { ReactNode } from "react";
import { bacaKatalogToko, bacaProfilToko } from "../_data/repositori-toko";
import { FormCheckout } from "./FormCheckout";
import gaya from "../toko.module.css";

export const metadata = { title: "Checkout" };

export default async function HalamanCheckout(): Promise<ReactNode> {
  const [profil, { produk }] = await Promise.all([bacaProfilToko(), bacaKatalogToko()]);
  return (
    <>
      <h1 className={gaya.judulHalaman}>Checkout</h1>
      <p className={gaya.subjudul}>Pesanan dibuat dengan status Menunggu Pembayaran. Pembayaran diverifikasi manual oleh staf DAD.</p>
      <FormCheckout katalog={produk} profil={profil} />
    </>
  );
}
