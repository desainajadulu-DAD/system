import Link from "next/link";
import type { ReactNode } from "react";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { cariModul, LABEL_PERAN, punyaAkses, type KodeModul } from "./menu-peran";
import { bacaPeranContoh } from "./peran-contoh";
import gaya from "./kelola.module.css";

/**
 * Menampilkan isi layar hanya bila modul ada di menu peran sekarang.
 * Ini pengaman tampilan untuk kerangka; pemeriksaan hak akses sungguhan ada di server API (TASK-011).
 */
export async function JagaAkses({ kode, children }: { kode: KodeModul; children: ReactNode }): Promise<ReactNode> {
  const peran = await bacaPeranContoh();
  if (punyaAkses(peran, kode)) return children;
  return (
    <LayarKosong
      ikon="pengaturan"
      judul="Tidak punya akses"
      penjelasan={`Peran ${LABEL_PERAN[peran]} tidak membuka modul ${cariModul(kode)?.label ?? kode}. Hubungi Owner bila Anda membutuhkannya.`}
      aksi={
        <Link href="/beranda" className={gaya.tautanAksi}>
          Kembali ke Beranda
        </Link>
      }
    />
  );
}
