import type { ReactNode } from "react";
import gaya from "./tanggapan.module.css";

interface PropsBilahProgres {
  label: string;
  nilai: number;
  maksimum: number;
}

export function BilahProgres({ label, nilai, maksimum }: PropsBilahProgres): ReactNode {
  return (
    <label className={gaya.progres}>
      {label}
      <progress value={nilai} max={maksimum} />
    </label>
  );
}
