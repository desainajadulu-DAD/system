"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import s from "./landing.module.css";
const demo = [
  {
    nama: "POS",
    src: "pos",
    alt: "Kasir Android dengan katalog dan keranjang",
    isi: "Pilih varian stempel dan periksa total sebelum menerima pembayaran.",
  },
  {
    nama: "Office",
    src: "office",
    alt: "Daftar pesanan Office",
    isi: "Cari pesanan pelanggan dan periksa status pengerjaan tim.",
  },
  {
    nama: "Toko Online",
    src: "toko",
    alt: "Katalog toko online DAD",
    isi: "Bantu pembeli memilih produk dan mengajukan penawaran.",
  },
];
export function Pratinjau(): ReactNode {
  const [aktif, pilih] = useState(demo[0]);
  return (
    <div className={s.demo}>
      <div role="group" aria-label="Pilih pratinjau aplikasi">
        {demo.map((item) => (
          <button
            type="button"
            key={item.src}
            aria-pressed={item === aktif}
            onClick={() => {
              pilih(item);
            }}
          >
            {item.nama}
          </button>
        ))}
      </div>
      <Image
        width={1280}
        height={800}
        src={"/landing/" + aktif.src + ".webp"}
        alt={aktif.alt}
        unoptimized
      />
      <p aria-live="polite">Demo · {aktif.isi}</p>
    </div>
  );
}

export function MenuPonsel(): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={s.menu}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          event.currentTarget.querySelector("button")?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="menu-ponsel"
        onClick={() => {
          setOpen(!open);
        }}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        hidden={!open}
        id="menu-ponsel"
        aria-label="Menu ponsel"
        onClick={() => {
          setOpen(false);
        }}
      >
        <a href="#layanan">Layanan</a>
        <a href="#portofolio">Portofolio</a>
        <a href="#aplikasi-custom">Aplikasi Custom</a>
        <a href="#lokasi">Lokasi</a>
        <Link href="/toko">Toko Online</Link>
        <Link href="/masuk">Masuk Office</Link>
      </nav>
    </div>
  );
}
