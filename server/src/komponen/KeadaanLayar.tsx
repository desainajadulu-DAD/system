import type { ReactNode } from "react";
import { Ikon, type NamaIkon } from "./ikon";
import gaya from "./keadaan-layar.module.css";

/**
 * Keadaan layar web DAD, setara `KeadaanLayar.kt` Android (TASK-006):
 * kerangka memuat (pengganti ikon berputar), layar kosong dengan ajakan, dan layar galat dengan Coba lagi.
 */

/** Kerangka abu-abu selama data dimuat. */
export function KerangkaMemuat({ baris = 4, label = "Memuat" }: { baris?: number; label?: string }): ReactNode {
  return (
    <div className={gaya.kerangka} role="status" aria-label={label} aria-busy="true" data-keadaan="memuat">
      {Array.from({ length: baris }, (_, i) => (
        <span key={i} className={gaya.balok} />
      ))}
    </div>
  );
}

export interface PropsLayarKosong {
  judul: string;
  penjelasan?: string;
  /** Ajakan bertindak, misalnya tombol "Pesanan baru". */
  aksi?: ReactNode;
  ikon?: NamaIkon;
  /** Tingkat judul agar urutan judul halaman tetap benar. */
  tingkatJudul?: 2 | 3;
}

/** Penjelasan dan ajakan bertindak, bukan layar kosong. */
export function LayarKosong({ judul, penjelasan, aksi, ikon = "kosong", tingkatJudul = 2 }: PropsLayarKosong): ReactNode {
  const Judul = tingkatJudul === 2 ? "h2" : "h3";
  return (
    <div className={gaya.layar} data-keadaan="kosong">
      <span className={gaya.ikon}>
        <Ikon nama={ikon} ukuran={32} />
      </span>
      <Judul className={gaya.judul}>{judul}</Judul>
      {penjelasan !== undefined ? <p className={gaya.penjelasan}>{penjelasan}</p> : null}
      {aksi}
    </div>
  );
}

export interface PropsLayarGalat {
  judul?: string;
  penjelasan?: string;
  /** Biasanya tombol "Coba lagi". */
  aksi?: ReactNode;
  tingkatJudul?: 2 | 3;
}

/** Penjelasan galat dalam bahasa Indonesia dan tombol Coba lagi. */
export function LayarGalat({
  judul = "Data gagal dimuat",
  penjelasan = "Periksa koneksi internet, lalu coba lagi.",
  aksi,
  tingkatJudul = 2,
}: PropsLayarGalat): ReactNode {
  const Judul = tingkatJudul === 2 ? "h2" : "h3";
  return (
    <div className={gaya.layar} role="alert" data-keadaan="galat">
      <span className={gaya.ikonGalat}>
        <Ikon nama="galat" ukuran={32} />
      </span>
      <Judul className={gaya.judul}>{judul}</Judul>
      <p className={gaya.penjelasan}>{penjelasan}</p>
      {aksi}
    </div>
  );
}
