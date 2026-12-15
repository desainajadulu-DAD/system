import type { Metadata } from "next";
import landing from "@/app/landing.module.css";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Kepala, Kaki } from "@/app/NavigasiPublik";
import { whatsapp } from "@/modul/toko/publik";
import { galeri, kodeGaleri } from "../../galeri";
import s from "@/app/(kelola)/katalog/master.module.css";
export function generateStaticParams(): { kode: string }[] {
  return kodeGaleri.map((kode) => ({ kode }));
}
type Props = { params: Promise<{ kode: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = galeri((await params).kode);
  if (!p) notFound();
  return {
    title: p.nama + " · Galeri DAD",
    description: p.panduan,
    openGraph: { images: ["https://www.desainajadulu.com" + p.foto[0]] },
  };
}
export default async function Halaman({ params }: Props): Promise<React.ReactNode> {
  const p = galeri((await params).kode);
  if (!p) notFound();
  return (
    <div className={landing.root}>
      <Kepala />
      <main className={s.public}>
        <p>Desain Aja Dulu · Galeri konsep</p>
        <h1>{p.nama}</h1>
        <p>{p.panduan}</p>
        <div className={s.photos}>
          {p.foto.map((url, i) => (
            <a key={url} href={url}>
              <Image unoptimized src={url} width={512} height={512} alt={p.nama + " · ilustrasi " + String(i + 1)} />
            </a>
          ))}
        </div>
        <p>Visual konsep dari Google Stitch. Bahan, warna dan hasil akhir mengikuti spesifikasi yang disepakati.</p>
        <a className={s.wa} href={whatsapp("Halo DAD, saya ingin membahas " + p.nama + ".")}>
          Konsultasi di WhatsApp
        </a>
      </main>
      <Kaki />
    </div>
  );
}
