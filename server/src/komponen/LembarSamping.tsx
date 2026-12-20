"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { TombolIkon } from "./Tombol";
import gaya from "./lapisan.module.css";

/**
 * Side sheet web DAD, pengganti bottom sheet Android (`komponen-dan-navigasi.md` 2.4).
 *
 * Keadaan terbuka disimpan di URL (misalnya `?lembar=CONTOH-0001`), sehingga:
 * - tombol kembali browser hanya menutup lembar dan tetap di layar yang sama (bagian 3.2);
 * - muat ulang tetap menampilkan lembar yang sama.
 *
 * Lembar yang dibuka lewat {@link TautanLembar} ditutup dengan `router.back()` agar riwayat tidak berlipat.
 * Lembar yang dibuka langsung dari alamat (tanpa riwayat di aplikasi) ditutup dengan mengganti alamat.
 */
const KUNCI_SESI = "dad-lembar-dibuka";

function alamatSekarang(): string {
  return window.location.pathname + window.location.search;
}

/** Tautan pembuka lembar; mencatat bahwa lembar dibuka dari dalam aplikasi. */
export function TautanLembar({ href, ...props }: Omit<ComponentProps<typeof Link>, "onNavigate" | "replace"> & { href: string }): ReactNode {
  return (
    <Link
      {...props}
      href={href}
      scroll={false}
      onNavigate={() => {
        try {
          sessionStorage.setItem(KUNCI_SESI, href);
        } catch {
          // Jika penyimpanan diblokir, lembar tetap dibuka dan dapat ditutup lewat URL.
        }
      }}
    />
  );
}

/** Fungsi penutup lembar; dipakai juga formulir di dalam lembar setelah berhasil disimpan. */
export function useTutupLembar(hrefTutup: string): () => void {
  const router = useRouter();
  return useCallback(() => {
    let dibukaDariTautan = false;
    try {
      if (sessionStorage.getItem(KUNCI_SESI) === alamatSekarang()) {
        sessionStorage.removeItem(KUNCI_SESI);
        dibukaDariTautan = true;
      }
    } catch {
      // Penutupan lewat URL juga berlaku saat penyimpanan tidak tersedia.
    }
    if (dibukaDariTautan) router.back();
    else router.replace(hrefTutup, { scroll: false });
  }, [router, hrefTutup]);
}

export interface PropsLembarSamping {
  judul: string;
  /** Alamat layar tanpa parameter lembar; dipakai bila tidak ada riwayat untuk kembali. */
  hrefTutup: string;
  children: ReactNode;
}

export function LembarSamping({ judul, hrefTutup, children }: PropsLembarSamping): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  const tutup = useTutupLembar(hrefTutup);
  const idJudul = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog !== null && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={gaya.lembar}
      aria-labelledby={idJudul}
      data-keadaan="normal"
      onCancel={(e) => {
        e.preventDefault();
        tutup();
      }}
      onClick={(e) => {
        // Klik di luar lembar (pada latar gelap) menutup lembar.
        if (e.target === e.currentTarget) tutup();
      }}
    >
      <div className={gaya.kepalaLembar}>
        <h2 id={idJudul}>{judul}</h2>
        <TombolIkon label="Tutup" ikon="tutup" onClick={tutup} />
      </div>
      <div className={gaya.isiLembar}>{children}</div>
    </dialog>
  );
}
