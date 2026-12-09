"use client";

import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { Ikon } from "./ikon";
import { kelas, type KeadaanKomponen, type KeadaanPratinjau } from "./keadaan";
import gaya from "./kotak-centang.module.css";

/**
 * Kotak centang web DAD (TASK-023), misalnya untuk checklist aktivasi produk. Label di kanan kotak, keterangan
 * atau pesan galat di bawah label. Seluruh baris (termasuk keterangan) adalah label sehingga bisa diklik, dan
 * tingginya minimal 48 px (area sentuh). Saat menyimpan, kotak tidak dinonaktifkan agar fokus papan ketik tidak
 * hilang; klik diabaikan dan `aria-disabled` dipasang.
 * Keadaan Kosong tidak relevan: kotak yang belum dicentang adalah keadaan Normal.
 */
export interface PropsKotakCentang extends Omit<ComponentPropsWithRef<"input">, "type" | "disabled"> {
  label: string;
  keterangan?: string;
  pesanGalat?: string;
  nonaktif?: boolean;
  /** Alasan nonaktif ditampilkan sebagai keterangan, misalnya "Dihitung otomatis dari data produk". */
  alasanNonaktif?: string;
  /** Perubahan sedang disimpan: kotak tidak bisa diubah dan menampilkan indikator. */
  memuat?: boolean;
  /** Tanda bahwa perubahan barusan tersimpan. */
  berhasil?: boolean;
  /** Hanya untuk Galeri komponen. */
  pratinjau?: KeadaanPratinjau;
}

function keadaanKotak(p: PropsKotakCentang): KeadaanKomponen {
  if (p.memuat === true) return "memuat";
  if (p.nonaktif === true) return "nonaktif";
  if (p.pesanGalat !== undefined) return "galat";
  if (p.berhasil === true) return "berhasil";
  if (p.pratinjau !== undefined) return p.pratinjau;
  return "normal";
}

export function KotakCentang({
  label,
  keterangan,
  pesanGalat,
  nonaktif = false,
  alasanNonaktif,
  memuat = false,
  berhasil = false,
  pratinjau,
  id,
  className,
  onClick,
  ...masukan
}: PropsKotakCentang): ReactNode {
  const idBawaan = useId();
  const idKotak = id ?? idBawaan;
  const keadaan = keadaanKotak({ label, pesanGalat, nonaktif, memuat, berhasil, pratinjau });
  const teksBawah = pesanGalat ?? (nonaktif ? alasanNonaktif : undefined) ?? keterangan;
  const idKeterangan = teksBawah === undefined ? undefined : `${idKotak}-keterangan`;
  const idLabel = `${idKotak}-label`;
  return (
    <label
      htmlFor={idKotak}
      className={kelas(
        gaya.wadah,
        keadaan === "galat" && gaya.galat,
        nonaktif && gaya.nonaktif,
        memuat && gaya.memuat,
        pratinjau === "ditekan" && gaya.pratinjauDitekan,
        pratinjau === "fokus" && gaya.pratinjauFokus,
        className,
      )}
      data-keadaan={keadaan}
    >
      <input
        {...masukan}
        id={idKotak}
        type="checkbox"
        className={gaya.kotak}
        disabled={nonaktif}
        aria-disabled={memuat || undefined}
        aria-busy={memuat || undefined}
        aria-labelledby={idLabel}
        onClick={(e) => {
          // Selama menyimpan, perubahan baru ditolak tanpa memindahkan fokus (lihat komentar komponen).
          if (memuat) e.preventDefault();
          else onClick?.(e);
        }}
        aria-invalid={pesanGalat !== undefined || undefined}
        aria-describedby={idKeterangan}
      />
      <span className={gaya.teks}>
        <span id={idLabel} className={gaya.label}>
          {label}
        </span>
        {teksBawah !== undefined ? (
          <span id={idKeterangan} className={keadaan === "galat" ? gaya.pesanGalat : gaya.keterangan}>
            {teksBawah}
          </span>
        ) : null}
      </span>
      {memuat ? <span className={gaya.indikator} role="progressbar" aria-label="Menyimpan" /> : null}
      {keadaan === "berhasil" ? (
        <span className={gaya.penanda} role="img" aria-label="Tersimpan">
          <Ikon nama="centang" ukuran={20} />
        </span>
      ) : null}
    </label>
  );
}
