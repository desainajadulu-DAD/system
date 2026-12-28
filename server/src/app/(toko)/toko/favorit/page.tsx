import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { bacaKatalogToko } from "../_data/repositori-toko";
import { DaftarFavorit } from "./DaftarFavorit";
import gaya from "../toko.module.css";

export const metadata = { title: "Favorit" };

export default function HalamanFavorit(): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={5} label="Memuat toko" />}>
      <IsiHalaman />
    </Suspense>
  );
}

async function IsiHalaman(): Promise<ReactNode> {
  const { produk } = await bacaKatalogToko();
  return (
    <>
      <h1 className={gaya.judulHalaman}>Favorit</h1>
      <p className={gaya.subjudul}>Produk dan layanan yang Anda simpan di perangkat ini.</p>
      <DaftarFavorit katalog={produk} />
    </>
  );
}
