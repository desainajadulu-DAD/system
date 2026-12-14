import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../_umum/pelaku";
import { bolehKelolaPelanggan } from "../_data/repositori-pelanggan";
import { FormPelanggan } from "../FormPelanggan";
import { HanyaLihat } from "../HanyaLihat";

export const metadata: Metadata = { title: "Pelanggan baru · Sistem DAD" };

async function IsiBaru(): Promise<ReactNode> {
  const pelaku = await wajibPelaku();
  if (!bolehKelolaPelanggan(pelaku.peran)) return <HanyaLihat kembaliKe="/pelanggan" />;
  return <FormPelanggan pelanggan={null} />;
}

/** Menambah pelanggan (PLG-01 sampai PLG-03); Owner dan Admin. */
export default function HalamanPelangganBaru(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Pelanggan baru"
        keterangan="Nomor WhatsApp diperiksa agar satu pelanggan tidak tercatat dua kali."
      />
      <Suspense fallback={<KerangkaMemuat />}>
        <JagaAkses kode="pelanggan">
          <IsiBaru />
        </JagaAkses>
      </Suspense>
    </>
  );
}
