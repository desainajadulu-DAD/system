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
      images: [situs + "landing/" + j.foto + ".webp"],
    },
    icons: { icon: "/landing/dad.webp" },
  };
}
export default async function Layanan(props: Props): Promise<ReactNode> {
  const j = await detail(props);
  const tautan =
    "https://wa.me/6281234915936?text=" +
    encodeURIComponent("Halo DAD, saya ingin konsultasi " + j.nama + ". Kebutuhan usaha saya ...");
  const schema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: j.judul,
    description: j.deskripsi,
    url: j.url,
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
                className={j.slug==="workshop" ? s.gerobak : undefined}
                width={1200}
                height={800}
                alt={j.alt}
                src={"/landing/" + j.foto + ".webp"}
                unoptimized
                preload
              />
              <figcaption>
                {j.slug==="workshop" ? "Referensi gerobak kopi dari situs DAD" : "Ilustrasi konsep desain"}
              </figcaption>
            </figure>
          )}
        </section>
        <section className={s.about}>
          <div className={s.wrap}>
            <h2>Mulai dari kebutuhan Anda</h2>
            <div className={s.grid}>
              {j.contoh.map(([nama, isi]) => (
                <article key={nama}>
                  <h3>{nama}</h3>
                  <p>{isi}</p>
                  <a href={whatsapp("saya ingin membahas " + nama + " untuk usaha saya.")}>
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
