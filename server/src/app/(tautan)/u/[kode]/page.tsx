import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ambilDb } from "@/db/koneksi";
import type { Berkas, UnggahPelanggan } from "@/kontrak/berkas/kontrak";
import { waktuSingkat } from "@/komponen/format-waktu";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { klienDariHeader } from "@/modul/tautan/penawaran";
import { bacaUnggahPelanggan } from "@/modul/tautan/unggah";
import { GalatAplikasi } from "@/umum/galat";
import gaya from "../../p/penawaran.module.css";
import gu from "../unggah.module.css";
import { PanelUnggah, teksUkuran } from "./PanelUnggah";

type PropsHalaman = { params: Promise<{ kode: string }> };

// Tautan pribadi pelanggan: jangan diindeks dan jangan bocorkan alamat lewat Referer.
export const metadata: Metadata = {
  title: "Kirim file desain - Desain Aja Dulu",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function NamaJenis({ tipe }: { tipe: Berkas["tipe"] }): string {
  return tipe === "application/pdf" ? "PDF" : "Gambar";
}

function DaftarDiterima({ berkas }: { berkas: Berkas[] }): ReactNode {
  if (berkas.length === 0) return null;
  return (
    <section className={gaya.kartu} aria-labelledby="judul-diterima">
      <h2 id="judul-diterima">File yang sudah diterima ({berkas.length})</h2>
      <ul className={gu.daftarBerkas}>
        {berkas.map((b) => (
          <li key={b.id}>
            <a className={gu.barisBerkas} href={b.url} target="_blank" rel="noopener noreferrer">
              <span className={gu.ikonBerkas} aria-label={NamaJenis({ tipe: b.tipe })}>
                <Ikon nama={b.tipe === "application/pdf" ? "penawaran" : "galeri"} ukuran={20} />
              </span>
              <span className={gu.namaBerkas}>
                <strong>{b.nama}</strong>
                <span className={gu.petunjuk}>
                  {teksUkuran(b.ukuranByte)} · Diterima {waktuSingkat(b.diunggahPada)}
                </span>
              </span>
              <span className={gu.centang} aria-label="Diterima">
                <Ikon nama="centang" ukuran={22} />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Isi({ kode, u }: { kode: string; u: UnggahPelanggan }): ReactNode {
  const sisa = Math.max(0, u.batas.jumlahMaksimal - u.berkas.length);
  const jenis = u.batas.tipeDiizinkan.map((t) => (t === "application/pdf" ? "PDF" : t.slice(6).toUpperCase())).join(", ");
  return (
    <>
      <section>
        <h1 className={gaya.judul}>Kirim file desain</h1>
        <p className={gaya.keterangan}>
          Pesanan <strong>{u.pesanan.nomor}</strong>
          {u.pesanan.judul === null ? null : ` · ${u.pesanan.judul}`}
        </p>
        {u.namaPelanggan === null ? null : <p className={gaya.keterangan}>Untuk: {u.namaPelanggan}</p>}
      </section>
      <section className={gaya.kartu} aria-label="Panduan">
        <ul className={gu.panduan}>
          <li>
            <Ikon nama="galeri" ukuran={20} /> Kirim file asli (bukan tangkapan layar)
          </li>
          <li>
            <Ikon nama="penawaran" ukuran={20} /> Jenis yang diterima: <strong>{jenis.replace("JPEG", "JPG")}</strong>
          </li>
          <li>
            <Ikon nama="unggah" ukuran={20} /> Maksimal <strong>{teksUkuran(u.batas.ukuranMaksimalByte)}</strong> per file,{" "}
            {u.batas.jumlahMaksimal} file per pesanan
          </li>
        </ul>
      </section>
      <PanelUnggah kode={kode} batas={u.batas} sisa={sisa} alasanTutup={u.alasanTidakBoleh} />
      <DaftarDiterima berkas={u.berkas} />
      <p className={gu.catatanKaki}>File hanya bisa dilihat tim Desain Aja Dulu. Tautan ini berlaku sampai pesanan selesai.</p>
    </>
  );
}

async function IsiHalaman({ params }: PropsHalaman): Promise<ReactNode> {
  const { kode } = await params;
  await connection();
  let unggah: UnggahPelanggan;
  try {
    ({ unggah } = await bacaUnggahPelanggan(ambilDb(), kode, klienDariHeader(await headers())));
  } catch (galat) {
    if (galat instanceof GalatAplikasi && galat.kode === "TIDAK_DITEMUKAN") notFound();
    if (galat instanceof GalatAplikasi && galat.kode === "TERLALU_BANYAK_PERMINTAAN") {
      return (
        <main className={gaya.tidakDitemukan}>
          <h1>Terlalu banyak percobaan</h1>
          <p>Tunggu beberapa menit lalu buka tautan dari DAD lagi.</p>
        </main>
      );
    }
    throw galat;
  }
  return (
    <div className={`${gaya.halaman} ${gaya.halamanTanpaAksi}`}>
      <header className={gaya.kepala}>
        <div className={gaya.merek}>
          <Image src="/logo-dad.png" alt="" width={40} height={40} preload />
          <div>
            <strong>Desain Aja Dulu</strong>
            <span>Print &amp; Signage</span>
          </div>
        </div>
      </header>
      <main className={gaya.isi}>
        <Isi kode={kode} u={unggah} />
      </main>
    </div>
  );
}

/** Unggah file asli pelanggan lewat tautan berkode acak, tanpa akun dan tanpa kompresi WhatsApp (TASK-050; DSN-01). */
export default function HalamanUnggahPelanggan(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={4} label="Memuat halaman unggah" />}>
      <IsiHalaman {...props} />
    </Suspense>
  );
}
