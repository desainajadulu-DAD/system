import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { bacaProfilToko, cariPenawaranToko } from "../../_data/repositori-toko";
import { RincianPenawaran } from "./RincianPenawaran";

type PropsHalaman = { params: Promise<{ nomor: string }> };

export async function generateMetadata({ params }: PropsHalaman): Promise<{ title: string }> {
  return { title: `Penawaran ${decodeURIComponent((await params).nomor)}` };
}

async function IsiHalamanPenawaran({ params }: PropsHalaman): Promise<ReactNode> {
  const nomor = decodeURIComponent((await params).nomor);
  const [penawaran, profil] = await Promise.all([cariPenawaranToko(nomor), bacaProfilToko()]);
  if (penawaran === undefined) notFound();
  return <RincianPenawaran contoh={penawaran} profil={profil} />;
}

/** Penawaran dari staf untuk diperiksa, disetujui, atau ditolak pelanggan (TASK-131). */
export default function HalamanPenawaran(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat penawaran" />}>
      <IsiHalamanPenawaran {...props} />
    </Suspense>
  );
}
