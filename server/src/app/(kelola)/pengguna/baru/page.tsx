import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { FormPenggunaBaru } from "./FormPenggunaBaru";

export const metadata: Metadata = { title: "Pengguna baru · Sistem DAD" };

/** Membuat akun karyawan baru (AKS-01); hanya Owner (keputusan N16). */
export default function HalamanPenggunaBaru(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Pengguna baru"
        keterangan="Akun dibuat aktif dengan kata sandi sementara. Karyawan masuk dengan nomor HP-nya."
      />
      <Suspense fallback={<KerangkaMemuat />}>
        <JagaAkses kode="pengguna">
          <FormPenggunaBaru />
        </JagaAkses>
      </Suspense>
    </>
  );
}
