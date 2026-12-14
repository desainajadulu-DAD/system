"use client";

import { whatsapp } from "@/modul/toko/publik";
import type { ReactNode } from "react";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { TombolUtama } from "@/komponen/Tombol";

export default function GalatToko({ reset }: { error: Error; reset: () => void }): ReactNode {
  return (
    <LayarGalat
      judul="Halaman toko gagal dimuat"
      penjelasan="Periksa koneksi internet, lalu coba lagi. Data keranjang Anda tetap tersimpan di perangkat ini."
      aksi={
        <>
          <TombolUtama onClick={reset}>Coba lagi</TombolUtama>
          <a href={whatsapp("saya perlu bantuan membuka toko.")}>Hubungi tim DAD via WhatsApp</a>
        </>
      }
    />
  );
}
