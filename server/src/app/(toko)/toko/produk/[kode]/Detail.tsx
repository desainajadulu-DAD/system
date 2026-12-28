"use client";
import { useState, type ReactNode } from "react";
import type { ProdukToko, ProfilToko } from "@/kontrak/toko/kontrak";
import { tokoPublik } from "@/modul/toko/publik";
import { Galeri, Studio } from "./Galeri";
import { PemilihProduk } from "./PemilihProduk";
import { Penawaran } from "./Penawaran";
import s from "../../toko.module.css";

export function Detail({
  produk,
  batas,
  children,
}: {
  produk: ProdukToko;
  batas: ProfilToko["batasUnggah"];
  children: ReactNode;
}): ReactNode {
  const [file, atur] = useState<File | null>(null);
  return (
    <div className={s.tataDetail}>
      <div>
        <Galeri produk={produk} />
        {tokoPublik && <Studio file={file} atur={atur} produk={produk} batas={batas} />}
      </div>
      <div>
        {children}
        {tokoPublik && !produk.bisaDibeli ? (
          <Penawaran produk={produk} file={file} />
        ) : (
          <PemilihProduk produk={produk} />
        )}
        {tokoPublik && produk.bisaDibeli && file && (
          <p>Setelah membuka WhatsApp dari keranjang, lampirkan {file.name} di chat.</p>
        )}
      </div>
    </div>
  );
}
