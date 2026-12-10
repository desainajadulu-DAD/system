import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { ObrolanAsisten } from "./ObrolanAsisten";

export const metadata: Metadata = { title: "Asisten AI · Sistem DAD" };

/** Asisten AI (OpenUI, keputusan N22): jawaban tampil sebagai kartu, tabel, dan grafik dari data contoh. */
export default function HalamanAsisten(): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Asisten AI" keterangan="Tanya-jawab pesanan dan kasir, dasbor kasir, dan demo. Memakai data contoh." />
      <Suspense fallback={<KerangkaMemuat label="Memuat asisten" />}>
        <JagaAkses kode="asisten">
          <ObrolanAsisten />
        </JagaAkses>
      </Suspense>
    </>
  );
}
