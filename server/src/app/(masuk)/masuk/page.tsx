import Image from "next/image";
import Link from "next/link";
import { Ikon } from "@/komponen/ikon";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { FormMasuk } from "./FormMasuk";
import gaya from "./masuk.module.css";

export const metadata: Metadata = { title: "Masuk · Sistem DAD", robots: { index: false, follow: false } };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function IsiMasuk({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const { lanjut } = await searchParams;
  return <FormMasuk lanjut={typeof lanjut === "string" ? lanjut : undefined} />;
}

function Merek(): ReactNode {
  return (
    <Link className={gaya.merek} href="/">
      <Image src="/landing/dad.webp" width={54} height={54} alt="" unoptimized />
      <div>
        <strong>Desain Aja Dulu</strong>
        <span>Workshop and Print Shop</span>
      </div>
    </Link>
  );
}

export default function HalamanMasuk(props: PropsHalaman): ReactNode {
  return (
    <main className={gaya.halaman}>
      <div className={gaya.bingkai}>
        <aside className={gaya.intro}>
          <Merek />
          <p className={gaya.judul}>
            Semua Ide,
            <br />
            Satu Ruang
            <br />
            <em>Kreatif.</em>
          </p>
          <p className={gaya.deskripsi}>Kelola proyek, produksi, dan kreativitas Anda bersama Desain Aja Dulu.</p>
          <ul className={gaya.fitur}>
            <li>
              <Ikon nama="desain" />
              Manajemen Proyek
            </li>
            <li>
              <Ikon nama="printer" />
              Produksi &amp; Desain
            </li>
            <li>
              <Ikon nama="pengguna" />
              Kolaborasi Tim
            </li>
          </ul>
        </aside>
        <section className={gaya.panel} aria-label="Masuk ke web manajemen">
          <Merek />
          <Suspense fallback={<KerangkaMemuat baris={3} label="Memuat formulir masuk" />}>
            <IsiMasuk {...props} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
