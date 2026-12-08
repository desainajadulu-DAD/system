"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import gaya from "./lapisan.module.css";

/**
 * Snackbar dengan tombol Batalkan, setara `HostSnackbarDad` Android (TASK-006).
 * Dipasang sekali di tata letak; layar memanggil `useSnackbar().tampilkan(...)`.
 */
export interface IsiSnackbar {
  pesan: string;
  /** Label aksi, biasanya "Batalkan". */
  labelAksi?: string;
  onAksi?: () => void;
}

interface SnackbarAktif extends IsiSnackbar {
  id: number;
}

interface KonteksSnackbar {
  tampilkan: (isi: IsiSnackbar) => void;
}

const Konteks = createContext<KonteksSnackbar | null>(null);

/** Lama snackbar tampil sebelum hilang sendiri. */
const LAMA_TAMPIL_MS = 6000;

export function PenyediaSnackbar({ children }: { children: ReactNode }): ReactNode {
  const [aktif, setAktif] = useState<SnackbarAktif | null>(null);
  const nomor = useRef(0);

  const tampilkan = useCallback((isi: IsiSnackbar) => {
    nomor.current += 1;
    setAktif({ ...isi, id: nomor.current });
  }, []);

  useEffect(() => {
    if (aktif === null) return;
    const pengatur = window.setTimeout(() => {
      setAktif((sekarang) => (sekarang?.id === aktif.id ? null : sekarang));
    }, LAMA_TAMPIL_MS);
    return () => {
      window.clearTimeout(pengatur);
    };
  }, [aktif]);

  const nilai = useMemo(() => ({ tampilkan }), [tampilkan]);

  return (
    <Konteks value={nilai}>
      {children}
      {/* Wilayah siaran sudah ada sebelum isi muncul agar pembaca layar mengumumkan pesan baru. */}
      <div className={gaya.wadahSnackbar} role="status" aria-live="polite">
        {aktif !== null ? (
          <div key={aktif.id} className={gaya.snackbar} data-keadaan="berhasil">
            <span>{aktif.pesan}</span>
            {aktif.labelAksi !== undefined ? (
              <button
                type="button"
                className={gaya.aksiSnackbar}
                onClick={() => {
                  setAktif(null);
                  aktif.onAksi?.();
                }}
              >
                {aktif.labelAksi}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Konteks>
  );
}

export function useSnackbar(): KonteksSnackbar {
  const konteks = use(Konteks);
  if (konteks === null) throw new Error("useSnackbar harus dipakai di dalam PenyediaSnackbar");
  return konteks;
}
