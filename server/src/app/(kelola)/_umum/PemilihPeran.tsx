"use client";

import { useTransition, type ReactNode } from "react";
import { pilihPeranContoh } from "./aksi-peran";
import { LABEL_PERAN, PERAN_INTERNAL, type PeranInternal } from "./menu-peran";
import gaya from "./kelola.module.css";

/** Pemilih peran contoh di header, ditandai jelas sebagai contoh sampai login dibuat. */
export function PemilihPeran({ peran }: { peran: PeranInternal }): ReactNode {
  const [sedangGanti, mulai] = useTransition();
  return (
    <label className={gaya.pemilihPeran} data-keadaan={sedangGanti ? "memuat" : "normal"}>
      <span className={gaya.labelContoh}>Contoh</span>
      <select
        aria-label="Peran contoh"
        value={peran}
        disabled={sedangGanti}
        aria-busy={sedangGanti || undefined}
        onChange={(e) => {
          const pilihan = e.target.value;
          mulai(async () => {
            await pilihPeranContoh(pilihan);
          });
        }}
      >
        {PERAN_INTERNAL.map((p) => (
          <option key={p} value={p}>
            {LABEL_PERAN[p]}
          </option>
        ))}
      </select>
    </label>
  );
}
