import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../_umum/kelola.module.css";

export default function PelangganTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="pelanggan"
      judul="Pelanggan tidak ditemukan"
      penjelasan="Data pelanggan ini tidak ada. Periksa kembali tautannya, atau cari pelanggan dari daftar."
      aksi={
        <Link href="/pelanggan" className={gaya.tautanAksi}>
          Ke daftar pelanggan
        </Link>
      }
    />
  );
}
