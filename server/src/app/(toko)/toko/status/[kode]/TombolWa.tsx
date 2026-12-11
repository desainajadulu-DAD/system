"use client";

import type { ReactNode } from "react";
import { TombolWhatsApp } from "@/komponen/Tombol";

/** Pembungkus klien untuk tombol WhatsApp di halaman server. */
export function TombolWa(props: { nomor: string; pesan: string; label: string }): ReactNode {
  return <TombolWhatsApp {...props} />;
}
