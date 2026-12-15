import type { Metadata } from "next";
import { situs } from "@/app/layanan/data";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { bacaKatalogToko, cariProdukToko } from "../../_data/repositori-toko";
import { TombolFavorit } from "../../_komponen/TombolFavorit";
import { HargaProduk, Ilustrasi, LencanaDemo, namaKategori } from "../../_komponen/Umum";
import { GridProduk } from "../../_komponen/KartuProduk";
import { produkTerkait } from "@/modul/toko/katalog";
import { PemilihProduk } from "./PemilihProduk";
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
  const terkait = produkTerkait(produk, daftar);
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
      <div className={gaya.tataDetail}>
        <div>
          <Ilustrasi produk={produk} besar />
          {produk.foto.length>1&&<details>
            <summary>Semua foto ({produk.foto.length})</summary>
            {produk.foto.slice(1).map((foto,i)=><Ilustrasi key={i} produk={{...produk,foto:[foto]}} besar />)}
          </details>}
        </div>
        <div>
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
          <h2 className={gaya.judulBagian}>Deskripsi</h2>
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
          <PemilihProduk produk={produk} />
        </div>
      </div>
      {terkait.length > 0 && (
        <section>
          <h2 className={gaya.judulBagian}>Pilihan lain dalam kategori ini</h2>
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
