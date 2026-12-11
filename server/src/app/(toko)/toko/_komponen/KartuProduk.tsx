import Link from "next/link";
import type { ReactNode } from "react";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import { TombolFavorit } from "./TombolFavorit";
import { HargaProduk, Ilustrasi, LencanaDemo } from "./Umum";
import gaya from "../toko.module.css";

export function KartuProduk({ produk }: { produk: ProdukToko }): ReactNode {
  return (
    <li className={gaya.kartuProduk}>
      <TombolFavorit kode={produk.kode} nama={produk.nama} />
      <Link href={`/toko/produk/${encodeURIComponent(produk.kode)}`} className={gaya.tautanKartu}>
        <Ilustrasi produk={produk} />
        <h3 className={gaya.namaProduk}>
          {produk.nama} {produk.demo ? <LencanaDemo /> : null}
        </h3>
        <p className={gaya.ringkasanProduk}>{produk.ringkasan}</p>
      </Link>
      <HargaProduk produk={produk} />
    </li>
  );
}

export function GridProduk({ produk, label }: { produk: readonly ProdukToko[]; label: string }): ReactNode {
  return (
    <ul className={gaya.gridProduk} aria-label={label}>
      {produk.map((p) => (
        <KartuProduk key={p.kode} produk={p} />
      ))}
    </ul>
  );
}
