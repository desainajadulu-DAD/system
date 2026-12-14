import Link from "next/link";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { bacaKatalogToko, bacaProfilToko } from "../_data/repositori-toko";
import { FormPenawaran } from "./FormPenawaran";
import gaya from "../toko.module.css";
import desain from "./penawaran.module.css";

export const metadata = { title: "Minta penawaran" };

type PropsHalaman = { searchParams: Promise<{ produk?: string }> };

async function IsiHalamanPenawaran({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [{ produk: kode }, profil, { produk }] = await Promise.all([searchParams, bacaProfilToko(), bacaKatalogToko()]);
  const terpilih = produk.find((p) => p.kode === kode) ?? null;
  return (
    <div className={desain.halaman}>
      <Link href={terpilih ? `/toko/produk/${encodeURIComponent(terpilih.kode)}` : "/toko/katalog"} className={gaya.kembali}>
        <Ikon nama="kiri" ukuran={20} />
        {terpilih ? `Kembali ke ${terpilih.nama}` : "Kembali ke katalog"}
      </Link>
      <h1 className={gaya.judulHalaman}>Minta penawaran</h1>
      <p className={gaya.subjudul}>
        Ceritakan kebutuhan Anda agar tim DAD bisa meninjau spesifikasi dan menyiapkan penawaran.
      </p>
      <FormPenawaran profil={profil} produk={produk} terpilih={terpilih} />
    </div>
  );
}

export default function HalamanPenawaran(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat formulir" />}>
      <IsiHalamanPenawaran {...props} />
    </Suspense>
  );
}
