"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DialogBuangPerubahan } from "./Dialog";

/** Ke mana pengguna hendak pergi saat formulir masih berisi perubahan. */
type Tujuan = { jenis: "kembali" } | { jenis: "tautan"; href: string };

/** Alamat tujuan tautan di halaman yang sama asalnya, atau `null` bila klik itu bukan pindah layar biasa. */
function alamatTautan(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const tautan = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (!(tautan instanceof HTMLAnchorElement) || tautan.target !== "" || tautan.hasAttribute("download")) return null;
  const url = new URL(tautan.href);
  if (url.origin !== location.origin) return null;
  if (url.pathname === location.pathname && url.search === location.search) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

export interface JagaPerubahan {
  /** Dialog "Buang perubahan?"; letakkan di dalam formulir. */
  dialog: ReactNode;
  /** Pindah layar tanpa bertanya, misalnya setelah formulir berhasil disimpan. */
  keluar: (href: string) => void;
  /**
   * Jalankan `lanjut` setelah entri penjaga dilepas. Panggil bersamaan dengan membuat formulir bersih
   * (misalnya setelah tersimpan) bila langkah berikutnya memakai riwayat, seperti menutup lembar samping.
   */
  setelahBersih: (lanjut: () => void) => void;
}

/**
 * Penjaga formulir yang belum disimpan (`docs/desain/komponen-dan-navigasi.md` bagian 3.2):
 * tombol kembali browser, tautan di dalam aplikasi, dan menutup atau memuat ulang tab.
 *
 * Tombol kembali tidak bisa dibatalkan browser, jadi saat formulir mulai berubah penjaga menambah satu
 * entri riwayat berisi alamat yang sama. Kembali hanya melepas entri itu; layar tetap, lalu dialog
 * bertanya. "Batal" memasang entri penjaga lagi; "Buang" mundur sekali lagi ke layar sebelumnya.
 * Saat formulir kembali bersih (misalnya sudah tersimpan), entri penjaga dilepas lagi agar riwayat
 * browser sama seperti sebelum formulir diisi.
 */
export function useJagaPerubahan({ kotor, onSimpanDraf }: { kotor: boolean; onSimpanDraf?: () => void }): JagaPerubahan {
  const router = useRouter();
  const [tujuan, setTujuan] = useState<Tujuan | null>(null);
  const kotorRef = useRef(kotor);
  const penjagaTerpasang = useRef(false);
  const dilepas = useRef(false);
  /** Sedang mundur untuk melepas entri penjaga sendiri; `popstate` berikutnya bukan tombol kembali. */
  const melepas = useRef(false);
  const lanjutSetelahLepas = useRef<(() => void) | null>(null);

  useEffect(() => {
    kotorRef.current = kotor;
    if (dilepas.current) return;
    if (kotor && !penjagaTerpasang.current) {
      // Salin `history.state` agar data router Next.js di entri penjaga tetap utuh.
      history.pushState(history.state, "", location.href);
      penjagaTerpasang.current = true;
    } else if (!kotor && penjagaTerpasang.current && !melepas.current) {
      melepas.current = true;
      history.back();
    }
  }, [kotor]);

  /** Pindah ke tautan; entri penjaga diganti agar riwayat tidak menyimpan salinan layar formulir. */
  const pindah = useCallback(
    (href: string) => {
      dilepas.current = true;
      if (penjagaTerpasang.current) router.replace(href);
      else router.push(href);
    },
    [router],
  );

  useEffect(() => {
    function diKembali(e: PopStateEvent): void {
      if (!penjagaTerpasang.current || dilepas.current) return;
      // Entri penjaga baru saja dilepas; router tidak perlu tahu karena alamatnya sama.
      e.stopImmediatePropagation();
      penjagaTerpasang.current = false;
      if (melepas.current) {
        melepas.current = false;
        const lanjut = lanjutSetelahLepas.current;
        lanjutSetelahLepas.current = null;
        lanjut?.();
      } else if (kotorRef.current) {
        setTujuan({ jenis: "kembali" });
      } else {
        history.back();
      }
    }

    function diKlik(e: MouseEvent): void {
      if (dilepas.current || !penjagaTerpasang.current) return;
      const href = alamatTautan(e);
      if (href === null) return;
      e.preventDefault();
      e.stopPropagation();
      if (kotorRef.current) setTujuan({ jenis: "tautan", href });
      else pindah(href);
    }

    function diTutupTab(e: BeforeUnloadEvent): void {
      if (kotorRef.current && !dilepas.current) e.preventDefault();
    }

    // Fase tangkap: berjalan sebelum pendengar router Next.js dan sebelum `onClick` milik `<Link>`.
    window.addEventListener("popstate", diKembali, { capture: true });
    document.addEventListener("click", diKlik, { capture: true });
    window.addEventListener("beforeunload", diTutupTab);
    return () => {
      window.removeEventListener("popstate", diKembali, { capture: true });
      document.removeEventListener("click", diKlik, { capture: true });
      window.removeEventListener("beforeunload", diTutupTab);
    };
  }, [pindah]);

  function lanjutkan(): void {
    const t = tujuan;
    setTujuan(null);
    if (t === null) return;
    if (t.jenis === "tautan") {
      pindah(t.href);
    } else {
      dilepas.current = true;
      history.back();
    }
  }

  function batal(): void {
    if (tujuan?.jenis === "kembali") {
      history.pushState(history.state, "", location.href);
      penjagaTerpasang.current = true;
    }
    setTujuan(null);
  }

  const dialog = (
    <DialogBuangPerubahan
      terbuka={tujuan !== null}
      onBatal={batal}
      onBuang={lanjutkan}
      onSimpanDraf={
        onSimpanDraf === undefined
          ? undefined
          : () => {
              onSimpanDraf();
              lanjutkan();
            }
      }
    />
  );

  const setelahBersih = useCallback((lanjut: () => void) => {
    if (penjagaTerpasang.current) lanjutSetelahLepas.current = lanjut;
    else lanjut();
  }, []);

  return { dialog, keluar: pindah, setelahBersih };
}
