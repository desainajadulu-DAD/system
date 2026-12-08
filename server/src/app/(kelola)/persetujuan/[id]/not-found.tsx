import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../_umum/kelola.module.css";

export default function PersetujuanTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="persetujuan"
      judul="Permintaan tidak ditemukan"
      penjelasan="Permintaan ini tidak ada atau bukan permintaan yang Anda ajukan. Periksa kembali tautannya."
      aksi={
        <Link href="/persetujuan" className={gaya.tautanAksi}>
          Ke antrean persetujuan
        </Link>
      }
    />
  );
}
