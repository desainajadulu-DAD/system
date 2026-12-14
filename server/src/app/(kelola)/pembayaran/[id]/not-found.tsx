import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../_umum/kelola.module.css";

export default function PembayaranTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="pembayaran"
      judul="Pembayaran tidak ditemukan"
      penjelasan="Pembayaran ini tidak ada atau sudah tidak bisa dibuka. Periksa kembali tautannya."
      aksi={
        <Link href="/pembayaran" className={gaya.tautanAksi}>
          Ke daftar pembayaran
        </Link>
      }
    />
  );
}
