import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { bolehKelolaKatalog } from "@/modul/master/katalog";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { bacaPelaku, PESAN_PERLU_MASUK } from "../../../_umum/pelaku";
import { repositoriKatalog } from "../../_data/repositori-katalog";
import { FormProduk } from "./FormProduk";

type PropsHalaman = { params: Promise<{ kode: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Ubah produk · Sistem DAD" };
}

async function IsiUbah({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, pelaku] = await Promise.all([params, bacaPelaku()]);
  if (pelaku === null) return <LayarGalat judul="Perlu masuk" penjelasan={PESAN_PERLU_MASUK} />;
  await connection();
  const hasil = await repositoriKatalog().detail(pelaku, decodeURIComponent(kode));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Produk gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data.produk;
  const boleh = bolehKelolaKatalog(pelaku.peran) && (p.status !== "AKTIF" || pelaku.peran === "OWNER");
  return (
    <>
      <KepalaHalaman judul={`Ubah ${p.kode} · ${p.nama}`} keterangan="Isian kosong tersimpan sebagai “Belum diatur”." />
      {boleh ? (
        <Kartu>
          <FormProduk produk={p} />
        </Kartu>
      ) : (
        <LayarKosong
          ikon="pengaturan"
          judul="Tidak bisa mengubah produk ini"
          penjelasan={
            p.status === "AKTIF" && bolehKelolaKatalog(pelaku.peran)
              ? "Produk aktif hanya diubah Owner."
              : "Data produk diubah Owner atau Manager."
          }
        />
      )}
    </>
  );
}

/** Ubah data produk dan varian (TASK-023). */
export default function HalamanUbahProduk(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat produk" />}>
      <JagaAkses kode="katalog">
        <IsiUbah {...props} />
      </JagaAkses>
    </Suspense>
  );
}
