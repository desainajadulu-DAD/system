"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import gaya from "./tanggapan.module.css";

function langganan(ubah: () => void): () => void {
  window.addEventListener("online", ubah);
  window.addEventListener("offline", ubah);
  return () => {
    window.removeEventListener("online", ubah);
    window.removeEventListener("offline", ubah);
  };
}

/** `true` bila browser sedang tanpa internet. Saat render server dianggap daring. */
export function useLuring(): boolean {
  return useSyncExternalStore(langganan, () => !navigator.onLine, () => false);
}

export function PitaLuring({ children }: { children: ReactNode }): ReactNode {
  const luring = useLuring();
  if (!luring) return null;
  return (
    <div className={gaya.pitaLuring} role="status">
      <Ikon nama="luring" ukuran={18} />
      <span>{children}</span>
    </div>
  );
}
