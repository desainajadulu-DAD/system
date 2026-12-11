"use client";

import type { ReactNode } from "react";
import { TombolUtama } from "@/komponen/Tombol";

export function TombolCetak(): ReactNode {
  return (
    <TombolUtama
      onClick={() => {
        window.print();
      }}
    >
      Cetak nota
    </TombolUtama>
  );
}
