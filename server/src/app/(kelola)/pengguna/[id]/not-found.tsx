import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../_umum/kelola.module.css";

export default function PenggunaTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="pengguna"
      judul="Akun tidak ditemukan"
      penjelasan="Akun ini tidak ada. Akun karyawan tidak pernah dihapus, jadi periksa kembali tautannya."
      aksi={
        <Link href="/pengguna" className={gaya.tautanAksi}>
          Ke daftar pengguna
        </Link>
      }
    />
  );
}
