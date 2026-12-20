import { sumberDataDariEnv } from "@/contoh/sumber-data";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarKosong } from "@/komponen/KeadaanLayar";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { menuWeb } from "../_umum/menu-peran";
import { bacaPeran } from "../_umum/pelaku";
import gaya from "../_umum/kelola.module.css";

export const metadata: Metadata = { title: "Beranda · Sistem DAD" };

async function AksesCepat(): Promise<ReactNode> {
  const modul = menuWeb(await bacaPeran(), sumberDataDariEnv()).filter((m) => m.kode !== "beranda");
  if (modul.length === 0) {
    return <LayarKosong judul="Belum ada modul untuk peran ini" penjelasan="Hubungi Owner untuk mengatur menu peran Anda." />;
  }
  return (
    <div className={gaya.kisi}>
      {modul.map((m) => (
        <Kartu key={m.kode} href={`/${m.kode}`} kaca>
          <span className={gaya.isiKartuModul}>
            <span className={gaya.ikonModul}>
              <Ikon nama={m.kode} />
            </span>
            <span className={gaya.namaModul}>{m.label}</span>
            <span className={gaya.keteranganModul}>{m.keterangan}</span>
          </span>
        </Kartu>
      ))}
    </div>
  );
}

export default function HalamanBeranda(): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Beranda" keterangan="Akses cepat ke modul sesuai peran Anda." />
      <Kartu kaca>
        <LayarKosong
          ikon="laporan"
          judul="Ringkasan hari ini belum tersedia"
          penjelasan="Angka omzet, pesanan, dan tugas hari ini dibuat bersama modul Laporan (LAP). Kerangka ini hanya menyiapkan tempatnya."
        />
      </Kartu>
      <section className={gaya.bagian} aria-labelledby="judul-akses-cepat">
        <h2 id="judul-akses-cepat" className={gaya.judulBagian}>
          Akses cepat
        </h2>
        <Suspense fallback={<KerangkaMemuat baris={3} />}>
          <AksesCepat />
        </Suspense>
      </section>
    </>
  );
}
