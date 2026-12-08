import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "./_umum/kelola.module.css";

export default function HalamanTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      judul="Halaman tidak ditemukan"
      penjelasan="Alamat ini tidak ada di web manajemen. Pilih menu di bilah samping atau kembali ke Beranda."
      aksi={
        <Link href="/beranda" className={gaya.tautanAksi}>
          Kembali ke Beranda
        </Link>
      }
    />
  );
}
