import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { PenyediaSnackbar } from "@/komponen/Snackbar";
import { bacaProfilToko } from "./_data/repositori-toko";
import { PitaLuring } from "@/komponen/Luring";
import { NavAtas, NavBawah, TautanAkun } from "./_komponen/Navigasi";
import gaya from "./toko.module.css";

export const metadata: Metadata = {
  title: { default: "Toko Desain Aja Dulu", template: "%s · Toko Desain Aja Dulu" },
  description: "Pesan cetak, desain, signage, booth, dan gerobak custom dari Desain Aja Dulu, Tebing Tinggi.",
};

export const viewport: Viewport = { themeColor: "#FFFFFF", width: "device-width", initialScale: 1 };

/**
 * Tata letak toko online pelanggan (TASK-130): header dengan merek dan menu, pita DEMO selama data
 * contoh dipakai, pita luring, dan menu bawah di HP. Terpisah dari web manajemen (kelola).
 */
export default async function TataLetakToko({ children }: { children: ReactNode }): Promise<ReactNode> {
  const profil = await bacaProfilToko();
  return (
    <PenyediaSnackbar>
      <div className={gaya.kerangka}>
        <a href="#isi" className={gaya.lewati}>
          Lewati ke isi
        </a>
        {profil.mode === "DEMO" ? (
          <div className={gaya.pitaDemo} role="note">
            MODE DEMO · Produk, harga, dan pesanan di sini hanya contoh dan tidak diproses.
          </div>
        ) : null}
        <PitaLuring>Anda sedang luring. Katalog mungkin bukan yang terbaru dan pesanan belum bisa dikirim.</PitaLuring>
        <header className={gaya.header}>
          <div className={gaya.headerIsi}>
            <Link href="/toko" className={gaya.merek}>
              <span className={gaya.logo} aria-hidden="true">
                DAD
              </span>
              <span className={gaya.namaMerek}>
                <strong>{profil.nama}</strong>
                <small>{profil.keterangan}</small>
              </span>
            </Link>
            <Suspense fallback={null}>
              <NavAtas />
            </Suspense>
            <Suspense fallback={null}>
              <TautanAkun />
            </Suspense>
          </div>
        </header>
        <main id="isi" className={gaya.isi}>
          {children}
        </main>
        <footer className={gaya.kaki}>
          <p>
            {profil.nama} · {profil.keterangan}
          </p>
          <p>
            <Link href="/toko/bantuan">Bantuan dan kebijakan</Link>
          </p>
        </footer>
        <Suspense fallback={null}>
          <NavBawah />
        </Suspense>
      </div>
    </PenyediaSnackbar>
  );
}
