import { tokoPublik } from "@/modul/toko/publik";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { bacaKatalogToko, profilEtalase } from "../_data/repositori-toko";
import { IsiKeranjang } from "./IsiKeranjang";
import gaya from "../toko.module.css";

export const metadata = { title: "Keranjang" };

export default function HalamanKeranjang(): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={5} label="Memuat toko" />}>
      <IsiHalaman />
    </Suspense>
  );
}

async function IsiHalaman(): Promise<ReactNode> {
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
