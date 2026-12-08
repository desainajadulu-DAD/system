"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import gaya from "./kelola.module.css";

/** Butir bilah samping; aktif bila alamat sekarang berada di bawah modul ini. */
export function TautanMenu({ href, label, children }: { href: string; label: string; children: ReactNode }): ReactNode {
  const alamat = usePathname();
  const aktif = alamat === href || alamat.startsWith(`${href}/`);
  return (
    <Link href={href} className={gaya.butirMenu} aria-current={aktif ? "page" : undefined} title={label}>
      {children}
      <span className={gaya.labelMenu}>{label}</span>
    </Link>
  );
}
