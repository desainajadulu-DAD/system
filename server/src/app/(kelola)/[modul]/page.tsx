import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarKosong } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { cariModul, DAFTAR_MODUL } from "../_umum/menu-peran";

/** Modul yang sudah punya layar sendiri tidak dibuat dari kerangka umum ini. */
const PUNYA_LAYAR_SENDIRI = new Set(["beranda", "asisten", "pesanan", "pembayaran", "pelanggan", "pengguna", "pengaturan", "persetujuan", "laporan"]);

export function generateStaticParams(): { modul: string }[] {
  return DAFTAR_MODUL.filter((m) => !PUNYA_LAYAR_SENDIRI.has(m.kode)).map((m) => ({ modul: m.kode }));
}

export async function generateMetadata({ params }: { params: Promise<{ modul: string }> }): Promise<{ title: string }> {
  const modul = cariModul((await params).modul);
  return { title: `${modul?.label ?? "Tidak ditemukan"} · Sistem DAD` };
}

async function IsiModul({ params }: { params: Promise<{ modul: string }> }): Promise<ReactNode> {
  const modul = cariModul((await params).modul);
  if (modul === undefined || PUNYA_LAYAR_SENDIRI.has(modul.kode)) notFound();
  return (
    <>
      <KepalaHalaman judul={modul.label} keterangan={modul.keterangan} />
      <JagaAkses kode={modul.kode}>
        <Kartu>
          <LayarKosong
            ikon={modul.kode}
            judul={`Modul ${modul.label} sedang disiapkan`}
            penjelasan={`Layar ini sudah punya alamat sendiri. Isinya dibuat di task modul ${modul.kodePrd} sesuai urutan di docs/TASKS.md.`}
          />
        </Kartu>
      </JagaAkses>
    </>
  );
}

/** Kerangka layar modul yang belum dibuat (TASK-008): setiap menu sudah punya URL sendiri (WEB-02). */
export default function HalamanModul({ params }: { params: Promise<{ modul: string }> }): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <IsiModul params={params} />
    </Suspense>
  );
}
