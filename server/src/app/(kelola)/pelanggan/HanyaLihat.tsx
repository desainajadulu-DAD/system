import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import gayaKelola from "../_umum/kelola.module.css";

/** Tampilan bila peran hanya boleh melihat pelanggan (Manager, matriks migrasi 0005). */
export function HanyaLihat({ kembaliKe }: { kembaliKe: string }): ReactNode {
  return (
    <LayarKosong
      ikon="pelanggan"
      judul="Hanya bisa melihat"
      penjelasan="Peran Anda hanya melihat data pelanggan. Penambahan dan perubahan dilakukan Admin atau Owner."
      aksi={
        <Link href={kembaliKe} className={gayaKelola.tautanAksi}>
          Kembali
        </Link>
      }
    />
  );
}
