import type { ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";

export default function MemuatLayanan(): ReactNode {
  return <KerangkaMemuat baris={5} label="Memuat layanan" />;
}
