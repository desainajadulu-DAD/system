"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { useFavorit } from "../_data/penyimpanan-lokal";
import { TombolFavorit } from "../_komponen/TombolFavorit";
import { HargaProduk, Ilustrasi, LencanaDemo } from "../_komponen/Umum";
import gaya from "../toko.module.css";

export function DaftarFavorit({ katalog }: { katalog: ProdukToko[] }): ReactNode {
  const kode = useFavorit();
  const daftar = katalog.filter((p) => kode.includes(p.kode));
  if (daftar.length === 0) {
    return (
      <LayarKosong
        judul="Belum ada favorit"
        penjelasan="Ketuk ikon hati di produk untuk menyimpannya di sini."
        ikon="favorit"
        aksi={
          <Link href="/toko/katalog" className={gaya.tautanUtama}>
            Lihat katalog
          </Link>
        }
      />
    );
  }
  return (
    <ul className={gaya.gridProduk} aria-label="Produk favorit">
      {daftar.map((p) => (
        <li key={p.kode} className={gaya.kartuProduk}>
          <TombolFavorit kode={p.kode} nama={p.nama} />
          <Link href={`/toko/produk/${encodeURIComponent(p.kode)}`} className={gaya.tautanKartu}>
            <Ilustrasi produk={p} />
            <h3 className={gaya.namaProduk}>
              {p.nama} {p.demo ? <LencanaDemo /> : null}
            </h3>
          </Link>
          <HargaProduk produk={p} />
        </li>
      ))}
    </ul>
  );
}
