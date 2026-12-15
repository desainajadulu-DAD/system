"use client";

import { whatsapp } from "@/modul/toko/publik";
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
export function Pratinjau({ konsultasi = false }: { konsultasi?: boolean }): ReactNode {
  const [aktif, pilih] = useState(demo[0]);
  return (
    <div className={s.demo}>
      <div role="group" aria-label="Pilih pratinjau aplikasi">
        {demo.map((item) => (
          <button
            type="button"
            data-demo={item.src}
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
      <Image width={1280} height={800} src={"/landing/" + aktif.src + ".webp"} alt={aktif.alt} unoptimized />
      <p aria-live="polite">Demo · {aktif.isi}</p>
      {konsultasi && (
        <p>
          <a
            href={whatsapp(
              "saya ingin membahas aplikasi " +
                aktif.nama +
                " untuk usaha saya. Perangkat yang digunakan: … Pekerjaan yang ingin saya permudah: …",
            )}
          >
            Bahas kebutuhan {aktif.nama} di WhatsApp
          </a>
        </p>
      )}
    </div>
  );
}
