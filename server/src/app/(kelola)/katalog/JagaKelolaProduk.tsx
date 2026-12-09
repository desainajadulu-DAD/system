import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { LABEL_PERAN } from "../_umum/menu-peran";
import { bacaPeranContoh } from "../_umum/peran-contoh";
import { PERAN_KELOLA_PRODUK } from "./_data/aturan-produk";
import gaya from "../_umum/kelola.module.css";

/**
 * Formulir produk hanya untuk Owner (keputusan N18a). Peran lain yang membuka alamatnya langsung mendapat
 * penjelasan dan jalan kembali ke katalog; pemeriksaan sungguhan tetap di repositori dan nanti di API.
 */
export async function JagaKelolaProduk({ hrefKembali, children }: { hrefKembali: string; children: ReactNode }): Promise<ReactNode> {
  const peran = await bacaPeranContoh();
  if (PERAN_KELOLA_PRODUK.has(peran)) return children;
  return (
    <LayarKosong
      ikon="katalog"
      judul="Hanya Owner yang mengubah data produk"
      penjelasan={`Peran ${LABEL_PERAN[peran]} bisa melihat katalog${peran === "MANAGER" || peran === "ADMIN" ? " dan mengusulkan perubahan harga" : ""}.`}
      aksi={
        <Link href={hrefKembali} className={gaya.tautanAksi}>
          Kembali ke katalog
        </Link>
      }
    />
  );
}
