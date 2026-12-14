import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { FormInquiry } from "../../FormInquiry";

export const metadata: Metadata = { title: "Inquiry baru · Sistem DAD" };

/** Mencatat inquiry dari web (TASK-042c; PSN-10, PNW-01). Owner dan Admin; server memeriksa hak PNW KELOLA. */
export default function HalamanInquiryBaru(): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Inquiry baru" keterangan="Catat kebutuhan pelanggan tanpa harga; harga disusun di penawaran." />
      <Suspense fallback={<KerangkaMemuat />}>
        <JagaAkses kode="penawaran">
          <FormInquiry inquiry={null} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
