"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolTeks } from "@/komponen/Tombol";
import type { ButirKonfirmasi } from "@/kontrak/master/kontrak";
import { aksiKonfirmasiButir } from "../aksi-katalog";
import gaya from "../../_umum/layar.module.css";

/** Owner menandai butir checklist yang diperiksa tangan (konversi, BOM, HPP, uji dokumen), atau mencabutnya. */
export function AksiChecklist({
  kode,
  butir,
  label,
  terpenuhi,
}: {
  kode: string;
  butir: ButirKonfirmasi;
  label: string;
  terpenuhi: boolean;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  function ubah(): void {
    mulai(async () => {
      const jawaban = await aksiKonfirmasiButir(kode, {
        kunciIdempotensi: crypto.randomUUID(),
        butir,
        terpenuhi: !terpenuhi,
      });
      if (jawaban.ok) {
        setGalat(null);
        tampilkan({
          pesan: terpenuhi ? `Tanda "${label}" dicabut.` : `"${label}" ditandai sudah diperiksa.`,
        });
      } else {
        setGalat(jawaban.galat.pesan);
      }
    });
  }

  return (
    <span>
      <TombolTeks
        onClick={ubah}
        memuat={memproses}
        aria-label={`${terpenuhi ? "Cabut tanda" : "Tandai sudah diperiksa"}: ${label}`}
      >
        {terpenuhi ? "Cabut tanda" : "Tandai sudah diperiksa"}
      </TombolTeks>
      {galat !== null ? (
        <span className={gaya.samar} role="alert">
          {galat}
        </span>
      ) : null}
    </span>
  );
}
