"use client";

import { tokoPublik, whatsapp } from "@/modul/toko/publik";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Ikon, type NamaIkon } from "@/komponen/ikon";
import { useKeranjang } from "../_data/penyimpanan-lokal";
import gaya from "../toko.module.css";

interface Menu {
  href: string;
  label: string;
  ikon: NamaIkon;
}

const MENU: readonly Menu[] = [
  { href: "/toko", label: "Beranda", ikon: "beranda" },
  { href: "/toko/katalog", label: "Katalog", ikon: "katalog" },
  { href: "/toko/favorit", label: "Favorit", ikon: "favorit" },
  { href: "/toko/keranjang", label: "Keranjang", ikon: "keranjang" },
  tokoPublik
    ? { href: "/toko/pesanan/lacak", label: "Lacak", ikon: "pesanan" }
    : { href: "/toko/pesanan", label: "Pesanan", ikon: "pesanan" },
];

function aktif(pathname: string, href: string): boolean {
  if (href === "/toko/katalog" && pathname.startsWith("/toko/produk/")) return true;
  if (href === "/toko/pesanan/lacak" && pathname.startsWith("/toko/status/")) return true;
  return href === "/toko" ? pathname === "/toko" : pathname.startsWith(href);
}

function JumlahKeranjang(): ReactNode {
  const { baris } = useKeranjang();
  const jumlah = baris.length;
  if (jumlah === 0) return null;
  return (
    <span className={gaya.lencanaJumlah} aria-label={`${String(jumlah)} item`}>
      {jumlah > 99 ? "99+" : jumlah}
    </span>
  );
}

/** Menu atas (layar lebar) dan menu bawah (HP). Halaman aktif ditandai `aria-current`. */
export function NavAtas(): ReactNode {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu toko" className={gaya.navAtas}>
      {MENU.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          className={gaya.tautanNav}
          aria-current={aktif(pathname, m.href) ? "page" : undefined}
        >
          <Ikon nama={m.ikon} ukuran={20} />
          {m.label}
          {m.ikon === "keranjang" ? <JumlahKeranjang /> : null}
        </Link>
      ))}
    </nav>
  );
}

export function NavBawah(): ReactNode {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu toko" className={gaya.navBawah}>
      {MENU.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          className={gaya.tautanBawah}
          aria-current={aktif(pathname, m.href) ? "page" : undefined}
        >
          <Ikon nama={m.ikon} ukuran={24} />
          {m.label}
          {m.ikon === "keranjang" ? <JumlahKeranjang /> : null}
        </Link>
      ))}
    </nav>
  );
}

/** Tombol akun di header, tampil di HP dan layar lebar (menu bawah sudah penuh lima item). */
export function TautanAkun(): ReactNode {
  const pathname = usePathname();
  if (tokoPublik)
    return (
      <a
        className={gaya.tautanAkun}
        href={whatsapp("saya perlu bantuan dengan pesanan saya.")}
        aria-label="Bantuan WhatsApp"
      >
        <Ikon nama="telepon" ukuran={22} />
      </a>
    );
  return (
    <Link
      href="/toko/akun"
      className={gaya.tautanAkun}
      aria-label="Akun saya"
      aria-current={pathname.startsWith("/toko/akun") ? "page" : undefined}
    >
      <Ikon nama="pelanggan" ukuran={22} />
    </Link>
  );
}
