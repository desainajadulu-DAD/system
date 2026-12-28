import { tokoPublik } from "@/modul/toko/publik";
import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { FormLacak } from "./FormLacak";
import gaya from "../../toko.module.css";

export const metadata = { title: "Lacak pesanan" };

/** Lacak semua pesanan DAD: cetak, proyek workshop, gabungan, dan toko online (TASK-058). */
export default function HalamanLacak(): ReactNode {
  return (
    <>
      <Link href={tokoPublik ? "/toko" : "/toko/pesanan"} className={gaya.kembali}>
        <Ikon nama="kiri" ukuran={20} />
        {tokoPublik ? "Kembali ke toko" : "Pesanan saya"}
      </Link>
      <h1 className={gaya.judulHalaman}>Lacak pesanan</h1>
      <p className={gaya.subjudul}>
        Untuk semua pesanan Desain Aja Dulu: cetak, desain, signage, booth, gerobak, dan pesanan toko online.
      </p>
      <section className={gaya.kotak} aria-label="Formulir lacak pesanan">
        <FormLacak />
      </section>
      <p className={gaya.keterangan}>
        Sudah menerima tautan status dari DAD? Buka tautan itu langsung; tidak perlu mengisi formulir ini.
      </p>
    </>
  );
}
