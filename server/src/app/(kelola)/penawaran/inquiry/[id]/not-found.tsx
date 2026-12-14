import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../../_umum/kelola.module.css";

export default function InquiryTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="penawaran"
      judul="Inquiry tidak ditemukan"
      penjelasan="Inquiry ini tidak ada atau sudah tidak bisa dibuka. Periksa kembali tautannya."
      aksi={
        <Link href="/penawaran" className={gaya.tautanAksi}>
          Ke daftar penawaran
        </Link>
      }
    />
  );
}
