import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../../_umum/pelaku";
import { bolehUbahDraf } from "../../_data/formulir-penawaran";
import { repositoriPenawaran } from "../../_data/repositori-penawaran";
import { FormPenawaran } from "../../FormPenawaran";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Ubah draf penawaran · Sistem DAD" };
}

async function IsiUbah({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPenawaran().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Penawaran gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const { penawaran: p, hak, demo } = hasil.data;
  if (!hak.kelola || !bolehUbahDraf(p.status)) {
    return (
      <LayarKosong
        ikon="penawaran"
        judul="Penawaran tidak bisa diubah"
        penjelasan={hak.kelola ? "Hanya draf yang bisa diubah. Buat versi baru untuk mengubah penawaran yang sudah dikirim." : "Peran Anda hanya bisa melihat penawaran."}
        aksi={<Link href={`/penawaran/${encodeURIComponent(p.id)}`}>Kembali ke penawaran</Link>}
      />
    );
  }
  return (
    <>
      <KepalaHalaman judul={`Ubah draf ${p.nomor}${demo ? " (DEMO)" : ""}`} keterangan={`Versi ${String(p.versi)} · Inquiry ${p.inquiry.nomor}`} />
      <FormPenawaran sumber={{ jenis: "ubah", penawaran: p }} />
    </>
  );
}

/** Ubah versi draf penawaran (TASK-042c; kontrak `ubahPenawaran`, penguncian optimis `versiData`). */
export default function HalamanUbahPenawaran({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="penawaran">
        <IsiUbah params={params} />
      </JagaAkses>
    </Suspense>
  );
}
