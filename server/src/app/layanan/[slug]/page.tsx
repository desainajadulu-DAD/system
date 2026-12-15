import { alamatGaleri } from "../galeri";
import { daftar } from "../pilihan";
import { whatsapp } from "@/modul/toko/publik";
import { Pratinjau } from "../../Pratinjau";
import { Kepala, Kaki } from "../../NavigasiPublik";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { jasa, situs } from "../data";
import { Pengukuran } from "../../Pengukuran";
import s from "../../landing.module.css";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams(): { slug: string }[] {
  return jasa.map(({ slug }) => ({ slug }));
}
async function detail({ params }: Props) {
  const { slug } = await params;
  const item = jasa.find((j) => j.slug === slug);
  if (!item) notFound();
  return { ...item, url: situs + "layanan/" + slug };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const j = await detail(props);
  const title = j.seo + " | Desain Aja Dulu";
  return {
    title,
    description: j.deskripsi,
    alternates: { canonical: j.url },
    openGraph: {
      title,
      description: j.deskripsi,
      url: j.url,
      locale: "id_ID",
      siteName: "Desain Aja Dulu",
      type: "website",
      images: [{ url: situs + "landing/" + j.foto + ".webp", alt: j.alt, type: "image/webp" }],
    },
    twitter: { card: "summary_large_image", title, description: j.deskripsi, images: [situs + "landing/" + j.foto + ".webp"] },
    icons: { icon: "/landing/dad.webp" },
  };
}
export default async function Layanan(props: Props): Promise<ReactNode> {
  const j = await detail(props);
  const tautan = whatsapp("saya ingin konsultasi " + j.nama + ". Kebutuhan usaha saya ...");
  const schema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: j.judul,
    description: j.deskripsi,
    url: j.url,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: j.nama,
      itemListElement: daftar[j.slug].map((item) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: item.nama, url: j.url + "#" + item.id },
      })),
    },
    image: situs + "landing/" + j.foto + ".webp",
    areaServed: "Tebing Tinggi",
    provider: { "@id": situs + "#bisnis", "@type": "LocalBusiness", name: "Desain Aja Dulu", url: situs },
  };
  return (
    <div className={s.root}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <Kepala aktif={j.slug} />
      <main className={s.detail}>
        <section className={s.split}>
          <div>
            <div className={s.tag}>{j.nama} · Tebing Tinggi</div>
            <h1>{j.judul}</h1>
            <p>{j.pembuka}</p>
            <a className={s.cta} href={tautan}>
              <MessageCircle />
              Konsultasi WhatsApp
            </a>
          </div>
          {j.slug === "aplikasi-custom" ? (
            <div className={s.demoLayanan}>
              <Pratinjau konsultasi />
            </div>
          ) : (
            <figure>
              <Image
                className={j.slug === "workshop" ? s.gerobak : undefined}
                width={1200}
                height={800}
                alt={j.alt}
                src={"/landing/" + j.foto + ".webp"}
                unoptimized
                preload
              />
              <figcaption>
                {j.slug === "workshop" ? "Referensi gerobak kopi dari situs DAD" : "Ilustrasi konsep desain"}
              </figcaption>
            </figure>
          )}
        </section>
        <section className={s.about}>
          <div className={s.wrap}>
            <h2>Mulai dari kebutuhan Anda</h2>
            {j.slug !== "aplikasi-custom" && (
              <p>
                {j.slug === "workshop"
                  ? "Kapan proyek harus selesai? Kirim ukuran, lokasi dan tanggal yang Anda butuhkan agar tim DAD bisa memeriksa jadwal produksi."
                  : "Jumlah minimum dan waktu cetak mengacu pada katalog sebelumnya. Konfirmasikan bahan, jumlah dan jadwal terbaru dengan tim DAD sebelum memesan."}
              </p>
            )}
            <div className={s.grid}>
              {daftar[j.slug].map(({ id, nama, panduan, acuan }) => (
                <article key={id} id={id} tabIndex={-1}>
                  <h3>{nama}</h3>
                  <p>{panduan}</p>
                  {acuan && <p className={s.acuan}>{acuan}</p>}
                  {alamatGaleri(id)&&<div><Link href={alamatGaleri(id)??"/"}>Lihat galeri konsep</Link></div>}
                  <a href={whatsapp(j.slug === "workshop"
                    ? "saya ingin membahas " + nama + ". Kapan proyek ini bisa selesai? Target saya ..."
                    : "saya ingin membahas " + nama + " untuk usaha saya.")}>
                    Tanya tentang {nama} <ArrowUpRight size={16} />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className={s.wrap}>
          <h2>{j.tanya}</h2>
          <p>{j.jawab}</p>
          <div className={s.actions}>
            <Link href={"/#panduan-" + (j.slug === "workshop" ? "gerobak" : j.slug === "printshop" ? "kemasan" : "kasir")}>
              Baca panduan <ArrowUpRight />
            </Link>
            <Link href="/#paket">
              Susun paket usaha <ArrowUpRight />
            </Link>
            <a className={s.cta} href={tautan}>
              Diskusikan {j.nama}
              <ArrowUpRight />
            </a>
            <Link
              href={
                j.foto === "pos"
                  ? "/#aplikasi-custom"
                  : "/toko/katalog?jalur=" + (j.slug === "workshop" ? "PROYEK" : "CETAK")
              }
            >
              {j.foto === "pos" ? "Lihat teknologi DAD" : "Buka katalog"}
              <ArrowUpRight />
            </Link>
          </div>
        </section>
      </main>
      <Kaki />
      <Pengukuran layanan={j.slug} />
    </div>
  );
}
