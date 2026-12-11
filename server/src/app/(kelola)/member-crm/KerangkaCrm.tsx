import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { NavCrm } from "./NavCrm";

/**
 * Kerangka setiap halaman CRM: judul, lalu penjaga akses (Owner dan Manager, keputusan T9) di dalam
 * Suspense karena peran dibaca dari sesi, lalu navigasi antarbagian dan isi.
 */
export function KerangkaCrm({
  judul,
  keterangan,
  labelMemuat,
  children,
}: {
  judul: string;
  keterangan: string;
  labelMemuat: string;
  children: ReactNode;
}): ReactNode {
  return (
    <>
      <KepalaHalaman judul={judul} keterangan={keterangan} />
      <Suspense fallback={<KerangkaMemuat baris={6} label={labelMemuat} />}>
        <JagaAkses kode="member-crm">
          <NavCrm />
          {children}
        </JagaAkses>
      </Suspense>
    </>
  );
}
