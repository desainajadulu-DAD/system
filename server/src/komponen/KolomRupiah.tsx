"use client";

import { useLayoutEffect, useRef, type ChangeEvent, type ReactNode } from "react";
import { bacaRupiah, ribuan } from "./format-rupiah";
import { KolomTeks, type PropsKolom } from "./Kolom";

export interface PropsKolomRupiah extends Omit<PropsKolom, "awalan"> {
  /** Nilai bilangan bulat rupiah; `null` bila kolom kosong. */
  nilai: number | null;
  onNilaiBerubah: (nilai: number | null) => void;
  name?: string;
}

/** Jumlah digit sebelum posisi kursor; dipakai untuk mengembalikan kursor setelah titik ribuan disisipkan. */
function digitSebelum(teks: string, posisi: number): number {
  return teks.slice(0, posisi).replace(/\D/g, "").length;
}

function posisiSetelahDigit(teks: string, jumlahDigit: number): number {
  if (jumlahDigit === 0) return 0;
  let terhitung = 0;
  for (let i = 0; i < teks.length; i += 1) {
    if (/\d/.test(teks.charAt(i))) terhitung += 1;
    if (terhitung === jumlahDigit) return i + 1;
  }
  return teks.length;
}

/**
 * Kolom rupiah, setara `KolomRupiah` Android (TASK-006): hanya bilangan bulat, titik ribuan otomatis.
 * Ketikan yang bukan bilangan bulat (misalnya koma pecahan) dibatalkan sehingga isi lama tetap.
 * Tempelan berformat seperti `Rp 1.250.000` dibaca angkanya.
 */
export function KolomRupiah({ nilai, onNilaiBerubah, name, ...props }: PropsKolomRupiah): ReactNode {
  const ref = useRef<HTMLInputElement>(null);
  const digitKursor = useRef<number | null>(null);
  const tampilan = nilai === null ? "" : ribuan(nilai);

  useLayoutEffect(() => {
    const kolom = ref.current;
    if (kolom === null || digitKursor.current === null || document.activeElement !== kolom) return;
    const posisi = posisiSetelahDigit(tampilan, digitKursor.current);
    kolom.setSelectionRange(posisi, posisi);
    digitKursor.current = null;
  }, [tampilan]);

  function ubah(e: ChangeEvent<HTMLInputElement>): void {
    const hasil = bacaRupiah(e.target.value);
    if (!hasil.diterima) {
      // Masukan ditolak: tampilkan kembali isi lama tanpa memanggil onNilaiBerubah.
      e.target.value = tampilan;
      return;
    }
    digitKursor.current = digitSebelum(e.target.value, e.target.selectionStart ?? e.target.value.length);
    onNilaiBerubah(hasil.nilai);
  }

  return (
    <>
      <KolomTeks {...props} ref={ref} awalan="Rp" inputMode="numeric" autoComplete="off" value={tampilan} onChange={ubah} />
      {name !== undefined ? <input type="hidden" name={name} value={nilai ?? ""} /> : null}
    </>
  );
}
