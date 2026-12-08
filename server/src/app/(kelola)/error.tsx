"use client";

import type { ReactNode } from "react";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { TombolUtama } from "@/komponen/Tombol";

/** Batas galat web manajemen: layar galat dengan Coba lagi, tanpa menampilkan rincian teknis. */
export default function GalatKelola({ reset }: { error: Error & { digest?: string }; reset: () => void }): ReactNode {
  return <LayarGalat aksi={<TombolUtama onClick={reset}>Coba lagi</TombolUtama>} />;
}
