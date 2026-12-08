import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarKosong } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { cariPesananContoh } from "../_data/pesanan-contoh";
import { hariIniWib, RincianPesanan } from "../RincianPesanan";
import gaya from "../../_umum/kelola.module.css";

type PropsHalaman = { params: Promise<{ nomor: string }> };

export async function generateMetadata({ params }: PropsHalaman): Promise<{ title: string }> {
  return { title: `${decodeURIComponent((await params).nomor)} · Sistem DAD` };
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ nomor }, hariIni] = await Promise.all([params, hariIniWib()]);
  const pesanan = cariPesananContoh(decodeURIComponent(nomor));
  if (pesanan === undefined) notFound();
  return (
    <>
      <KepalaHalaman judul={pesanan.nomor} keterangan={`${pesanan.produk} untuk ${pesanan.pelanggan}`} />
      <JagaAkses kode="pesanan">
        <Kartu>
          <RincianPesanan pesanan={pesanan} hariIni={hariIni} />
        </Kartu>
        <section className={gaya.bagian} aria-labelledby="judul-garis-waktu">
          <h2 id="judul-garis-waktu" className={gaya.judulBagian}>
            Garis waktu dan pembayaran
          </h2>
          <Kartu>
            <LayarKosong
              tingkatJudul={3}
              ikon="pesanan"
              judul="Belum tersedia di kerangka"
              penjelasan="Garis waktu, desain, dan pembayaran pesanan dibuat bersama modul Pesanan (PSN) dan Pembayaran (BYR)."
            />
          </Kartu>
        </section>
      </JagaAkses>
    </>
  );
}

/** Detail pesanan contoh (kerangka TASK-008); alamatnya bisa dibuka langsung dan dimuat ulang. */
export default function HalamanDetailPesanan({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <IsiDetail params={params} />
    </Suspense>
  );
}
