import type { Metadata } from "next";
import { situs } from "@/app/layanan/data";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { bacaKatalogToko, cariProdukToko, bacaProfilToko } from "../../_data/repositori-toko";
import { TombolFavorit } from "../../_komponen/TombolFavorit";
import { HargaProduk, LencanaDemo, namaKategori } from "../../_komponen/Umum";
import { GridProduk } from "../../_komponen/KartuProduk";
import { produkTerkait } from "@/modul/toko/katalog";
import { Detail } from "./Detail";
import gaya from "../../toko.module.css";

type PropsHalaman = { params: Promise<{ kode: string }> };

export async function generateMetadata({ params }: PropsHalaman): Promise<Metadata> {
  const produk = await cariProdukToko((await params).kode);
  if (produk && !produk.demo)
    return {
      title: produk.nama,
      description: produk.deskripsi,
      alternates: { canonical: situs + "toko/produk/" + encodeURIComponent(produk.kode) },
    };
  return { robots: { index: false }, title: produk?.nama ?? "Produk tidak ditemukan" };
}

/** Detail produk atau layanan (TASK-130). Estimasi dan kebutuhan berkas hanya tampil bila diatur admin. */
async function IsiDetailProduk({ params }: PropsHalaman): Promise<ReactNode> {
  const kode = (await params).kode;
  const [produk, { kategori, produk: daftar }] = await Promise.all([cariProdukToko(kode), bacaKatalogToko()]);
  if (produk === undefined) notFound();
  const sejenis = produkTerkait(produk, daftar);
  const terkait = [
    ...sejenis,
    ...daftar.filter(
      (p) => p.kode !== produk.kode && p.jalur === produk.jalur && !sejenis.some((i) => i.kode === p.kode),
    ),
  ].slice(0, 4);
  const profil = await bacaProfilToko();
  return (
    <>
      {!produk.demo && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": produk.jalur === "PROYEK" ? "Service" : "Product",
              name: produk.nama,
              description: produk.deskripsi,
              image: produk.foto.map((f) => f.url),
            }).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <Link href="/toko/katalog" className={gaya.kembali}>
        <Ikon nama="kiri" ukuran={20} />
        Katalog
      </Link>
      <Detail key={produk.kode} produk={produk} batas={profil.batasUnggah}>
        <div className={gaya.kepalaDetail}>
          <div>
            <p className={gaya.keterangan}>
              {namaKategori(kategori, produk.kategoriKode)} {produk.demo ? <LencanaDemo /> : null}
            </p>
            <h1 className={gaya.judulHalaman}>{produk.nama}</h1>
          </div>
          <TombolFavorit kode={produk.kode} nama={produk.nama} />
        </div>
        <HargaProduk produk={produk} />

        <p>{produk.deskripsi}</p>
        {produk.estimasiPengerjaan !== null || produk.kebutuhanBerkas !== null ? (
          <dl className={gaya.daftarFakta}>
            {produk.estimasiPengerjaan !== null ? (
              <>
                <dt>Estimasi pengerjaan</dt>
                <dd>{produk.estimasiPengerjaan}</dd>
              </>
            ) : null}
            {produk.kebutuhanBerkas !== null ? (
              <>
                <dt>Yang perlu disiapkan</dt>
                <dd>{produk.kebutuhanBerkas}</dd>
              </>
            ) : null}
          </dl>
        ) : null}
      </Detail>
      {terkait.length > 0 && (
        <section>
          <h2 className={gaya.judulBagian}>Produk lainnya</h2>
          <GridProduk produk={terkait} label="Produk terkait" />
        </section>
      )}
    </>
  );
}

export default function DetailProduk(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat produk" />}>
      <IsiDetailProduk {...props} />
    </Suspense>
  );
}
