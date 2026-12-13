"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { TombolTeks } from "@/komponen/Tombol";
import { aksiKeluar } from "./aksi-keluar";

function IsiTombol(): ReactNode {
  const { pending } = useFormStatus();
  return (
    <TombolTeks type="submit" memuat={pending}>
      Keluar
    </TombolTeks>
  );
}

/** Tombol keluar di header web manajemen; formulir tetap berfungsi walau JavaScript belum termuat. */
export function TombolKeluar(): ReactNode {
  return (
    <form action={aksiKeluar}>
      <IsiTombol />
    </form>
  );
}
