"use client";

import type { ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { alihFavorit, useFavorit } from "../_data/penyimpanan-lokal";
import gaya from "../toko.module.css";

export function TombolFavorit({ kode, nama }: { kode: string; nama: string }): ReactNode {
  const favorit = useFavorit().includes(kode);
  return (
    <button
      type="button"
      className={gaya.tombolFavorit}
      aria-pressed={favorit}
      aria-label={favorit ? `Hapus ${nama} dari favorit` : `Simpan ${nama} ke favorit`}
      onClick={() => {
        alihFavorit(kode);
      }}
    >
      <Ikon nama="favorit" ukuran={20} />
    </button>
  );
}
