"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { cariModul } from "./menu-peran";
import gaya from "./kelola.module.css";

const LABEL_KHUSUS: Partial<Record<string, string>> = { "galeri-komponen": "Galeri komponen" };
/** Label potongan alamat di bawah modul yang bukan nomor atau kode data. */
const LABEL_ANAK: Partial<Record<string, string>> = {
  baru: "Baru",
  riwayat: "Riwayat perubahan",
  rekonsiliasi: "Rekonsiliasi harian",
  checklist: "Checklist produksi",
  nota: "Nota",
  program: "Program member",
  pelanggan: "Pelanggan",
  persetujuan: "Persetujuan promosi",
  kampanye: "Kampanye",
  satuan: "Satuan resmi",
  ubah: "Ubah",
  inquiry: "Inquiry",
  susun: "Susun penawaran",
};

function labelPotongan(potongan: string, indeks: number): string {
  if (indeks === 0) return cariModul(potongan)?.label ?? LABEL_KHUSUS[potongan] ?? potongan;
  return LABEL_ANAK[potongan] ?? decodeURIComponent(potongan);
}

/**
 * Jejak lokasi (breadcrumb) dari alamat sekarang. Setiap tingkat adalah tautan ke layar induk,
 * sehingga layar yang dibuka dari tautan langsung tetap punya jalan ke induk logisnya (bagian 3.2).
 */
export function JejakLokasi(): ReactNode {
  const potongan = usePathname().split("/").filter(Boolean);
  return (
    <nav aria-label="Jejak lokasi" className={gaya.jejak}>
      <ol>
        {potongan.map((p, i) => {
          const href = `/${potongan.slice(0, i + 1).join("/")}`;
          const terakhir = i === potongan.length - 1;
          return (
            <li key={href}>
              {i > 0 ? <Ikon nama="kanan" ukuran={16} /> : null}
              {terakhir ? (
                <span aria-current="page">{labelPotongan(p, i)}</span>
              ) : (
                <Link href={href}>{labelPotongan(p, i)}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
