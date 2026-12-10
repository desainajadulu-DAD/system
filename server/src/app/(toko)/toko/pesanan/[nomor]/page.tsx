import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { bacaProfilToko } from "../../_data/repositori-toko";
import { StatusPesanan } from "./StatusPesanan";

type PropsHalaman = { params: Promise<{ nomor: string }>; searchParams: Promise<{ baru?: string }> };

export async function generateMetadata({ params }: PropsHalaman): Promise<{ title: string }> {
  return { title: `Pesanan ${decodeURIComponent((await params).nomor)}` };
}

async function IsiHalamanStatusPesanan({ params, searchParams }: PropsHalaman): Promise<ReactNode> {
  const [{ nomor }, { baru }, profil] = await Promise.all([params, searchParams, bacaProfilToko()]);
  return <StatusPesanan nomor={decodeURIComponent(nomor)} baru={baru === "1"} profil={profil} />;
}

export default function HalamanStatusPesanan(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat pesanan" />}>
      <IsiHalamanStatusPesanan {...props} />
    </Suspense>
  );
}
