import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";

export default function TidakDitemukanToko(): ReactNode {
  return (
    <LayarKosong
      judul="Halaman tidak ditemukan"
      penjelasan="Produk, pesanan, atau penawaran ini tidak ada atau sudah tidak tersedia."
      aksi={<Link href="/toko/katalog">Kembali ke katalog</Link>}
    />
  );
}
