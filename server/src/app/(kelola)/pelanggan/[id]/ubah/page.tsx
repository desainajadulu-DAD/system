import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../../_umum/pelaku";
import { bolehKelolaPelanggan, repositoriPelanggan } from "../../_data/repositori-pelanggan";
import { HanyaLihat } from "../../HanyaLihat";
import { FormPelanggan } from "../../FormPelanggan";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Ubah pelanggan · Sistem DAD" };
}

async function IsiUbah({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const idPelanggan = decodeURIComponent(id);
  if (!bolehKelolaPelanggan(pelaku.peran)) return <HanyaLihat kembaliKe={`/pelanggan/${encodeURIComponent(idPelanggan)}`} />;
  const hasil = await repositoriPelanggan().detail(pelaku, idPelanggan);
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Data pelanggan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  return (
    <>
      <KepalaHalaman judul={`Ubah ${hasil.data.nama}`} keterangan="Riwayat dan saldo tidak berubah lewat formulir ini." />
      <FormPelanggan pelanggan={hasil.data} />
    </>
  );
}

/** Mengubah data pelanggan (PLG-01 sampai PLG-03); Owner dan Admin. */
export default function HalamanUbahPelanggan({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pelanggan">
        <IsiUbah params={params} />
      </JagaAkses>
    </Suspense>
  );
}
