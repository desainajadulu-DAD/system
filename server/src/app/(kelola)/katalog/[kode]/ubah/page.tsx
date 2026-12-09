import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../../_umum/peran-contoh";
import { produkMenurutKode } from "../../_data/cari-produk";
import { FormProduk } from "../../FormProduk";
import { JagaKelolaProduk } from "../../JagaKelolaProduk";

type PropsHalaman = { params: Promise<{ kode: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Ubah produk · Sistem DAD" };
}

async function IsiUbah({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const hasil = await produkMenurutKode(pelaku, kode);
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Produk gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  return (
    <>
      <KepalaHalaman
        judul={`Ubah ${hasil.data.kode} · ${hasil.data.nama}`}
        keterangan="Kode dan jalur tidak bisa diubah. Varian, harga, dan status diubah di halaman produk."
      />
      <JagaKelolaProduk hrefKembali={`/katalog/${hasil.data.kode}`}>
        <FormProduk produk={hasil.data} />
      </JagaKelolaProduk>
    </>
  );
}

/** Ubah data produk (MST-02); hanya Owner (keputusan N18a). */
export default function HalamanUbahProduk({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="katalog">
        <IsiUbah params={params} />
      </JagaAkses>
    </Suspense>
  );
}
