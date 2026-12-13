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

/** Halaman masuk web manajemen (TASK-143): akun pribadi, tanpa akun bersama. */
export default function HalamanMasuk(props: PropsHalaman): ReactNode {
  return (
    <main className={gaya.halaman}>
      <div className={gaya.panel}>
        <span className={gaya.logo} aria-hidden="true">
          DAD
        </span>
        <div>
          <h1 className={gaya.judul}>Masuk ke web manajemen</h1>
          <p className={gaya.keterangan}>Gunakan nomor HP dan kata sandi akun pribadi Anda.</p>
        </div>
        <Suspense fallback={<KerangkaMemuat baris={3} label="Memuat formulir masuk" />}>
          <IsiMasuk {...props} />
        </Suspense>
        <p className={gaya.kaki}>
          <strong>Desain Aja Dulu</strong>
          Workshop &amp; Printshop
        </p>
      </div>
    </main>
  );
}
