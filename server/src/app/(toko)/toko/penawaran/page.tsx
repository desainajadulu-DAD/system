import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { bacaKatalogToko, bacaProfilToko } from "../_data/repositori-toko";
import { FormPenawaran } from "./FormPenawaran";
import gaya from "../toko.module.css";

export const metadata = { title: "Minta penawaran" };

type PropsHalaman = { searchParams: Promise<{ produk?: string }> };

async function IsiHalamanPenawaran({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [{ produk: kode }, profil, { produk }] = await Promise.all([searchParams, bacaProfilToko(), bacaKatalogToko()]);
  const terpilih = produk.find((p) => p.kode === kode) ?? null;
  return (
    <>
      <h1 className={gaya.judulHalaman}>Minta penawaran</h1>
      <p className={gaya.subjudul}>
        Ceritakan kebutuhan Anda. Tim DAD meninjau lalu mengirim penawaran berisi rincian pekerjaan, harga, DP, dan ketentuan
        untuk Anda setujui. Belum ada pembayaran di tahap ini.
      </p>
      <FormPenawaran profil={profil} produk={produk} terpilih={terpilih} />
    </>
  );
}

export default function HalamanPenawaran(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat formulir" />}>
      <IsiHalamanPenawaran {...props} />
    </Suspense>
  );
}
