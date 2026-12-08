"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { KolomTeks } from "./Kolom";
import { TombolBahaya, TombolKedua, TombolTeks, TombolUtama } from "./Tombol";
import gaya from "./lapisan.module.css";

/**
 * Dialog web DAD, setara `DialogKonfirmasi` dan `DialogBerbahaya` Android (TASK-006).
 * Memakai elemen `<dialog>` bawaan browser: fokus terkunci di dalam dialog dan Esc menutupnya.
 */
interface PropsDialogDasar {
  terbuka: boolean;
  judul: string;
  isi?: ReactNode;
  onTutup: () => void;
  children?: ReactNode;
  aksi: ReactNode;
}

function DialogDasar({ terbuka, judul, isi, onTutup, children, aksi }: PropsDialogDasar): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  const idJudul = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (terbuka && !dialog.open) dialog.showModal();
    if (!terbuka && dialog.open) dialog.close();
  }, [terbuka]);

  return (
    <dialog
      ref={ref}
      className={gaya.dialog}
      aria-labelledby={idJudul}
      onCancel={(e) => {
        // Esc: biarkan React yang menutup agar keadaan `terbuka` tetap satu sumber.
        e.preventDefault();
        onTutup();
      }}
    >
      {terbuka ? (
        <>
          <h2 id={idJudul} className={gaya.judulDialog}>
            {judul}
          </h2>
          {isi !== undefined ? <p className={gaya.isiDialog}>{isi}</p> : null}
          {children}
          <div className={gaya.aksiDialog}>{aksi}</div>
        </>
      ) : null}
    </dialog>
  );
}

export interface PropsDialogKonfirmasi {
  terbuka: boolean;
  judul: string;
  isi?: ReactNode;
  labelKonfirmasi: string;
  labelBatal?: string;
  onKonfirmasi: () => void;
  onBatal: () => void;
  memuat?: boolean;
  /** Isian tambahan di dalam dialog, misalnya pilihan peran baru. */
  children?: ReactNode;
}

/** Konfirmasi untuk aksi penting. */
export function DialogKonfirmasi({
  terbuka,
  judul,
  isi,
  labelKonfirmasi,
  labelBatal = "Batal",
  onKonfirmasi,
  onBatal,
  memuat = false,
  children,
}: PropsDialogKonfirmasi): ReactNode {
  return (
    <DialogDasar
      terbuka={terbuka}
      judul={judul}
      isi={isi}
      onTutup={onBatal}
      aksi={
        <>
          <TombolTeks onClick={onBatal}>{labelBatal}</TombolTeks>
          <TombolUtama onClick={onKonfirmasi} memuat={memuat}>
            {labelKonfirmasi}
          </TombolUtama>
        </>
      }
    >
      {children}
    </DialogDasar>
  );
}

export interface PropsDialogBerbahaya extends Omit<PropsDialogKonfirmasi, "onKonfirmasi" | "children"> {
  /** Dipanggil dengan alasan yang sudah diisi (void, refund, pembatalan wajib beralasan). */
  onKonfirmasi: (alasan: string) => void;
}

/** Dialog untuk aksi berbahaya: alasan wajib diisi sebelum dikonfirmasi. */
export function DialogBerbahaya({
  terbuka,
  judul,
  isi,
  labelKonfirmasi,
  labelBatal = "Batal",
  onKonfirmasi,
  onBatal,
  memuat = false,
}: PropsDialogBerbahaya): ReactNode {
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState(false);

  function tutup(): void {
    setAlasan("");
    setGalat(false);
    onBatal();
  }

  function konfirmasi(): void {
    const bersih = alasan.trim();
    if (bersih === "") {
      setGalat(true);
      return;
    }
    setAlasan("");
    setGalat(false);
    onKonfirmasi(bersih);
  }

  return (
    <DialogDasar
      terbuka={terbuka}
      judul={judul}
      isi={isi}
      onTutup={tutup}
      aksi={
        <>
          <TombolTeks onClick={tutup}>{labelBatal}</TombolTeks>
          <TombolBahaya onClick={konfirmasi} memuat={memuat}>
            {labelKonfirmasi}
          </TombolBahaya>
        </>
      }
    >
      <KolomTeks
        label="Alasan"
        petunjuk="Tulis alasan, wajib diisi"
        value={alasan}
        onChange={(e) => {
          setAlasan(e.target.value);
          if (galat) setGalat(false);
        }}
        pesanGalat={galat ? "Isi alasan terlebih dahulu" : undefined}
        required
      />
    </DialogDasar>
  );
}

export interface PropsDialogBuangPerubahan {
  terbuka: boolean;
  onBuang: () => void;
  onBatal: () => void;
  /** Bila ada, tombol "Simpan draf" ditampilkan (`docs/desain/komponen-dan-navigasi.md` bagian 3.2). */
  onSimpanDraf?: () => void;
}

/** Dialog saat meninggalkan formulir yang belum disimpan: Simpan draf, Buang, atau Batal. */
export function DialogBuangPerubahan({ terbuka, onBuang, onBatal, onSimpanDraf }: PropsDialogBuangPerubahan): ReactNode {
  return (
    <DialogDasar
      terbuka={terbuka}
      judul="Buang perubahan?"
      isi="Isian di formulir ini belum disimpan dan akan hilang bila Anda keluar."
      onTutup={onBatal}
      aksi={
        <>
          <TombolTeks onClick={onBatal}>Batal</TombolTeks>
          {onSimpanDraf !== undefined ? <TombolKedua onClick={onSimpanDraf}>Simpan draf</TombolKedua> : null}
          <TombolBahaya onClick={onBuang}>Buang</TombolBahaya>
        </>
      }
    />
  );
}
