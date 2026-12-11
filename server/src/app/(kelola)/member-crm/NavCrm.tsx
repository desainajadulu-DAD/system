"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import gaya from "../_umum/layar.module.css";
import gayaCrm from "./crm.module.css";

const MENU = [
  { href: "/member-crm", label: "Ringkasan" },
  { href: "/member-crm/program", label: "Program member" },
  { href: "/member-crm/pelanggan", label: "Pelanggan dan segmen" },
  { href: "/member-crm/persetujuan", label: "Persetujuan promosi" },
  { href: "/member-crm/kampanye", label: "Kampanye" },
] as const;

/** Navigasi antarbagian CRM; bagian aktif ditandai `aria-current`. */
export function NavCrm(): ReactNode {
  const jalur = usePathname();
  return (
    <nav aria-label="Bagian member dan CRM" className={gayaCrm.navCrm}>
      <ul className={gaya.saringan}>
        {MENU.map((m) => {
          const aktif = m.href === "/member-crm" ? jalur === m.href : jalur.startsWith(m.href);
          return (
            <li key={m.href}>
              <Link href={m.href} className={gaya.chipSaring} aria-current={aktif ? "page" : undefined}>
                {m.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
