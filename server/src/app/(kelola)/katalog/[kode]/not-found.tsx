import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gaya from "../../_umum/kelola.module.css";

export default function ProdukTidakDitemukan(): ReactNode {
  return (
    <LayarKosong
      ikon="katalog"
      judul="Produk tidak ditemukan"
      penjelasan="Produk dengan kode ini tidak ada atau sudah dihapus. Periksa kembali tautannya."
      aksi={
        <Link href="/katalog" className={gaya.tautanAksi}>
          Ke katalog
        </Link>
      }
    />
  );
}
