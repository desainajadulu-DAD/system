"use client";
import { useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { whatsapp } from "@/modul/toko/publik";
import s from "./landing.module.css";
const karya = [
  ["Container Booth", "container-black-bar", "workshop", "Workshop"],
  ["Papan Nama Toko", "signage-aroma", "signage", "Workshop"],
  ["Kemasan Produk", "printshop-packaging-anjeer", "printshop", "Printshop"],
  ["Paper Bag", "paperbag", "paperbag", "Printshop"],
  ["Gerobak Kopi", "gerobak-kopi", "gerobak-kopi", "Workshop"],
  ["Kasir Android", "pos", "demo-pos", "Digital"],
  ["Office", "office", "demo-office", "Digital"],
  ["Toko Online", "toko", "demo-toko", "Digital"],
];
export function Galeri(): ReactNode {
  const [filter, pilih] = useState("Semua");
  const tampil = karya.filter((k) => filter === "Semua" || k[3] === filter);
  return (
    <>
      <div role="group" aria-label="Filter portofolio" className={s.opsi}>
        {["Semua", "Workshop", "Printshop", "Digital"].map((k) => (
          <button
            key={k}
            aria-pressed={k === filter}
            onClick={() => {
              pilih(k);
            }}
          >
            {k}
          </button>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {tampil.length} contoh ditampilkan
      </p>
      <div className={s.gallery}>
        {tampil.map(([nama, foto, id, grup]) => (
          <a
            key={id}
            id={id}
            data-layanan={grup === "Digital" ? "aplikasi-custom" : grup.toLowerCase()}
            href={whatsapp("saya ingin konsultasi tentang " + nama + ".")}
          >
            <div>
              <Image
                src={"/landing/" + foto + ".webp"}
                fill
                sizes="(max-width:600px) 90vw, (max-width:1100px) 43vw, 306px"
                alt=""
              />
            </div>
            {nama}
            {grup === "Digital" ? " · Demo" : ""}
            <ArrowUpRight />
          </a>
        ))}
      </div>
    </>
  );
}
