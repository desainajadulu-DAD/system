"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { TombolTeks } from "@/komponen/Tombol";
import { TERIMA_FOTO } from "./_data/label-pembayaran";
import { FOTO_MAKSIMAL } from "./_data/aturan-formulir";
import gp from "../pesanan/pesanan.module.css";
import gaya from "./pembayaran.module.css";

interface Foto {
  berkas: File;
  url: string;
}

/**
 * Pemilih foto bukti (JPG, PNG, WebP; paling banyak 5) dengan pratinjau lokal. Pratinjau dibuat di browser saja;
 * di tahap DEMO hanya keterangan berkas yang dikirim ke server (penyimpanan berkas TASK-050).
 */
export function PilihFoto({
  label,
  foto,
  onUbah,
  pesanGalat,
  keterangan,
}: {
  label: string;
  foto: readonly File[];
  onUbah: (foto: File[]) => void;
  pesanGalat?: string;
  keterangan?: string;
}): ReactNode {
  const id = useId();
  const masukan = useRef<HTMLInputElement>(null);
  // URL pratinjau dibuat bersama daftar foto dan dilepas saat daftar berganti agar memori browser tidak bocor.
  const pratinjau = useMemo<Foto[]>(() => foto.map((berkas) => ({ berkas, url: URL.createObjectURL(berkas) })), [foto]);
  useEffect(
    () => () => {
      for (const f of pratinjau) URL.revokeObjectURL(f.url);
    },
    [pratinjau],
  );

  const penuh = foto.length >= FOTO_MAKSIMAL;
  const idBawah = `${id}-bawah`;

  return (
    <div className={gaya.unggah}>
      <label htmlFor={id} className={gp.labelArea}>
        {label} ({foto.length} dari {FOTO_MAKSIMAL})
      </label>
      <input
        ref={masukan}
        id={id}
        type="file"
        accept={TERIMA_FOTO}
        multiple
        disabled={penuh}
        aria-invalid={pesanGalat !== undefined || undefined}
        aria-describedby={idBawah}
        className={gaya.masukanBerkas}
        onChange={(e) => {
          const baru = Array.from(e.currentTarget.files ?? []);
          onUbah([...foto, ...baru]);
          e.currentTarget.value = "";
        }}
      />
      <label htmlFor={id} className={gaya.tombolBerkas}>
        <Ikon nama="unggah" ukuran={20} />
        Pilih foto
      </label>
      <span id={idBawah} className={pesanGalat === undefined ? gp.samar : gp.pesanGalat}>
        {pesanGalat ?? (penuh ? `Sudah ${String(FOTO_MAKSIMAL)} foto, batas maksimal.` : keterangan)}
      </span>
      {pratinjau.length === 0 ? null : (
        <ul className={gaya.pratinjauFoto} aria-label="Foto dipilih">
          {pratinjau.map((f, i) => (
            <li key={f.url}>
              {/* Pratinjau dari berkas lokal (blob:), jadi tidak perlu dioptimalkan server gambar. */}
              <Image src={f.url} alt={`Foto ${String(i + 1)}`} width={72} height={72} unoptimized />
              <TombolTeks
                onClick={() => {
                  onUbah(foto.filter((_, j) => j !== i));
                  masukan.current?.focus();
                }}
                aria-label={`Hapus foto ${String(i + 1)}`}
              >
                Hapus
              </TombolTeks>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
