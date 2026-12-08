import type { ReactNode } from "react";
import gaya from "./kelola.module.css";

/** Judul layar (satu-satunya `h1`), keterangan singkat, dan aksi utama layar bila ada. */
export function KepalaHalaman({ judul, keterangan, aksi }: { judul: string; keterangan?: string; aksi?: ReactNode }): ReactNode {
  return (
    <div className={gaya.kepalaHalaman}>
      <div>
        <h1 className={gaya.judulHalaman}>{judul}</h1>
        {keterangan !== undefined ? <p className={gaya.keteranganHalaman}>{keterangan}</p> : null}
      </div>
      {aksi}
    </div>
  );
}
