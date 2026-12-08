import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../_umum/kelola.module.css";

export default function PesananTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="pesanan"
      judul="Pesanan tidak ditemukan"
      penjelasan="Nomor pesanan ini tidak ada atau sudah tidak bisa dibuka. Periksa kembali tautannya."
      aksi={
        <Link href="/pesanan" className={gaya.tautanAksi}>
          Ke daftar pesanan
        </Link>
      }
    />
  );
}
