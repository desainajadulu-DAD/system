import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import gaya from "./formulir.module.css";

/** Kolom teks panjang (textarea) dengan label, keterangan, dan pesan galat yang sama dengan `KolomTeks`. */
export function KolomArea({
  label,
  keterangan,
  pesanGalat,
  ...area
}: { label: string; keterangan?: string; pesanGalat?: string } & ComponentPropsWithRef<"textarea">): ReactNode {
  const id = useId();
  const bawah = pesanGalat ?? keterangan;
  return (
    <div className={gaya.kolomArea} data-keadaan={pesanGalat === undefined ? "normal" : "galat"}>
      <label htmlFor={id}>{label}</label>
      <textarea
        {...area}
        id={id}
        aria-invalid={pesanGalat !== undefined || undefined}
        aria-describedby={bawah === undefined ? undefined : `${id}-ket`}
      />
      {bawah === undefined ? null : (
        <span id={`${id}-ket`} className={pesanGalat === undefined ? gaya.keterangan : gaya.galatKolom}>
          {bawah}
        </span>
      )}
    </div>
  );
}

/** Kartu bernomor dengan judul `h2`, seperti rancangan Stitch TASK-042c. */
export function BagianFormulir({ nomor, judul, aksi, children }: { nomor?: number; judul: string; aksi?: ReactNode; children: ReactNode }): ReactNode {
  const id = useId();
  return (
    <section className={gaya.bagian} aria-labelledby={id}>
      <div className={gaya.kepalaBagian}>
        <h2 id={id}>
          {nomor === undefined ? null : (
            <span className={gaya.nomorBagian} aria-hidden="true">
              {nomor}
            </span>
          )}
          {judul}
        </h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}
